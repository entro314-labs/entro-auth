import type { EntroAuthOptions } from "entro-auth";
import { parseSetCookieHeader } from "entro-auth/cookies";
import { bearer, multiSession, twoFactor } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import type { CryptoKey, JWK } from "jose";
import { CompactSign, exportJWK, generateKeyPair } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DBSC_ERROR_CODES, dbsc } from "../src";
import * as clientEntry from "../src/client";

const BASE = "http://localhost:3000/api/auth";
const ORIGIN = "http://localhost:3000";

type Algorithm = "ES256" | "RS256";

/** A browser cookie jar plus a device key, standing in for Chrome. */
async function createBrowser(alg: Algorithm = "ES256") {
	const { privateKey, publicKey } = await generateKeyPair(alg, {
		extractable: true,
	});
	const jar = new Map<string, string>();
	const browser = {
		jar,
		privateKey,
		publicJwk: await exportJWK(publicKey),
		cookieHeader: () =>
			[...jar].map(([name, value]) => `${name}=${value}`).join("; "),
		store(response: Response) {
			for (const [name, { value, "max-age": maxAge }] of parseSetCookieHeader(
				response.headers.get("set-cookie") ?? "",
			)) {
				if (value === "" || maxAge === 0) jar.delete(name);
				else jar.set(name, value);
			}
		},
		/** Signs with this device's key unless `key` overrides it. */
		sign(jti: string, key: { privateKey?: CryptoKey; jwk?: JWK } = {}) {
			return new CompactSign(new TextEncoder().encode(JSON.stringify({ jti })))
				.setProtectedHeader({
					alg,
					typ: "dbsc+jwt",
					...(key.jwk ? { jwk: key.jwk } : {}),
				})
				.sign(key.privateKey ?? privateKey);
		},
	};
	return browser;
}

type Browser = Awaited<ReturnType<typeof createBrowser>>;

function readRegistrationChallenge(response: Response) {
	const header = response.headers.get("secure-session-registration");
	return header ? (/challenge="([^"]+)"/.exec(header)?.[1] ?? null) : null;
}

function readRefreshChallenge(response: Response) {
	const header = response.headers.get("secure-session-challenge");
	return header ? (/^"([^"]+)"/.exec(header)?.[1] ?? null) : null;
}

async function setup(
	overrides: Partial<EntroAuthOptions> = {},
	config?: { disableTestUser?: boolean },
) {
	const instance = await getTestInstance(
		{
			plugins: [dbsc()],
			...overrides,
		},
		config,
	);
	const { auth, testUser } = instance;

	async function send(
		browser: Browser,
		path: string,
		init: {
			method?: string;
			headers?: Record<string, string>;
			body?: unknown;
		} = {},
	) {
		const response = await auth.handler(
			new Request(`${BASE}${path}`, {
				method: init.method ?? "GET",
				headers: {
					origin: ORIGIN,
					"sec-fetch-site": "same-origin",
					cookie: browser.cookieHeader(),
					...(init.body ? { "content-type": "application/json" } : {}),
					...init.headers,
				},
				body: init.body ? JSON.stringify(init.body) : undefined,
			}),
		);
		browser.store(response);
		return response;
	}

	async function signIn(browser: Browser, headers?: Record<string, string>) {
		return send(browser, "/sign-in/email", {
			method: "POST",
			body: { email: testUser.email, password: testUser.password },
			headers,
		});
	}

	/** Chrome's registration request: a POST with no body. */
	async function register(browser: Browser, challenge: string) {
		return send(browser, "/dbsc/register", {
			method: "POST",
			headers: {
				"secure-session-response": await browser.sign(challenge, {
					jwk: browser.publicJwk,
				}),
			},
		});
	}

	async function refresh(
		browser: Browser,
		sessionIdentifier: string,
		proof?: string,
	) {
		return send(browser, "/dbsc/refresh", {
			method: "POST",
			headers: {
				"sec-secure-session-id": sessionIdentifier,
				...(proof ? { "secure-session-response": proof } : {}),
			},
		});
	}

	async function getSession(browser: Browser) {
		const response = await send(browser, "/get-session");
		return response.json();
	}

	async function signInAndBind(alg: Algorithm = "ES256") {
		const browser = await createBrowser(alg);
		const signInResponse = await signIn(browser);
		const challenge = readRegistrationChallenge(signInResponse)!;
		const registration = await register(browser, challenge);
		expect(registration.status).toBe(200);
		const instructions = await registration.json();
		return {
			nextChallenge: readRefreshChallenge(registration),
			browser,
			instructions,
			sessionIdentifier: instructions.session_identifier as string,
		};
	}

	return {
		...instance,
		send,
		signIn,
		register,
		refresh,
		getSession,
		signInAndBind,
	};
}

/** An in-memory secondary storage. */
function createMemoryStorage(
	store = new Map<string, string>(),
): NonNullable<EntroAuthOptions["secondaryStorage"]> {
	return {
		get: (key) => store.get(key) ?? null,
		set: (key, value) => {
			store.set(key, value);
		},
		getAndDelete: (key) => {
			const value = store.get(key) ?? null;
			store.delete(key);
			return value;
		},
		increment: (key) => {
			const count = Number(store.get(key) ?? 0) + 1;
			store.set(key, String(count));
			return count;
		},
		delete: (key) => {
			store.delete(key);
		},
	};
}

function boundCookieName(jar: Map<string, string>) {
	return [...jar.keys()].find(
		(name) => name.includes(".dbsc_") && !name.endsWith("dbsc_registration"),
	);
}

afterEach(() => {
	vi.useRealTimers();
});

