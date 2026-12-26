import { applySetCookies } from "entro-auth/cookies";
import { makeSignature } from "entro-auth/crypto";
import {
	admin,
	anonymous,
	multiSession,
	oneTimeToken,
	organization,
} from "entro-auth/plugins";
import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { oauthProvider } from "./oauth";

const baseURL = "http://localhost:3000";
const redirectUri = "https://rp.example.com/callback";
const HELD = "entro-auth.oauth_held_query";

/**
 * An authorization request can wait in a cookie of the browser until somebody
 * signs in. Whoever is signed in there goes on using the application meanwhile.
 */
describe("an authorization request that waits in the browser", async () => {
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
			oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
		],
	});
	const { adapter, secret } = await auth.$context;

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
		const cookie = cookies?.get("cookie");
		if (cookie) headers.set("cookie", cookie);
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
	const oauthQuery = async () => {
		const response = await send(`/oauth2/authorize?${query}`);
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

	/**
	 * A request that carries the signed query itself comes from a page of the
	 * flow, such as the one where an organization is chosen.
	 */
	it.each(Object.keys(ordinary))(
		"goes on when %s carries the request itself",
		async (name) => {
			const who = await person();
			const { path, body, cookies = who.cookies } = await ordinary[name]!(who);
			const response = await send(path, {
				cookies,
				body: { ...body, oauth_query: await oauthQuery() },
			});
			expect(await goesToConsent(response)).toBe(true);
		},
	);
});
