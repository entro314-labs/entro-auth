import { applySetCookies, parseCookies } from "entro-auth/cookies";
import { makeSignature } from "entro-auth/crypto";
import {
	admin,
	anonymous,
	emailOTP,
	multiSession,
	oneTimeToken,
	organization,
	phoneNumber,
	username,
} from "entro-auth/plugins";
import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { oauthProvider } from "./oauth";

const baseURL = "http://localhost:3000";
const redirectUri = "https://rp.example.com/callback";
const HELD = "entro-auth.oauth_held_query";

/**
 * An authorization request can wait in a cookie of the browser until somebody
 * signs in. Whoever is signed in there goes on using the application meanwhile.
 */
describe("an authorization request that waits in the browser", async () => {
	const sentCodes = new Map<string, string>();
	const { auth, testUser } = await getTestInstance({
		baseURL,
		session: { freshAge: 0 },
		socialProviders: {
			google: { clientId: "test", clientSecret: "test" },
		},
		plugins: [
			jwt(),
			organization(),
			multiSession(),
			anonymous(),
			oneTimeToken(),
			admin(),
			username(),
			phoneNumber({
				sendOTP: ({ phoneNumber, code }) => {
					sentCodes.set(phoneNumber, code);
				},
			}),
			emailOTP({
				sendVerificationOTP: async ({ email, otp }) => {
					sentCodes.set(email, otp);
				},
			}),
			oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
		],
	});
	const { adapter, secret } = await auth.$context;
	afterEach(() => {
		vi.useRealTimers();
	});

	const send = (
		path: string,
		{ cookies, body }: { cookies?: Headers; body?: object } = {},
	) => {
		const headers = new Headers({
			origin: baseURL,
			// A page's script posts; the browser itself opens the rest.
			accept: body ? "application/json" : "text/html",
		});
		if (body) headers.set("content-type", "application/json");
		for (const name of ["cookie", "authorization"]) {
			const value = cookies?.get(name);
			if (value) headers.set(name, value);
		}
		return auth.handler(
			new Request(`${baseURL}/api/auth${path}`, {
				method: body ? "POST" : "GET",
				headers,
				body: body && JSON.stringify(body),
			}),
		);
	};
	/** The browser's cookies after a response. */
	const after = (response: Response, cookies?: Headers) => {
		const merged = new Headers(cookies);
		applySetCookies(merged, response.headers.getSetCookie());
		return merged;
	};
	let count = 0;
	/** Signs up a person of their own, so no test ends another's session. */
	const person = async () => {
		const credentials = {
			email: `person-${count++}@test.com`,
			password: "password1234",
		};
		const signedUp = await send("/sign-up/email", {
			body: { ...credentials, name: "Person" },
		});
		return { ...credentials, cookies: after(signedUp) };
	};

	const owner = after(
		await send("/sign-in/email", {
			body: { email: testUser.email, password: testUser.password },
		}),
	);
	const client = await auth.api.adminCreateOAuthClient({
		headers: owner,
		body: { redirect_uris: [redirectUri] },
	});
	const query = new URLSearchParams({
		client_id: client.client_id,
		redirect_uri: redirectUri,
		response_type: "code",
		scope: "openid",
		state: "waiting",
		code_challenge: "a".repeat(43),
		code_challenge_method: "S256",
	}).toString();
	/** The browser's cookies with the request waiting beside them. */
	const waiting = async (cookies?: Headers) => {
		const held = JSON.stringify({ query, issuedAtMs: Date.now() });
		const value = `${held}.${await makeSignature(held, secret)}`;
		const all = new Headers(cookies);
		all.set(
			"cookie",
			[cookies?.get("cookie"), `${HELD}=${encodeURIComponent(value)}`]
				.filter(Boolean)
				.join("; "),
		);
		return all;
	};
	/** The signed query of the login page, as that page sends it. */
	const oauthQuery = async (more = "") => {
		const response = await send(`/oauth2/authorize?${query}${more}`);
		const page = new URL(response.headers.get("location") ?? "", baseURL);
		expect(page.pathname).toBe("/login");
		return page.search.slice(1);
	};
	const goesToConsent = async (response: Response) => {
		const answer = (await response.json()) as { url?: string } | null;
		return new URL(answer?.url ?? "", baseURL).pathname === "/consent";
	};
	const createOrganization = async (cookies: Headers) => {
		const slug = `org-${count++}`;
		const created = await send("/organization/create", {
			cookies,
			body: { name: slug, slug, keepCurrentActiveOrganization: true },
		});
		return ((await created.json()) as { id: string }).id;
	};

	type Person = Awaited<ReturnType<typeof person>>;
	/** Requests that write a session cookie, and sign nobody in. */
	const ordinary: Record<
		string,
		(who: Person) => Promise<{ path: string; body: object; cookies?: Headers }>
	> = {
		"/update-user": async () => ({
			path: "/update-user",
			body: { name: "Changed" },
		}),
		"/change-password": async (who) => ({
			path: "/change-password",
			body: {
				currentPassword: who.password,
				newPassword: "another-password",
				revokeOtherSessions: true,
			},
		}),
		"/organization/set-active": async (who) => ({
			path: "/organization/set-active",
			body: { organizationId: await createOrganization(who.cookies) },
		}),
		"/renew-session": async (who) => ({
			path: "/renew-session",
			body: { password: who.password },
		}),
		"/multi-session/set-active": async (who) => {
			const both = after(
				await send("/sign-in/email", {
					cookies: who.cookies,
					body: { email: testUser.email, password: testUser.password },
				}),
				who.cookies,
			);
			const listed = await send("/multi-session/list-device-sessions", {
				cookies: both,
			});
			const sessions = (await listed.json()) as {
				session: { token: string };
				user: { email: string };
			}[];
			const own = sessions.find(({ user }) => user.email === who.email);
			return {
				path: "/multi-session/set-active",
				body: { sessionToken: own?.session.token },
				cookies: both,
			};
		},
		"/admin/impersonate-user": async (who) => {
			await adapter.update({
				model: "user",
				where: [{ field: "email", value: who.email }],
				update: { role: "admin" },
			});
			const other = await person();
			const found = await adapter.findOne<{ id: string }>({
				model: "user",
				where: [{ field: "email", value: other.email }],
			});
			return {
				path: "/admin/impersonate-user",
				body: { userId: found?.id },
			};
		},
		"/admin/stop-impersonating": async (who) => {
			const request = await ordinary["/admin/impersonate-user"]!(who);
			const impersonated = await send(request.path, {
				cookies: who.cookies,
				body: request.body,
			});
			return {
				path: "/admin/stop-impersonating",
				body: {},
				cookies: after(impersonated, who.cookies),
			};
		},
	};

	it.each(Object.keys(ordinary))(
		"is left alone by an ordinary %s, which gives its own answer",
		async (name) => {
			const who = await person();
			const { path, body, cookies = who.cookies } = await ordinary[name]!(who);
			const browser = await waiting(cookies);

			const response = await send(path, { cookies: browser, body });

			expect(response.status).toBe(200);
			// The endpoint did write a session, which is what used to resume it.
			expect(response.headers.get("set-cookie")).toContain("session_token=");
			expect(response.headers.get("set-cookie")).not.toContain(HELD);
			expect(await goesToConsent(response)).toBe(false);

			// It is still there for the sign-in it waits for.
			const signedIn = await send("/sign-in/email", {
				cookies: after(response, browser),
				body: { email: testUser.email, password: testUser.password },
			});
			expect(await goesToConsent(signedIn)).toBe(true);
			expect(signedIn.headers.get("set-cookie")).toMatch(
				new RegExp(`${HELD}=;.*Max-Age=0`, "i"),
			);
		},
	);

	/**
	 * How the request gets there while somebody is signed in: a sign-in with a
	 * provider that is called off.
	 */
	it("is left alone after the person cancels at the provider and goes on working", async () => {
		const who = await person();
		const started = await send("/sign-in/social", {
			cookies: who.cookies,
			body: {
				provider: "google",
				callbackURL: "/signed-in",
				oauth_query: await oauthQuery(),
			},
		});
		const { url } = (await started.json()) as { url: string };
		const state = new URL(url).searchParams.get("state");
		const back = await send(
			`/callback/google?state=${state}&error=access_denied`,
			{ cookies: after(started, who.cookies) },
		);
		expect(back.headers.get("set-cookie")).toContain(`${HELD}=`);
		const browser = after(back, after(started, who.cookies));

		const updated = await send("/update-user", {
			cookies: browser,
			body: { name: "Changed" },
		});
		expect(await updated.json()).toEqual({ status: true });

		const signedIn = await send("/sign-in/email", {
			cookies: after(updated, browser),
			body: { email: who.email, password: who.password },
		});
		expect(await goesToConsent(signedIn)).toBe(true);
	});

	it.each([
		["a sign-in where nobody is signed in", "/sign-in/email", false],
		["a sign-in of the person who is signed in", "/sign-in/email", true],
		["a sign-up", "/sign-up/email", true],
		["an anonymous sign-in", "/sign-in/anonymous", false],
	])("goes on after %s", async (_, path, isSignedIn) => {
		const who = await person();
		const bodies: Record<string, object> = {
			"/sign-in/email": { email: who.email, password: who.password },
			"/sign-up/email": {
				email: `person-${count++}@test.com`,
				password: "password1234",
				name: "Other",
			},
			"/sign-in/anonymous": {},
		};
		const response = await send(path, {
			cookies: await waiting(isSignedIn ? who.cookies : undefined),
			body: bodies[path],
		});
		expect(await goesToConsent(response)).toBe(true);
	});

	it("goes on when a session made elsewhere is handed to a browser without one", async () => {
		const who = await person();
		const generated = await send("/one-time-token/generate", {
			cookies: who.cookies,
		});
		const { token } = (await generated.json()) as { token: string };
		const response = await send("/one-time-token/verify", {
			cookies: await waiting(),
			body: { token },
		});
		expect(await goesToConsent(response)).toBe(true);
	});

	it("gives its own answer when a session made elsewhere is handed to a browser that holds one", async () => {
		const who = await person();
		const generated = await send("/one-time-token/generate", {
			cookies: who.cookies,
		});
		const { token } = (await generated.json()) as { token: string };
		// The browser is signed in as somebody else already.
		const other = await person();
		const response = await send("/one-time-token/verify", {
			cookies: await waiting(other.cookies),
			body: { token },
		});
		expect(response.status).toBe(200);
		expect(await goesToConsent(response)).toBe(false);
	});

	/** What an answer looks like, without the values that differ each time. */
	const shapeOf = async (response: Response) => ({
		status: response.status,
		location: response.headers.get("location"),
		body: Object.keys((await response.clone().json()) as object).sort(),
	});
	/** That `oauth_query` still leads to the next step once somebody signs in. */
	const expectResumable = async (oauth_query: string, cookies?: Headers) => {
		const signedIn = await send("/sign-in/email", {
			cookies,
			body: {
				email: testUser.email,
				password: testUser.password,
				oauth_query,
			},
		});
		expect(await goesToConsent(signedIn)).toBe(true);
	};

	/**
	 * The login page's signed query says which request waits, not that somebody
	 * signed in: the request it is sent with has to be a sign-in.
	 */
	it.each(Object.keys(ordinary))(
		"does not go on when an ordinary %s carries the request itself",
		async (name) => {
			const prepare = async () => {
				const who = await person();
				return { cookies: who.cookies, ...(await ordinary[name]!(who)) };
			};
			const without = await prepare();
			const plain = await send(without.path, without);
			const { path, cookies, body } = await prepare();
			const oauth_query = await oauthQuery();

			const response = await send(path, {
				cookies,
				body: { ...body, oauth_query },
			});

			expect(response.status).toBe(200);
			expect(response.headers.get("set-cookie")).toContain("session_token=");
			expect(await shapeOf(response)).toEqual(await shapeOf(plain));
			await expectResumable(oauth_query, after(response, cookies));
		},
	);

	it.each([
		"/update-user",
		"/change-password",
		"/organization/set-active",
		"/renew-session",
	])(
		"does not go on when an ordinary %s with a bearer token carries it",
		async (name) => {
			const who = await person();
			const { path, body } = await ordinary[name]!(who);
			const token = parseCookies(who.cookies.get("cookie") ?? "").get(
				"entro-auth.session_token",
			);
			const oauth_query = await oauthQuery();

			const response = await send(path, {
				cookies: new Headers({ authorization: `Bearer ${token}` }),
				body: { ...body, oauth_query },
			});

			expect(response.status).toBe(200);
			// The session was handed on, in the header such a client reads.
			expect(response.headers.get("set-auth-token")).toBeTruthy();
			expect(await goesToConsent(response)).toBe(false);
			await expectResumable(oauth_query);
		},
	);

	it("still asks for a sign-in the client wants, after the session is renewed", async () => {
		const who = await person();
		const oauth_query = await oauthQuery("&prompt=login");
		const renewed = await send("/renew-session", {
			cookies: who.cookies,
			body: { password: who.password, oauth_query },
		});
		expect(await goesToConsent(renewed)).toBe(false);

		const continued = await send("/oauth2/continue", {
			cookies: after(renewed, who.cookies),
			body: { postLogin: true, oauth_query },
		});
		const { url } = (await continued.json()) as { url: string };
		expect(new URL(url, baseURL).pathname).toBe("/login");
		await expectResumable(oauth_query, after(renewed, who.cookies));
	});

	it("does not go on when a sign-out carries it", async () => {
		const who = await person();
		const oauth_query = await oauthQuery();
		const response = await send("/sign-out", {
			cookies: who.cookies,
			body: { oauth_query },
		});
		expect(await response.json()).toEqual({ success: true });
		await expectResumable(oauth_query, after(response, who.cookies));
	});

	it.each([
		["/multi-session/set-active", { selected: true }],
		["/organization/set-active", { postLogin: true }],
	])(
		"goes on from the page that calls %s once it calls the continue endpoint",
		async (name, flag) => {
			const who = await person();
			const { path, body, cookies = who.cookies } = await ordinary[name]!(who);
			const oauth_query = await oauthQuery();
			const chosen = await send(path, {
				cookies,
				body: { ...body, oauth_query },
			});
			expect(await goesToConsent(chosen)).toBe(false);

			const continued = await send("/oauth2/continue", {
				cookies: after(chosen, cookies),
				body: { ...flag, oauth_query },
			});
			expect(await goesToConsent(continued)).toBe(true);
		},
	);

	type SignIn = { path: string; body: object };
	const signIns: Record<string, () => Promise<SignIn>> = {
		"/sign-in/email": async () => {
			const { email, password } = await person();
			return { path: "/sign-in/email", body: { email, password } };
		},
		"/sign-in/username": async () => {
			const { email } = await person();
			const name = `person_${count++}`;
			await adapter.update({
				model: "user",
				where: [{ field: "email", value: email }],
				update: { username: name },
			});
			return {
				path: "/sign-in/username",
				body: { username: name, password: "password1234" },
			};
		},
		"/sign-in/phone-number": async () => {
			const { email } = await person();
			const number = `+3069000000${count++}`;
			await adapter.update({
				model: "user",
				where: [{ field: "email", value: email }],
				update: { phoneNumber: number, phoneNumberVerified: true },
			});
			return {
				path: "/sign-in/phone-number",
				body: { phoneNumber: number, password: "password1234" },
			};
		},
		"/phone-number/verify": async () => {
			const { email } = await person();
			const number = `+3069000000${count++}`;
			await adapter.update({
				model: "user",
				where: [{ field: "email", value: email }],
				update: { phoneNumber: number, phoneNumberVerified: true },
			});
			await send("/phone-number/send-otp", { body: { phoneNumber: number } });
			return {
				path: "/phone-number/verify",
				body: { phoneNumber: number, code: sentCodes.get(number) },
			};
		},
		"/sign-in/email-otp": async () => {
			const { email } = await person();
			await send("/email-otp/send-verification-otp", {
				body: { email, type: "sign-in" },
			});
			return {
				path: "/sign-in/email-otp",
				body: { email, otp: sentCodes.get(email) },
			};
		},
		"/sign-up/email": async () => ({
			path: "/sign-up/email",
			body: {
				email: `person-${count++}@test.com`,
				password: "password1234",
				name: "New",
			},
		}),
		"/sign-in/anonymous": async () => ({
			path: "/sign-in/anonymous",
			body: {},
		}),
		"/one-time-token/verify": async () => {
			const who = await person();
			const generated = await send("/one-time-token/generate", {
				cookies: who.cookies,
			});
			const { token } = (await generated.json()) as { token: string };
			return { path: "/one-time-token/verify", body: { token } };
		},
	};
	it.each(Object.keys(signIns))(
		"goes on when the sign-in %s carries it",
		async (name) => {
			const { path, body } = await signIns[name]!();
			const response = await send(path, {
				body: { ...body, oauth_query: await oauthQuery() },
			});
			expect(await goesToConsent(response)).toBe(true);
		},
	);

	it.each([
		["/update-user", "changed on the way"],
		["/update-user", "expired"],
		["/sign-in/email", "changed on the way"],
		["/sign-in/email", "expired"],
	])("refuses a %s that carries one %s", async (path, why) => {
		const who = await person();
		let oauth_query = await oauthQuery();
		if (why === "expired") {
			vi.useFakeTimers({
				now: Date.now() + 11 * 60 * 1000,
				toFake: ["Date"],
			});
		} else {
			const changed = new URLSearchParams(oauth_query);
			changed.set("state", "another");
			oauth_query = changed.toString();
		}
		const isSignIn = path === "/sign-in/email";

		const response = await send(path, {
			cookies: isSignIn ? undefined : who.cookies,
			body: {
				...(isSignIn
					? { email: who.email, password: who.password }
					: { name: "Changed" }),
				oauth_query,
			},
		});

		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ error: "invalid_signature" });
		expect(response.headers.get("set-cookie")).toBeNull();
		const stored = await adapter.findOne<{ name: string }>({
			model: "user",
			where: [{ field: "email", value: who.email }],
		});
		expect(stored?.name).toBe("Person");
	});
});

