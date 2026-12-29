import type { EntroAuthOptions } from "entro-auth";
import { createAuthMiddleware } from "entro-auth/api";
import {
	applySetCookies,
	parseCookies,
	parseSetCookieHeader,
} from "entro-auth/cookies";
import {
	generateRandomString,
	makeSignature,
	signJWT,
} from "entro-auth/crypto";
import { generateCodeChallenge } from "entro-auth/oauth2";
import { anonymous, organization, twoFactor } from "entro-auth/plugins";
import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyOAuthQueryParams } from "./index";
import { oauthProvider } from "./oauth";
import {
	canonicalizeOAuthQueryParams,
	setSignedOAuthQueryParameterNames,
} from "./signed-query";

const baseURL = "http://localhost:3000";
const redirectUri = "https://rp.example.com/callback";
const PERSON = { email: "test@test.com", password: "test123456" };
const secretA = {
	version: 1,
	value: "secret-a-that-is-at-least-32-chars-long",
};
const secretB = {
	version: 2,
	value: "secret-b-that-is-at-least-32-chars-long",
};

interface Deployment {
	auth: { handler: (request: Request) => Promise<Response> };
}

function send(
	{ auth }: Deployment,
	path: string,
	init: { body?: object | URLSearchParams; cookies?: Headers } = {},
) {
	const headers = new Headers(init.cookies);
	headers.set("origin", baseURL);
	const { body } = init;
	const isForm = body instanceof URLSearchParams;
	if (body) {
		headers.set(
			"content-type",
			isForm ? "application/x-www-form-urlencoded" : "application/json",
		);
	}
	// A page asks for JSON; everything else here is the browser navigating.
	if (!body || isForm) headers.set("accept", "text/html");
	return auth.handler(
		new Request(`${baseURL}/api/auth${path}`, {
			method: body ? "POST" : "GET",
			headers,
			body: isForm || !body ? body : JSON.stringify(body),
		}),
	);
}

function withCookies(response: Response, headers?: Headers) {
	const merged = new Headers(headers);
	applySetCookies(merged, response.headers.getSetCookie());
	return merged;
}

const locationOf = (response: Response) =>
	new URL(response.headers.get("location") ?? "", baseURL);

/**
 * One provider before, during and after a rotation, over one database:
 * `before` knows only the first secret, `rotated` signs with the second and
 * keeps the first, and `dropped` has removed it.
 */
async function setup({
	skipConsent = false,
	auth = {},
}: {
	skipConsent?: boolean;
	auth?: Pick<EntroAuthOptions, "session" | "hooks">;
} = {}) {
	const sent = { otp: "" };
	const options = () => ({
		baseURL,
		hooks: auth.hooks,
		session: { freshAge: 0, ...auth.session },
		socialProviders: {
			google: { clientId: "test", clientSecret: "test" },
		},
		plugins: [
			jwt(),
			anonymous(),
			organization(),
			twoFactor({
				otpOptions: {
					async sendOTP({ otp }) {
						sent.otp = otp;
					},
				},
			}),
			oauthProvider({
				loginPage: "/login",
				consentPage: "/consent",
				allowPublicClientPrelogin: true,
			}),
		],
	});
	const before = await getTestInstance({ ...options(), secrets: [secretA] });
	const { database }: EntroAuthOptions = before.auth.options;
	const restart = (secrets: (typeof secretA)[]) =>
		getTestInstance(
			{ ...options(), database, secrets },
			{ disableTestUser: true },
		);
	const session = withCookies(
		await send(before, "/sign-in/email", { body: PERSON }),
	);
	const client = await before.auth.api.adminCreateOAuthClient({
		headers: session,
		body: {
			token_endpoint_auth_method: "none",
			redirect_uris: [redirectUri],
			skip_consent: skipConsent,
		},
	});
	/** The page `before` sends an authorization request to, and its query. */
	const authorize = async (cookies?: Headers) => {
		const query = new URLSearchParams({
			client_id: client.client_id,
			response_type: "code",
			redirect_uri: redirectUri,
			scope: "openid",
			state: "waiting",
			code_challenge: await generateCodeChallenge(generateRandomString(43)),
			code_challenge_method: "S256",
		});
		const page = locationOf(
			await send(before, `/oauth2/authorize?${query}`, { cookies }),
		);
		return { page: page.pathname, oauth_query: page.search.slice(1) };
	};
	return {
		before,
		rotated: await restart([secretB, secretA]),
		dropped: await restart([secretB]),
		client,
		session,
		authorize,
		sent,
	};
}