describe("dbsc", () => {
	it("offers registration on a same-origin sign-in response", async () => {
		const { signIn } = await setup();
		const response = await signIn(await createBrowser());

		const header = response.headers.get("secure-session-registration");
		expect(header).toMatch(
			/^\(ES256 RS256\);path="\/api\/auth\/dbsc\/register";challenge="[^"]+"$/,
		);
	});

	it.each(["ES256", "RS256"] as const)(
		"registers a %s device key and returns session instructions",
		async (alg) => {
			const { signInAndBind, auth } = await setup();
			const { browser, instructions } = await signInAndBind(alg);

			const name = boundCookieName(browser.jar)!;
			expect(name).toMatch(/^entro-auth\.dbsc_/);
			expect(instructions).toMatchObject({
				refresh_url: "/api/auth/dbsc/refresh",
				scope: { include_site: false },
				credentials: [
					{
						type: "cookie",
						name,
						attributes: "Path=/; HttpOnly; SameSite=Lax",
					},
				],
				allowed_refresh_initiators: [],
			});
			expect(instructions.session_identifier).toEqual(expect.any(String));

			const session = await auth.api.getSession({
				headers: new Headers({ cookie: browser.cookieHeader() }),
			});
			const stored = session?.session as { dbscPublicKey?: string | null };
			expect(JSON.parse(stored.dbscPublicKey!)).toMatchObject({
				kty: browser.publicJwk.kty,
			});
		},
	);

	it("accepts the session only together with its bound cookie", async () => {
		const { signInAndBind, getSession, auth } = await setup();
		const { browser } = await signInAndBind();
		expect(await getSession(browser)).not.toBeNull();

		const stolen = new Map(browser.jar);
		stolen.delete(boundCookieName(browser.jar)!);
		const stolenCookies = [...stolen]
			.map(([name, value]) => `${name}=${value}`)
			.join("; ");
		expect(
			await auth.api.getSession({
				headers: new Headers({ cookie: stolenCookies }),
			}),
		).toBeNull();
		await expect(
			auth.api.listSessions({
				headers: new Headers({ cookie: stolenCookies }),
			}),
		).rejects.toMatchObject({ statusCode: 401 });
	});

	it("rejects a copied session token on its own", async () => {
		const { signInAndBind, auth } = await setup();
		const { browser } = await signInAndBind();
		const session = await auth.api.getSession({
			headers: new Headers({ cookie: browser.cookieHeader() }),
		});

		const replay = await auth.handler(
			new Request(`${BASE}/get-session`, {
				headers: {
					cookie: `entro-auth.session_token=${browser.jar.get("entro-auth.session_token")}`,
				},
			}),
		);
		expect(await replay.json()).toBeNull();
		expect(session).not.toBeNull();
	});

	it("refuses a bound cookie made for another session", async () => {
		const { signInAndBind, getSession } = await setup();
		const { browser: victim } = await signInAndBind();
		const { browser: other } = await signInAndBind();
		const name = boundCookieName(victim.jar)!;
		const own = victim.jar.get(name)!;

		// Signed by this server and not expired: only the session it names is wrong.
		victim.jar.set(name, other.jar.get(boundCookieName(other.jar)!)!);
		expect(await getSession(victim)).toBeNull();
		expect(await getSession(other)).not.toBeNull();

		victim.jar.set(name, own);
		expect(await getSession(victim)).not.toBeNull();
	});

	it("still enforces the binding when the cookie cache is on", async () => {
		const { signInAndBind, auth } = await setup({
			session: { cookieCache: { enabled: true, maxAge: 300 } },
		});
		const { browser } = await signInAndBind();
		expect(browser.jar.has("entro-auth.session_data")).toBe(true);

		const stolen = new Map(browser.jar);
		stolen.delete(boundCookieName(browser.jar)!);
		const cookie = [...stolen]
			.map(([name, value]) => `${name}=${value}`)
			.join("; ");
		expect(
			await auth.api.getSession({ headers: new Headers({ cookie }) }),
		).toBeNull();
	});

	it("refuses a cookie-cache copy taken before the key was registered", async () => {
		const { signIn, register, auth } = await setup({
			session: { cookieCache: { enabled: true, maxAge: 300 } },
		});
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;
		expect(browser.jar.has("entro-auth.session_data")).toBe(true);
		const cookie = browser.cookieHeader();
		expect(
			await auth.api.getSession({ headers: new Headers({ cookie }) }),
		).not.toBeNull();

		expect((await register(browser, challenge)).status).toBe(200);
		expect(
			await auth.api.getSession({ headers: new Headers({ cookie }) }),
		).toBeNull();
	});

	it("refuses a pre-registration cookie-cache copy that lives longer than cookieCache.maxAge", async () => {
		const { signIn, register, auth } = await setup({
			session: { cookieCache: { enabled: true, maxAge: 300 } },
			advanced: {
				cookies: { session_data: { attributes: { maxAge: 3600 } } },
			},
		});
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;
		const cookie = browser.cookieHeader();
		expect((await register(browser, challenge)).status).toBe(200);

		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(Date.now() + 20 * 60 * 1000);
		expect(
			await auth.api.getSession({ headers: new Headers({ cookie }) }),
		).toBeNull();
	});

	it("drops a key-less cookie-cache copy that sits beside the bound cookie", async () => {
		const { signIn, register, send, getSession } = await setup({
			session: { cookieCache: { enabled: true, maxAge: 300 } },
		});
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;
		const staleCache = browser.jar.get("entro-auth.session_data")!;
		expect((await register(browser, challenge)).status).toBe(200);
		browser.jar.set("entro-auth.session_data", staleCache);

		const update = await send(browser, "/update-user", {
			method: "POST",
			body: { name: "Renamed" },
		});
		expect(update.status).toBe(401);
		expect(browser.jar.has("entro-auth.session_data")).toBe(false);
		expect(await getSession(browser)).not.toBeNull();
		expect(browser.jar.get("entro-auth.session_data")).not.toBe(staleCache);
	});

	it("drops every piece of a key-less cookie-cache copy split across cookies", async () => {
		const { signIn, register, send, getSession } = await setup({
			session: { cookieCache: { enabled: true, maxAge: 300 } },
			databaseHooks: {
				user: {
					create: {
						before: async (user) => ({
							data: { ...user, name: "n".repeat(6000) },
						}),
					},
				},
			},
		});
		const isCache = (name: string) =>
			name.startsWith("entro-auth.session_data");
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;
		const staleCache = [...browser.jar].filter(([name]) => isCache(name));
		expect(staleCache.length).toBeGreaterThan(1);
		expect((await register(browser, challenge)).status).toBe(200);
		// Deleting the entry being visited is safe while iterating a Map.
		for (const name of browser.jar.keys()) {
			if (isCache(name)) browser.jar.delete(name);
		}
		for (const [name, value] of staleCache) browser.jar.set(name, value);

		const update = await send(browser, "/update-user", {
			method: "POST",
			body: { image: "https://example.com/a.png" },
		});
		expect(update.status).toBe(401);
		expect([...browser.jar.keys()].filter(isCache)).toEqual([]);
		expect(await getSession(browser)).not.toBeNull();
	});

	it("lets auth.api.$asUser act for a user, with the cookie cache on", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [dbsc()],
			session: { cookieCache: { enabled: true, maxAge: 300 } },
		});
		const { user } = await signInWithTestUser();
		// The in-memory session has no key and was made just now, which sends
		// the check to the store: the call's own session is found there.
		const session = await auth.api.$asUser(user.id).getSession({});
		expect(session?.user.id).toBe(user.id);
	});

	it("keeps serving an unbound session from the cookie cache", async () => {
		const { signIn, getSession } = await setup({
			session: { cookieCache: { enabled: true, maxAge: 300 } },
		});
		const browser = await createBrowser();
		await signIn(browser);
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(Date.now() + 11 * 60 * 1000);
		await getSession(browser);
		const cached = browser.jar.get("entro-auth.session_data");
		expect(cached).toBeDefined();
		expect(await getSession(browser)).not.toBeNull();
		expect(browser.jar.get("entro-auth.session_data")).toBe(cached);
	});

	it("refuses registration once the registration window has passed", async () => {
		const { signIn, register, auth } = await setup();
		const browser = await createBrowser();
		const { token } = await (await signIn(browser)).json();
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(Date.now() + 5 * 60 * 1000 + 1000);
		// A challenge that is still valid, so only the session's age can refuse it.
		const challenge = "late-registration-challenge";
		await (
			await auth.$context
		).internalAdapter.createVerificationValue({
			identifier: `dbsc-registration:${challenge}`,
			value: token,
			expiresAt: new Date(Date.now() + 60 * 1000),
		});
		expect((await register(browser, challenge)).status).toBe(400);
	});

	it("renews the bound cookie with the challenge sent ahead of time", async () => {
		const { signInAndBind, refresh, getSession } = await setup();
		const { browser, sessionIdentifier, nextChallenge } = await signInAndBind();
		expect(nextChallenge).toEqual(expect.any(String));
		const name = boundCookieName(browser.jar)!;
		const previous = browser.jar.get(name);

		const response = await refresh(
			browser,
			sessionIdentifier,
			await browser.sign(nextChallenge!),
		);
		expect(response.status).toBe(200);
		expect(readRefreshChallenge(response)).not.toBe(nextChallenge);
		expect(browser.jar.get(name)).not.toBe(previous);
		expect(await getSession(browser)).not.toBeNull();
	});

	it("renews the bound cookie after the browser signs a new challenge", async () => {
		const { signInAndBind, refresh, getSession } = await setup();
		const { browser, sessionIdentifier } = await signInAndBind();
		const name = boundCookieName(browser.jar)!;
		const previous = browser.jar.get(name);

		const unsigned = await refresh(browser, sessionIdentifier);
		expect(unsigned.status).toBe(403);
		expect(unsigned.headers.get("secure-session-challenge")).toContain(
			`;id="${sessionIdentifier}"`,
		);
		const challenge = readRefreshChallenge(unsigned)!;

		const signed = await refresh(
			browser,
			sessionIdentifier,
			await browser.sign(challenge),
		);
		expect(signed.status).toBe(200);
		expect((await signed.json()).session_identifier).toBe(sessionIdentifier);
		expect(browser.jar.get(name)).not.toBe(previous);
		expect(await getSession(browser)).not.toBeNull();

		// A tab that still sends the previous cookie keeps working until it expires.
		browser.jar.set(name, previous!);
		expect(await getSession(browser)).not.toBeNull();
	});

	it("asks again instead of ending the session on a bad or replayed proof", async () => {
		const { signInAndBind, refresh } = await setup();
		const { browser, sessionIdentifier } = await signInAndBind();
		const challenge = readRefreshChallenge(
			await refresh(browser, sessionIdentifier),
		)!;
		const proof = await browser.sign(challenge);
		expect((await refresh(browser, sessionIdentifier, proof)).status).toBe(200);

		const replayed = await refresh(browser, sessionIdentifier, proof);
		expect(replayed.status).toBe(403);
		expect(readRefreshChallenge(replayed)).not.toBe(challenge);

		const other = await createBrowser();
		const forged = await refresh(
			browser,
			sessionIdentifier,
			await other.sign(readRefreshChallenge(replayed)!),
		);
		expect(forged.status).toBe(403);
	});

	it("keeps a challenge usable after another key signed it", async () => {
		const { signInAndBind, refresh } = await setup();
		const { browser, sessionIdentifier } = await signInAndBind();
		const challenge = readRefreshChallenge(
			await refresh(browser, sessionIdentifier),
		)!;

		const other = await createBrowser();
		const forged = await refresh(
			browser,
			sessionIdentifier,
			await other.sign(challenge),
		);
		expect(forged.status).toBe(403);

		// The forged proof did not use the challenge up, so nobody can keep the
		// device from renewing its cookie by answering first.
		const signed = await refresh(
			browser,
			sessionIdentifier,
			await browser.sign(challenge),
		);
		expect(signed.status).toBe(200);
	});

	it("ends the browser's session when the session is gone", async () => {
		const { signInAndBind, refresh, send } = await setup();
		const { browser, sessionIdentifier } = await signInAndBind();
		await send(browser, "/sign-out", { method: "POST", body: {} });

		const response = await refresh(browser, sessionIdentifier);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			session_identifier: sessionIdentifier,
			continue: false,
		});

		const unknown = await refresh(browser, "not-a-session");
		expect(await unknown.json()).toEqual({
			session_identifier: "not-a-session",
			continue: false,
		});
	});

	it("rejects the bound cookie once it expires", async () => {
		const { signInAndBind, getSession } = await setup();
		const { browser } = await signInAndBind();
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(Date.now() + 601 * 1000);

		expect(await getSession(browser)).toBeNull();
	});

	it("logs at debug level when it signs a browser out", async () => {
		const { signInAndBind, getSession, refresh, auth } = await setup();
		const { browser, sessionIdentifier } = await signInAndBind();
		const { session } = await getSession(browser);
		const debug = vi.spyOn((await auth.$context).logger, "debug");

		browser.jar.delete(boundCookieName(browser.jar)!);
		expect(await getSession(browser)).toBeNull();
		expect(debug).toHaveBeenCalledWith(
			"dbsc: rejected a bound session without a valid bound cookie",
			{ sessionId: session.id },
		);

		const { internalAdapter } = await auth.$context;
		await internalAdapter.updateSession(session.token, {
			expiresAt: new Date(Date.now() - 1000),
		});
		await refresh(browser, sessionIdentifier);
		expect(debug).toHaveBeenCalledWith(
			"dbsc: ended the browser's bound session",
			{ sessionId: session.id, reason: "expired" },
		);

		await internalAdapter.deleteSession(session.token);
		await refresh(browser, sessionIdentifier);
		expect(debug).toHaveBeenCalledWith(
			"dbsc: ended the browser's bound session",
			{ sessionId: undefined, reason: "not-found" },
		);

		await refresh(browser, "not-a-session");
		expect(debug).toHaveBeenCalledWith(
			"dbsc: ended the browser's bound session",
			{ sessionId: undefined, reason: "unreadable-id" },
		);
	});

	it("refuses to register twice or with a used challenge", async () => {
		const { signIn, register } = await setup();
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;
		expect((await register(browser, challenge)).status).toBe(200);

		expect((await register(browser, challenge)).status).toBe(400);
		expect((await register(browser, "made-up")).status).toBe(400);
	});

	it("refuses registration when the key cannot be saved", async () => {
		const { signIn, register, getSession } = await setup({
			databaseHooks: {
				session: { update: { before: async () => false } },
			},
		});
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;

		const response = await register(browser, challenge);
		expect(response.status).toBe(400);
		expect(boundCookieName(browser.jar)).toBeUndefined();
		expect(await getSession(browser)).not.toBeNull();
	});

	it("rejects a registration proof with the wrong type or a private key", async () => {
		const { signIn, send } = await setup();
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser))!;
		const wrongType = await new CompactSign(
			new TextEncoder().encode(JSON.stringify({ jti: challenge })),
		)
			.setProtectedHeader({ alg: "ES256", typ: "JWT", jwk: browser.publicJwk })
			.sign(browser.privateKey);
		const privateJwk = await exportJWK(browser.privateKey);
		const leaked = await browser.sign(challenge, { jwk: privateJwk });

		for (const proof of [wrongType, leaked]) {
			const response = await send(browser, "/dbsc/register", {
				method: "POST",
				headers: { "secure-session-response": proof },
			});
			expect(response.status).toBe(400);
		}
	});

	describe("signing out without the bound cookie", () => {
		async function signOut(
			auth: { handler: (request: Request) => Promise<Response> },
			headers: Record<string, string>,
		) {
			return auth.handler(
				new Request(`${BASE}/sign-out`, {
					method: "POST",
					headers: {
						origin: ORIGIN,
						"content-type": "application/json",
						...headers,
					},
					body: "{}",
				}),
			);
		}

		it("clears that browser's cookies but keeps the session", async () => {
			const { signInAndBind, getSession, auth } = await setup();
			const { browser } = await signInAndBind();
			const token = browser.jar.get("entro-auth.session_token");

			const copied = await signOut(auth, {
				cookie: `entro-auth.session_token=${token}`,
			});
			expect(copied.status).toBe(200);
			const cleared = parseSetCookieHeader(
				copied.headers.get("set-cookie") ?? "",
			);
			expect(cleared.get("entro-auth.session_token")?.value).toBe("");
			expect(await getSession(browser)).not.toBeNull();

			const owner = await signOut(auth, { cookie: browser.cookieHeader() });
			expect(owner.status).toBe(200);
			expect(
				await auth.api.getSession({
					headers: new Headers({ cookie: browser.cookieHeader() }),
				}),
			).toBeNull();
		});

		it("keeps the session when the token is sent as a bearer token", async () => {
			const { signInAndBind, getSession, auth } = await setup({
				plugins: [dbsc(), bearer()],
			});
			const { browser } = await signInAndBind();
			const token = browser.jar.get("entro-auth.session_token")!;

			const response = await signOut(auth, {
				authorization: `Bearer ${decodeURIComponent(token)}`,
			});
			expect(response.status).toBe(200);
			expect(await getSession(browser)).not.toBeNull();
		});

		it("keeps the session when the token is sent as a multi-session cookie", async () => {
			const { signInAndBind, getSession, auth } = await setup({
				plugins: [dbsc(), multiSession()],
			});
			const { browser } = await signInAndBind();
			const token = browser.jar.get("entro-auth.session_token")!;
			const tokenKey = decodeURIComponent(token).split(".")[0]!.toLowerCase();

			const response = await signOut(auth, {
				cookie: `entro-auth.session_token_multi-${tokenKey}=${token}`,
			});
			expect(response.status).toBe(200);
			expect(await getSession(browser)).not.toBeNull();
		});
	});

	it("does not offer registration when a sign-in cookie is only re-issued", async () => {
		const { signIn, send } = await setup();
		const browser = await createBrowser();
		await signIn(browser);

		const updated = await send(browser, "/update-user", {
			method: "POST",
			body: { name: "Renamed" },
		});
		expect(updated.status).toBe(200);
		expect(updated.headers.get("secure-session-registration")).toBeNull();
	});

	describe("a session renewed in place", () => {
		it("offers registration to an unbound session when it is renewed", async () => {
			const { signIn, send, register, getSession, testUser } = await setup();
			const browser = await createBrowser();
			// The browser never registers after signing in.
			expect(readRegistrationChallenge(await signIn(browser))).not.toBeNull();
			const { session } = await getSession(browser);

			const renewed = await send(browser, "/renew-session", {
				method: "POST",
				body: { password: testUser.password },
			});
			expect(renewed.status).toBe(200);
			const challenge = readRegistrationChallenge(renewed);
			expect(challenge).not.toBeNull();

			expect((await register(browser, challenge!)).status).toBe(200);
			const bound = await getSession(browser);
			expect(bound.session.id).toBe(session.id);
			expect(bound.session.dbscPublicKey).toEqual(expect.any(String));
		});

		it("lets no offer made before the renewal bind the renewed session", async () => {
			const { signIn, send, register, getSession, testUser } = await setup();
			const browser = await createBrowser();
			const early = readRegistrationChallenge(await signIn(browser))!;

			const renewed = await send(browser, "/renew-session", {
				method: "POST",
				body: { password: testUser.password },
			});
			expect(readRegistrationChallenge(renewed)).not.toBe(early);

			// Someone holding a copy of the earlier offer cannot use it.
			const thief = await createBrowser();
			const stolen = await register(thief, early);
			expect(stolen.status).toBe(400);
			expect(await stolen.json()).toMatchObject({
				code: "INVALID_REGISTRATION",
			});
			expect((await getSession(browser)).session.dbscPublicKey).toBeNull();
		});

		it("keeps the binding when two-factor renews the session", async () => {
			const { signInAndBind, send, refresh, getSession, auth, testUser } =
				await setup({
					plugins: [
						dbsc(),
						twoFactor({ otpOptions: { sendOTP: async () => {} } }),
					],
				});
			const { browser, sessionIdentifier, nextChallenge } =
				await signInAndBind();
			const before = await getSession(browser);
			const name = boundCookieName(browser.jar)!;
			const previous = browser.jar.get(name);

			const enabled = await send(browser, "/two-factor/enable", {
				method: "POST",
				body: { password: testUser.password, method: "otp" },
			});
			expect(enabled.status).toBe(200);
			expect(readRegistrationChallenge(enabled)).toBeNull();
			const renewedToken = browser.jar.get("entro-auth.session_token");
			expect(renewedToken).not.toBe(before.session.token);

			const after = await getSession(browser);
			expect(after.session.id).toBe(before.session.id);
			expect(after.session.dbscPublicKey).toBe(before.session.dbscPublicKey);

			const refreshed = await refresh(
				browser,
				sessionIdentifier,
				await browser.sign(nextChallenge!),
			);
			expect(refreshed.status).toBe(200);
			expect(await refreshed.json()).toMatchObject({
				session_identifier: sessionIdentifier,
				credentials: [{ name }],
			});
			expect(browser.jar.get(name)).not.toBe(previous);
			expect(
				await auth.api.getSession({
					headers: new Headers({
						cookie: `entro-auth.session_token=${renewedToken}`,
					}),
				}),
			).toBeNull();
		});

		it.each(["database", "secondary storage"] as const)(
			"refreshes with the identifier it registered after /renew-session, with %s",
			async (store) => {
				const { signInAndBind, send, refresh, getSession, testUser } =
					await setup(
						store === "secondary storage"
							? { secondaryStorage: createMemoryStorage() }
							: {},
					);
				const { browser, sessionIdentifier } = await signInAndBind();
				const name = boundCookieName(browser.jar)!;
				const previous = browser.jar.get(name);
				const { session } = await getSession(browser);

				const renewed = await send(browser, "/renew-session", {
					method: "POST",
					body: { password: testUser.password },
				});
				expect(renewed.status).toBe(200);
				expect(browser.jar.get("entro-auth.session_token")).not.toContain(
					session.token,
				);

				const challenge = readRefreshChallenge(
					await refresh(browser, sessionIdentifier),
				)!;
				const signed = await refresh(
					browser,
					sessionIdentifier,
					await browser.sign(challenge),
				);
				expect(signed.status).toBe(200);
				expect(browser.jar.get(name)).not.toBe(previous);
				const current = await getSession(browser);
				expect(current.session.id).toBe(session.id);
				expect(current.session.dbscPublicKey).toBe(session.dbscPublicKey);
			},
		);

		it("ends the browser's session once the renewed session is gone, not another of the user's", async () => {
			const {
				signInAndBind,
				send,
				refresh,
				getSession,
				signIn,
				auth,
				testUser,
			} = await setup();
			const { browser, sessionIdentifier } = await signInAndBind();
			const other = await createBrowser();
			await signIn(other);
			expect(await getSession(other)).not.toBeNull();

			await send(browser, "/renew-session", {
				method: "POST",
				body: { password: testUser.password },
			});
			const { session } = await getSession(browser);
			await (await auth.$context).internalAdapter.deleteSession(session.token);

			const response = await refresh(browser, sessionIdentifier);
			expect(await response.json()).toEqual({
				session_identifier: sessionIdentifier,
				continue: false,
			});
			expect(await getSession(other)).not.toBeNull();
		});
	});

	it("leaves unbound sessions working", async () => {
		const { signIn, getSession } = await setup();
		const browser = await createBrowser();
		await signIn(browser);

		expect(await getSession(browser)).not.toBeNull();
	});

	it("does not offer registration to non-browser clients", async () => {
		const { auth, testUser } = await setup();
		const response = await auth.handler(
			new Request(`${BASE}/sign-in/email`, {
				method: "POST",
				headers: { origin: ORIGIN, "content-type": "application/json" },
				body: JSON.stringify({
					email: testUser.email,
					password: testUser.password,
				}),
			}),
		);

		expect(response.headers.get("secure-session-registration")).toBeNull();
		expect(response.headers.get("set-cookie")).not.toContain(
			"dbsc_registration",
		);
	});

	it("defers the offer for a server-side sign-in to the next browser request", async () => {
		const { auth, testUser, send, register } = await setup();
		const browser = await createBrowser();
		const signedIn = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			headers: new Headers({ "sec-fetch-site": "same-origin" }),
			asResponse: true,
		});
		expect(signedIn.headers.get("secure-session-registration")).toBeNull();
		browser.store(signedIn);
		expect(browser.jar.has("entro-auth.dbsc_registration")).toBe(true);

		const next = await send(browser, "/get-session");
		const challenge = readRegistrationChallenge(next)!;
		expect(challenge).toEqual(expect.any(String));
		expect(browser.jar.has("entro-auth.dbsc_registration")).toBe(false);
		expect((await register(browser, challenge)).status).toBe(200);
	});

	it("lets pages on trusted hosts of the same site trigger a refresh", async () => {
		const { signInAndBind } = await setup({
			trustedOrigins: ["*.localhost", "https://appleid.apple.com"],
		});
		const { instructions } = await signInAndBind();

		expect(instructions.allowed_refresh_initiators).toEqual(["*.localhost"]);
	});

	it("stores the device key with sessions kept in secondary storage", async () => {
		const store = new Map<string, string>();
		const { signInAndBind, getSession, auth } = await setup({
			secondaryStorage: createMemoryStorage(store),
		});
		const { browser } = await signInAndBind();
		expect(await getSession(browser)).not.toBeNull();
		// Sessions live only in secondary storage when it is configured.
		expect(
			[...store.values()].some((value) => value.includes("dbscPublicKey")),
		).toBe(true);

		const token = browser.jar.get("entro-auth.session_token");
		expect(
			await auth.api.getSession({
				headers: new Headers({ cookie: `entro-auth.session_token=${token}` }),
			}),
		).toBeNull();
	});

	it("rejects unsupported configurations at startup", async () => {
		expect(() => dbsc({ boundCookieMaxAge: 120 })).toThrow(/at least 300/);
		await expect(
			getTestInstance({
				plugins: [dbsc()],
				advanced: { defaultCookieAttributes: { partitioned: true } },
			}),
		).rejects.toThrow(/partitioned/);
		await expect(
			getTestInstance({
				plugins: [dbsc()],
				advanced: {
					crossSubDomainCookies: { enabled: true, domain: "example.com" },
				},
			}),
		).rejects.toThrow(/crossSubDomainCookies/);
	});
});