describe("an authorization request sent with a read of the session", async () => {
	const { auth, testUser } = await getTestInstance({
		baseURL,
		session: { updateAge: 0, deferSessionRefresh: true },
		plugins: [
			jwt(),
			oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
		],
	});

	it("does not go on, though the read refreshes the session", async () => {
		const post = (path: string, body: object, cookies = new Headers()) =>
			auth.handler(
				new Request(`${baseURL}/api/auth${path}`, {
					method: "POST",
					headers: {
						origin: baseURL,
						accept: "application/json",
						"content-type": "application/json",
						cookie: cookies.get("cookie") ?? "",
					},
					body: JSON.stringify(body),
				}),
			);
		const credentials = { email: testUser.email, password: testUser.password };
		const cookies = new Headers();
		const signedIn = await post("/sign-in/email", credentials);
		applySetCookies(cookies, signedIn.headers.getSetCookie());
		const client = await auth.api.adminCreateOAuthClient({
			headers: cookies,
			body: { redirect_uris: [redirectUri] },
		});
		const query = new URLSearchParams({
			client_id: client.client_id,
			redirect_uri: redirectUri,
			response_type: "code",
			scope: "openid",
			state: "waiting",
			code_challenge: "a".repeat(43),
			code_challenge_method: "S256",
		});
		const toLogin = await auth.handler(
			new Request(`${baseURL}/api/auth/oauth2/authorize?${query}`, {
				headers: { accept: "text/html" },
			}),
		);
		const login = new URL(toLogin.headers.get("location") ?? "", baseURL);
		expect(login.pathname).toBe("/login");
		const oauth_query = login.search.slice(1);

		const read = await post("/get-session", { oauth_query }, cookies);

		expect(read.headers.get("set-cookie")).toContain("session_token=");
		expect(await read.json()).toMatchObject({
			user: { email: testUser.email },
		});
		const again = await post("/sign-in/email", { ...credentials, oauth_query });
		const { url } = (await again.json()) as { url: string };
		expect(new URL(url, baseURL).pathname).toBe("/consent");
	});
});