/** Stands in for Google's token endpoint, which signs this person in. */
function stubGoogle(person: { sub: string; email: string }) {
	const realFetch = globalThis.fetch;
	vi.stubGlobal(
		"fetch",
		async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = input instanceof Request ? input.url : String(input);
			if (url !== "https://oauth2.googleapis.com/token") {
				return realFetch(input, init);
			}
			return Response.json({
				access_token: "test",
				id_token: await signJWT(
					{ ...person, email_verified: true, name: "Ada" },
					secretA.value,
				),
			});
		},
	);
}

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("an authorization request signed before a secret rotation", () => {
	it("goes on to the client after a sign-in", async () => {
		const { rotated, dropped, authorize } = await setup({ skipConsent: true });
		const { page, oauth_query } = await authorize();
		expect(page).toBe("/login");
		const signIn = (instance: Deployment) =>
			send(instance, "/sign-in/email", { body: { ...PERSON, oauth_query } });

		const refused = await signIn(dropped);
		expect(refused.status).toBe(400);
		expect(await refused.json()).toMatchObject({ error: "invalid_signature" });

		const signedIn = await signIn(rotated);
		const back = new URL((await signedIn.json()).url);
		expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
		expect(back.searchParams.get("code")).toBeTruthy();
	});

	it("names its client to the login page", async () => {
		const { rotated, dropped, authorize, client } = await setup();
		const { oauth_query } = await authorize();
		const lookUp = (instance: Deployment) =>
			send(instance, "/oauth2/public-client-prelogin", {
				body: { client_id: client.client_id, oauth_query },
			});

		expect((await lookUp(dropped)).status).toBe(400);
		const found = await lookUp(rotated);
		expect(found.status).toBe(200);
		expect(await found.json()).toMatchObject({ client_id: client.client_id });
	});

	it.each([
		{ accept: true, answer: "code" },
		{ accept: false, answer: "error" },
	])(
		"is answered with $answer when the consent page says $accept",
		async ({ accept, answer }) => {
			const { rotated, dropped, authorize, session } = await setup();
			const { page, oauth_query } = await authorize(session);
			expect(page).toBe("/consent");
			const consent = (instance: Deployment) =>
				send(instance, "/oauth2/consent", {
					body: { accept, oauth_query },
					cookies: session,
				});

			expect((await consent(dropped)).status).toBe(400);
			const answered = await consent(rotated);
			const back = new URL((await answered.json()).url, baseURL);
			expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
			expect(back.searchParams.get(answer)).toBeTruthy();
		},
	);

	it("goes on to the client after a second step that does not carry it", async () => {
		const { before, rotated, dropped, authorize, session, sent } = await setup({
			skipConsent: true,
		});
		stubGoogle({ sub: "g-1", email: PERSON.email });
		const { adapter, internalAdapter } = await before.auth.$context;
		const owner = await internalAdapter.findUserByEmail(PERSON.email);
		await adapter.create({
			model: "account",
			data: {
				userId: owner?.user.id,
				providerId: "google",
				accountId: "g-1",
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});
		const enabled = await send(before, "/two-factor/enable", {
			body: { password: PERSON.password, method: "otp" },
			cookies: session,
		});
		expect(enabled.status).toBe(200);
		/** Signs in with the provider, which leaves the second step to take. */
		const hold = async () => {
			const { oauth_query } = await authorize();
			const started = await send(before, "/sign-in/social", {
				body: { provider: "google", callbackURL: "/signed-in", oauth_query },
			});
			const state = new URL((await started.clone().json()).url).searchParams;
			const held = await send(
				before,
				`/callback/google?state=${state.get("state")}&code=test`,
				{ cookies: withCookies(started) },
			);
			expect(locationOf(held).searchParams.get("twoFactorRedirect")).toBe(
				"true",
			);
			return withCookies(held);
		};
		const finish = async (instance: Deployment, cookies: Headers) => {
			await send(instance, "/two-factor/send-otp", { body: {}, cookies });
			return send(instance, "/two-factor/verify-otp", {
				body: { code: sent.otp },
				cookies,
			});
		};

		expect((await finish(dropped, await hold())).status).toBe(401);
		const finished = await finish(rotated, await hold());
		const back = new URL((await finished.json()).url, baseURL);
		expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
		expect(back.searchParams.get("state")).toBe("waiting");
	});
});

describe("a request from the login page that only has the session's cookie set again", () => {
	const day = 24 * 60 * 60 * 1000;

	it("still leaves for the provider when the visitor is anonymous", async () => {
		const { before, rotated, authorize } = await setup({ skipConsent: true });
		const { oauth_query } = await authorize();
		const cookies = withCookies(
			await send(before, "/sign-in/anonymous", { body: {} }),
		);

		const started = await send(rotated, "/sign-in/social", {
			body: { provider: "google", callbackURL: "/signed-in", oauth_query },
			cookies,
		});

		const { url } = await started.json();
		expect(new URL(url).hostname).toBe("accounts.google.com");
		expect(started.headers.get("set-cookie") ?? "").not.toContain(
			"session_token=",
		);
	});

	it.each([
		{ why: "signed again after a rotation", age: 0 },
		{ why: "refreshed", age: 2 * day },
	])("gets the endpoint's own answer when it is $why", async ({ age }) => {
		const { before, rotated, authorize, session } = await setup({
			skipConsent: true,
		});
		vi.useFakeTimers({ now: Date.now() + age, toFake: ["Date"] });
		const { oauth_query } = await authorize();

		const linked = await send(age ? before : rotated, "/link-social", {
			body: { provider: "google", callbackURL: "/linked", oauth_query },
			cookies: session,
		});

		expect(linked.headers.get("set-cookie")).toContain("session_token=");
		const { url } = await linked.json();
		expect(new URL(url).hostname).toBe("accounts.google.com");
	});

	it.each(["before", "rotated"] as const)(
		"goes on to the client when an anonymous visitor comes back from the provider (%s)",
		async (when) => {
			const deployments = await setup({ skipConsent: true });
			const { before, authorize } = deployments;
			const instance = deployments[when];
			stubGoogle({ sub: "g-new", email: "new-person@test.com" });
			const visitor = withCookies(
				await send(before, "/sign-in/anonymous", { body: {} }),
			);
			const { oauth_query } = await authorize();
			const started = await send(instance, "/sign-in/social", {
				body: { provider: "google", callbackURL: "/signed-in", oauth_query },
				cookies: visitor,
			});
			const { url } = await started.clone().json();
			const state = new URL(url).searchParams.get("state");

			const back = locationOf(
				await send(instance, `/callback/google?state=${state}&code=test`, {
					cookies: withCookies(started, visitor),
				}),
			);
			expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
			expect(back.searchParams.get("code")).toBeTruthy();
		},
	);

	it.each(["before", "rotated"] as const)(
		"goes on to the client once somebody signs in, not when they change the session (%s)",
		async (when) => {
			const deployments = await setup({ skipConsent: true });
			const { before, authorize, session } = deployments;
			const instance = deployments[when];
			const anonymousVisitor = withCookies(
				await send(before, "/sign-in/anonymous", { body: {} }),
			);
			const organizationId = (
				await (
					await send(before, "/organization/create", {
						body: { name: "Acme", slug: "acme" },
						cookies: session,
					})
				).json()
			).id;
			const steps = [
				{ path: "/sign-in/email", body: PERSON, cookies: undefined },
				{ path: "/sign-in/email", body: PERSON, cookies: session },
				{ path: "/sign-in/email", body: PERSON, cookies: anonymousVisitor },
				{
					path: "/sign-up/email",
					body: { ...PERSON, email: "new@test.com", name: "New" },
					cookies: undefined,
				},
				{
					path: "/organization/set-active",
					body: { organizationId },
					cookies: session,
				},
			];
			for (const { path, body, cookies } of steps) {
				const { oauth_query } = await authorize();
				const answered = await send(instance, path, {
					body: { ...body, oauth_query },
					cookies,
				});
				if (path === "/organization/set-active") {
					expect(await answered.json()).toMatchObject({ id: organizationId });
					continue;
				}
				const back = new URL((await answered.json()).url, baseURL);
				expect(`${path} ${back.origin}${back.pathname}`).toBe(
					`${path} ${redirectUri}`,
				);
				expect(back.searchParams.get("code")).toBeTruthy();
			}
		},
	);
});

describe("a request from the login page with a bearer token", () => {
	it("gets the answer of the endpoint, whether it changes the session or reads it", async () => {
		const { before, authorize, session } = await setup({ skipConsent: true });
		const created = await send(before, "/organization/create", {
			body: { name: "Acme", slug: "acme" },
			cookies: session,
		});
		const { id: organizationId } = await created.json();
		const token = parseCookies(session.get("cookie") ?? "").get(
			"entro-auth.session_token",
		);
		const cookies = new Headers({ authorization: `Bearer ${token}` });

		const changed = await send(before, "/organization/set-active", {
			body: { organizationId, oauth_query: (await authorize()).oauth_query },
			cookies,
		});
		expect(changed.headers.get("set-cookie") ?? "").not.toContain(
			"session_token=",
		);
		expect(changed.headers.get("set-auth-token")).toBeTruthy();
		expect(await changed.json()).toMatchObject({ id: organizationId });

		vi.useFakeTimers({
			now: Date.now() + 2 * 24 * 60 * 60 * 1000,
			toFake: ["Date"],
		});
		const linked = await send(before, "/link-social", {
			body: {
				provider: "google",
				callbackURL: "/linked",
				oauth_query: (await authorize()).oauth_query,
			},
			cookies,
		});
		expect(linked.headers.get("set-auth-token")).toBeTruthy();
		expect(new URL((await linked.json()).url).hostname).toBe(
			"accounts.google.com",
		);
	});
});

describe("a consent page that is declined with a bearer token", () => {
	it.each([
		{ why: "signed before a rotation", age: 0 },
		{ why: "of a session due to be refreshed", age: 24 * 60 * 60 * 1000 },
	])("tells the client, whatever happens to a token $why", async ({ age }) => {
		const { before, rotated, authorize, session } = await setup();
		const start = Date.now();
		vi.useFakeTimers({ now: start + age - 60_000, toFake: ["Date"] });
		const { page, oauth_query } = await authorize(session);
		expect(page).toBe("/consent");
		vi.setSystemTime(start + age + 60_000);
		const token = parseCookies(session.get("cookie") ?? "").get(
			"entro-auth.session_token",
		);

		const declined = await send(age ? before : rotated, "/oauth2/consent", {
			body: { accept: false, oauth_query },
			cookies: new Headers({ authorization: `Bearer ${token}` }),
		});

		expect(declined.headers.get("set-auth-token")).toBeTruthy();
		const back = new URL((await declined.json()).url, baseURL);
		expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
		expect(back.searchParams.get("error")).toBe("access_denied");
	});
});

describe("a call to the API made while a request is answered", () => {
	const signedIn = (response: Response) =>
		new Headers({
			cookie: `entro-auth.session_token=${encodeURIComponent(
				parseSetCookieHeader(response.headers.get("set-cookie") ?? "").get(
					"entro-auth.session_token",
				)?.value ?? "",
			)}`,
		});

	it("that refreshes the new session does not stop a sign-in from going on", async () => {
		let waiting = false;
		const { before, authorize } = await setup({
			skipConsent: true,
			auth: {
				session: { updateAge: 0 },
				hooks: {
					after: createAuthMiddleware(async (ctx) => {
						if (!waiting || ctx.path !== "/sign-in/email") return;
						waiting = false;
						const headers = signedIn(
							new Response(null, { headers: ctx.context.responseHeaders }),
						);
						const nested = await before.auth.api.getSession({
							headers,
							asResponse: true,
						});
						// The session was refreshed, so its cookie was set again.
						expect(nested.headers.get("set-cookie")).toContain(
							"session_token=",
						);
					}),
				},
			},
		});
		const { oauth_query } = await authorize();
		waiting = true;

		const answered = await send(before, "/sign-in/email", {
			body: { ...PERSON, oauth_query },
		});
		expect(waiting).toBe(false);
		const back = new URL((await answered.json()).url, baseURL);
		expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
	});

	it("that signs somebody in is not a sign-in of the request", async () => {
		const during: { signIn?: (() => Promise<unknown>) | undefined } = {};
		const { rotated, authorize, session } = await setup({
			skipConsent: true,
			auth: {
				hooks: {
					after: createAuthMiddleware(async (ctx) => {
						if (ctx.path !== "/link-social") return;
						const signIn = during.signIn;
						during.signIn = undefined;
						await signIn?.();
					}),
				},
			},
		});
		const { oauth_query } = await authorize();
		// The nested sign-in tries to go on with the authorization too, and fails
		// for want of headers once it has signed the person in.
		during.signIn = () =>
			rotated.auth.api.signInEmail({ body: PERSON }).catch(() => {});

		const linked = await send(rotated, "/link-social", {
			body: { provider: "google", callbackURL: "/linked", oauth_query },
			cookies: session,
		});
		expect(during.signIn).toBeUndefined();
		expect(linked.headers.get("set-cookie")).toContain("session_token=");
		expect(new URL((await linked.json()).url).hostname).toBe(
			"accounts.google.com",
		);
	});
});

describe("a consent page that is declined while the session is due to be refreshed", () => {
	it("tells the client, instead of asking again", async () => {
		const { before, authorize, session } = await setup();
		// A session is refreshed once it is a day old: just before the consent
		// page opens it is not, and when the page is answered it is.
		const dayOld = Date.now() + 24 * 60 * 60 * 1000;
		vi.useFakeTimers({ now: dayOld - 60_000, toFake: ["Date"] });
		const { oauth_query } = await authorize(session);
		vi.setSystemTime(dayOld + 60_000);

		const declined = await send(before, "/oauth2/consent", {
			body: { accept: false, oauth_query },
			cookies: session,
		});

		// The refreshed session's cookie is on the answer.
		expect(declined.headers.get("set-cookie")).toContain("session_token=");
		const back = new URL((await declined.json()).url, baseURL);
		expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
		expect(back.searchParams.get("error")).toBe("access_denied");
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("a sign-out from a client, confirmed after a secret rotation", () => {
	it("ends the session", async () => {
		const { before, rotated, dropped, session } = await setup();
		const asked = await send(before, "/oauth2/end-session", {
			cookies: session,
		});
		expect(await asked.text()).toContain("data-oidc-logout-confirmation");
		const { internalAdapter } = await before.auth.$context;
		const { user } = (await internalAdapter.findUserByEmail(PERSON.email))!;
		const current = await before.auth.api.getSession({ headers: session });
		const isStored = async () =>
			(await internalAdapter.listSessions(user.id)).some(
				({ token }) => token === current?.session.token,
			);
		const confirm = (instance: Deployment) =>
			send(instance, "/oauth2/end-session/confirm", {
				body: new URLSearchParams({ action: "confirm" }),
				cookies: withCookies(asked, session),
			});

		expect((await confirm(dropped)).status).toBe(400);
		expect(await isStored()).toBe(true);

		const confirmed = await confirm(rotated);
		expect(confirmed.status).toBe(200);
		expect(await confirmed.text()).toContain(
			'data-oidc-logout-state="logged-out"',
		);
		expect(await isStored()).toBe(false);
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("verifyOAuthQueryParams", () => {
	async function signed(overrides: Record<string, string> = {}) {
		const params = new URLSearchParams({
			client_id: "client",
			scope: "openid",
			exp: String(Math.floor(Date.now() / 1000) + 600),
			...overrides,
		});
		setSignedOAuthQueryParameterNames(params);
		params.set(
			"sig",
			await makeSignature(
				canonicalizeOAuthQueryParams(params).toString(),
				secretA.value,
			),
		);
		return params;
	}
	const config = (...secrets: (typeof secretA)[]) => ({
		keys: new Map(secrets.map(({ version, value }) => [version, value])),
		currentVersion: secrets[0]?.version ?? 0,
	});

	it("takes the secret, or every configured secret", async () => {
		const query = (await signed()).toString();
		expect(await verifyOAuthQueryParams(query, secretA.value)).toBe(true);
		expect(await verifyOAuthQueryParams(query, secretB.value)).toBe(false);
		expect(await verifyOAuthQueryParams(query, config(secretB, secretA))).toBe(
			true,
		);
		expect(await verifyOAuthQueryParams(query, config(secretB))).toBe(false);
	});

	it("refuses an expired or changed query whatever secret signed it", async () => {
		const expired = await signed({ exp: "1" });
		const changed = await signed();
		changed.set("scope", "openid admin");
		for (const query of [expired, changed]) {
			expect(
				await verifyOAuthQueryParams(
					query.toString(),
					config(secretB, secretA),
				),
			).toBe(false);
		}
	});
});