describe("dbsc error codes", () => {
	it("are exported from the client entry and carried by both plugins", () => {
		expect(clientEntry.DBSC_ERROR_CODES).toBe(DBSC_ERROR_CODES);
		expect(clientEntry.dbscClient().$ERROR_CODES).toBe(DBSC_ERROR_CODES);
		expect(dbsc().$ERROR_CODES).toBe(DBSC_ERROR_CODES);
	});
});

/**
 * A client that sends a bearer token may have no place for the bound cookie,
 * and a browser it runs in may be signed in as somebody else.
 */
describe("dbsc and a session used through a bearer token", () => {
	const X = "x@test.com";
	const PASSWORD = "password1234";
	type Db = Awaited<ReturnType<typeof setup>>["db"];

	async function world() {
		const instance = await setup({
			plugins: [
				bearer(),
				multiSession(),
				twoFactor({ skipVerificationOnEnable: true }),
				dbsc(),
			],
			session: { cookieCache: { enabled: true } },
		});
		const { send, signIn, db } = instance;
		const phone = await createBrowser();
		const joined = await send(phone, "/sign-up/email", {
			method: "POST",
			body: { email: X, password: PASSWORD, name: "X" },
		});
		const { user } = await joined.clone().json();
		const authorization = `Bearer ${joined.headers.get("set-auth-token")}`;
		const browser = await createBrowser();
		const y = await (await signIn(browser)).json();
		await send(browser, "/get-session");
		const stored = async (model: string, field: string, value: string) =>
			JSON.stringify(
				await (db as Db).findMany({ model, where: [{ field, value }] }),
			);
		const ofY = async () =>
			(await stored("session", "userId", y.user.id)) +
			(await stored("user", "id", y.user.id));
		const keysOfX = async () =>
			(
				await (db as Db).findMany<{ dbscPublicKey?: string | null }>({
					model: "session",
					where: [{ field: "userId", value: user.id }],
				})
			).map(({ dbscPublicKey }) => dbscPublicKey ?? null);
		return { ...instance, phone, joined, authorization, browser, ofY, keysOfX };
	}

	const changes = [
		{
			path: "/change-password",
			body: {
				currentPassword: PASSWORD,
				newPassword: "another-password",
				revokeOtherSessions: true,
			},
		},
		{ path: "/renew-session", body: { password: PASSWORD } },
		{ path: "/two-factor/enable", body: { password: PASSWORD } },
		{ path: "/update-user", body: { name: "changed" } },
		{ path: "/get-session", body: undefined },
	];

	it.each(changes)(
		"offers no registration beside another session's cookies ($path)",
		async ({ path, body }) => {
			const { send, browser, authorization, ofY, keysOfX } = await world();
			const names = [...browser.jar.keys()];
			const before = await ofY();

			const response = await send(browser, path, {
				method: body ? "POST" : "GET",
				headers: { authorization },
				body,
			});

			expect(response.status).toBe(200);
			expect(response.headers.get("secure-session-registration")).toBeNull();
			const set = parseSetCookieHeader(
				response.headers.get("set-cookie") ?? "",
			);
			expect([...set.keys()].filter((name) => names.includes(name))).toEqual(
				[],
			);
			expect(set.has("entro-auth.dbsc_registration")).toBe(false);
			expect(await ofY()).toBe(before);
			expect(await keysOfX()).toEqual([null]);
			const read = await send(browser, "/get-session");
			expect((await read.json())?.user.email).not.toBe(X);
		},
	);

	it.each(changes.slice(0, 3))(
		"offers none to a client without cookies either, and offers it to a browser ($path)",
		async ({ path, body }) => {
			const { send, phone, authorization } = await world();
			// A browser signed in with the same session, not bound yet.
			const same = await createBrowser();
			for (const [name, value] of phone.jar) same.jar.set(name, value);

			const alone = await send(await createBrowser(), path, {
				method: "POST",
				headers: { authorization },
				body,
			});
			expect(alone.status).toBe(200);
			expect(alone.headers.get("secure-session-registration")).toBeNull();
			expect(alone.headers.getSetCookie()).toEqual([]);

			const again = await world();
			const offered = await again.send(again.phone, path, {
				method: "POST",
				body,
			});
			expect(offered.status).toBe(200);
			expect(readRegistrationChallenge(offered)).toEqual(expect.any(String));
		},
	);

	it("leaves no offer for later where it cannot be made at once", async () => {
		const { auth, authorization, browser } = await world();
		const response = await auth.api.changePassword({
			headers: new Headers({
				authorization,
				cookie: browser.cookieHeader(),
				"sec-fetch-site": "same-origin",
			}),
			body: {
				currentPassword: PASSWORD,
				newPassword: "another-password",
				revokeOtherSessions: true,
			},
			asResponse: true,
		});
		expect(response.status).toBe(200);
		expect(response.headers.getSetCookie()).toEqual([]);
	});

	it("refreshes the browser's own bound session, and tells the token's nothing", async () => {
		const { send, signIn, register, authorization, ofY, keysOfX } =
			await world();
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser));
		const { session_identifier: id } = await (
			await register(browser, challenge ?? "")
		).json();
		const bound = boundCookieName(browser.jar);
		const before = await ofY();
		const refresh = (proof?: string) =>
			send(browser, "/dbsc/refresh", {
				method: "POST",
				headers: {
					authorization,
					"sec-secure-session-id": `"${id}"`,
					...(proof ? { "secure-session-response": proof } : {}),
				},
			});

		const asked = await refresh();
		expect(asked.status).toBe(403);
		expect(asked.headers.getSetCookie()).toEqual([]);
		const [, next = ""] =
			/^"([^"]+)"/.exec(asked.headers.get("secure-session-challenge") ?? "") ??
			[];
		const refreshed = await refresh(await browser.sign(next));

		// The device's key names the session, and nothing else in the request.
		expect(refreshed.status).toBe(200);
		const set = parseSetCookieHeader(refreshed.headers.get("set-cookie") ?? "");
		expect([...set.keys()]).toEqual([bound]);
		expect(await ofY()).toBe(before);
		expect(await keysOfX()).toEqual([null]);
	});

	it("refuses a registration that comes with the token", async () => {
		const { send, phone, joined, authorization, browser, ofY, keysOfX } =
			await world();
		const before = await ofY();
		const challenge = readRegistrationChallenge(joined);
		const response = await send(browser, "/dbsc/register", {
			method: "POST",
			headers: {
				authorization,
				"secure-session-response": await phone.sign(challenge ?? "", {
					jwk: phone.publicJwk,
				}),
			},
		});
		expect(response.status).toBe(400);
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(await keysOfX()).toEqual([null]);
		expect(await ofY()).toBe(before);
	});
});

describe("dbsc and a bearer token beside another session's cookies", () => {
	it("leaves that session's pending registration for its own request", async () => {
		const { auth, testUser, send } = await setup({
			plugins: [bearer(), dbsc()],
		});
		const other = await auth.api.signUpEmail({
			body: { email: "other@test.com", password: "password1234", name: "O" },
			returnHeaders: true,
		});
		const browser = await createBrowser();
		browser.store(
			await auth.api.signInEmail({
				body: { email: testUser.email, password: testUser.password },
				headers: new Headers({ "sec-fetch-site": "same-origin" }),
				asResponse: true,
			}),
		);
		expect(browser.jar.has("entro-auth.dbsc_registration")).toBe(true);

		const read = await send(browser, "/get-session", {
			headers: {
				authorization: `Bearer ${other.headers.get("set-auth-token")}`,
			},
		});
		expect((await read.json())?.user.email).toBe("other@test.com");
		expect(read.headers.getSetCookie()).toEqual([]);
		expect(readRegistrationChallenge(read)).toBeFalsy();

		const next = await send(browser, "/get-session");
		expect(readRegistrationChallenge(next)).toEqual(expect.any(String));
	});
});

describe("dbsc and a read that asks for no refresh", () => {
	it("leaves a pending registration for the next request", async () => {
		const { auth, testUser, send } = await setup();
		const browser = await createBrowser();
		browser.store(
			await auth.api.signInEmail({
				body: { email: testUser.email, password: testUser.password },
				headers: new Headers({ "sec-fetch-site": "same-origin" }),
				asResponse: true,
			}),
		);

		const read = await send(browser, "/get-session?disableRefresh=true");
		expect(await read.json()).not.toBeNull();
		expect(read.headers.getSetCookie()).toEqual([]);

		const next = await send(browser, "/get-session");
		expect(readRegistrationChallenge(next)).toEqual(expect.any(String));
	});

	it("leaves a cached copy from before the session was bound", async () => {
		const { signIn, register, send, getSession } = await setup({
			session: { cookieCache: { enabled: true } },
		});
		const browser = await createBrowser();
		const challenge = readRegistrationChallenge(await signIn(browser));
		const stale = browser.jar.get("entro-auth.session_data") ?? "";
		expect(stale).not.toBe("");
		await register(browser, challenge!);
		browser.jar.set("entro-auth.session_data", stale);

		const read = await send(browser, "/get-session?disableRefresh=true");
		expect(await read.json()).toBeNull();
		expect(read.headers.getSetCookie()).toEqual([]);

		// One that may set cookies drops the copy, so the next finds the session.
		const dropped = await send(browser, "/get-session");
		expect(dropped.headers.get("set-cookie")).toContain("session_data=;");
		expect(await getSession(browser)).not.toBeNull();
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("dbsc across a secret rotation", () => {
	const old = { version: 1, value: "old-secret-that-is-at-least-32-chars" };
	const current = { version: 2, value: "new-secret-that-is-at-least-32-chars" };

	/** The same application before, during and after a rotation. */
	async function rotation(overrides: Partial<EntroAuthOptions> = {}) {
		const before = await setup({ ...overrides, secrets: [old] });
		const { database }: EntroAuthOptions = before.auth.options;
		const restart = (secrets: (typeof old)[]) =>
			setup({ ...overrides, database, secrets }, { disableTestUser: true });
		return {
			before,
			rotated: await restart([current, old]),
			dropped: await restart([current]),
		};
	}

	it("keeps a bound session signed in, and still refreshes it", async () => {
		const { before, rotated, dropped } = await rotation();
		const { browser, sessionIdentifier, nextChallenge } =
			await before.signInAndBind();

		expect(await dropped.getSession(browser)).toBeNull();
		expect(await rotated.getSession(browser)).not.toBeNull();

		const proof = await browser.sign(nextChallenge!);
		const ended = await dropped.refresh(browser, sessionIdentifier, proof);
		expect(await ended.json()).toMatchObject({ continue: false });
		const refreshed = await rotated.refresh(browser, sessionIdentifier, proof);
		expect(await refreshed.json()).toMatchObject({
			session_identifier: sessionIdentifier,
		});
		// The refreshed cookie and the session's own are under the new secret.
		expect(await dropped.getSession(browser)).not.toBeNull();
	});

	it("still makes an offer that was deferred", async () => {
		const { before, rotated, dropped } = await rotation();
		const browser = await createBrowser();
		browser.store(
			await before.auth.api.signInEmail({
				body: {
					email: before.testUser.email,
					password: before.testUser.password,
				},
				headers: new Headers({ "sec-fetch-site": "same-origin" }),
				asResponse: true,
			}),
		);

		const missed = await dropped.send(browser, "/get-session");
		expect(readRegistrationChallenge(missed)).toBeNull();
		const offered = await rotated.send(browser, "/get-session");
		const challenge = readRegistrationChallenge(offered);
		expect(challenge).not.toBeNull();
		expect((await rotated.register(browser, challenge!)).status).toBe(200);
	});

	it("does not have a session remembered that is not to be, when it is bound", async () => {
		const { before, rotated } = await rotation({
			session: { cookieCache: { enabled: true } },
		});
		const browser = await createBrowser();
		const signedIn = await before.send(browser, "/sign-in/email", {
			method: "POST",
			body: {
				email: before.testUser.email,
				password: before.testUser.password,
				rememberMe: false,
			},
		});

		const bound = await rotated.register(
			browser,
			readRegistrationChallenge(signedIn)!,
		);
		expect(bound.status).toBe(200);
		const cache = parseSetCookieHeader(
			bound.headers.get("set-cookie") ?? "",
		).get("entro-auth.session_data");
		expect(cache?.value).toBeTruthy();
		expect(cache?.["max-age"]).toBeUndefined();
	});
});
