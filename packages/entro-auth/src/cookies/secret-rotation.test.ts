import { base64Url } from "@entro-auth/core/utils/base64";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	makeSignature,
	signJWT,
	symmetricDecodeJWT,
	symmetricEncodeJWT,
} from "../crypto";
import type { Deployment } from "../test-utils/secret-rotation";
import {
	createRotation,
	secretA,
	secretB,
	send,
	withCookies,
} from "../test-utils/secret-rotation";
import { getTestInstance } from "../test-utils/test-instance";
import type { EntroAuthOptions } from "../types";
import { parseSetCookieHeader } from "./cookie-utils";
import { getCookieCache } from "./index";

const DAY = 60 * 60 * 24;

const PERSON = { email: "test@test.com", password: "test123456" };

async function signIn(instance: Deployment, rememberMe?: boolean) {
	return withCookies(
		await send(instance, "/sign-in/email", { body: { ...PERSON, rememberMe } }),
	);
}

const getSession = (instance: Deployment, headers: Headers) =>
	send(instance, "/get-session", { headers });

const cookiesSetBy = (response: Response) =>
	parseSetCookieHeader(response.headers.get("set-cookie") ?? "");

const signedWith = async (value: string, secret: string) =>
	`${value}.${await makeSignature(value, secret)}`;

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllEnvs();
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("session cookies across a secret rotation", () => {
	it("keeps a signed-in person signed in and signs the cookie with the new secret", async () => {
		const { before, rotated, dropped } = await createRotation(() => ({}));
		const headers = await signIn(before);

		const response = await getSession(rotated, headers);
		const data = await response.json();
		expect(data?.user.email).toBe(PERSON.email);

		const cookie = cookiesSetBy(response).get("entro-auth.session_token");
		expect(cookie?.value).toBe(
			await signedWith(data.session.token, secretB.value),
		);
		const maxAge = Number(cookie?.["max-age"]);
		expect(maxAge).toBeGreaterThan(7 * DAY - 60);
		expect(maxAge).toBeLessThanOrEqual(7 * DAY);

		// Without the old secret the old cookie is refused and the new one is not.
		expect(await (await getSession(dropped, headers)).json()).toBeNull();
		const kept = await getSession(dropped, withCookies(response, headers));
		expect((await kept.json())?.session.token).toBe(data.session.token);
	});

	it("leaves a cookie the current secret signed as it is", async () => {
		const { rotated } = await createRotation(() => ({}));
		const headers = await signIn(rotated);

		const response = await getSession(rotated, headers);
		expect(await response.json()).not.toBeNull();
		expect(cookiesSetBy(response).has("entro-auth.session_token")).toBe(false);
	});

	it("does not lengthen the session: the new cookie ends when the session does", async () => {
		const { before, rotated } = await createRotation(() => ({
			session: { disableSessionRefresh: true },
		}));
		const headers = await signIn(before);

		vi.useFakeTimers({ now: Date.now() + 5 * DAY * 1000 });
		const response = await getSession(rotated, headers);
		expect(await response.json()).not.toBeNull();
		const maxAge = Number(
			cookiesSetBy(response).get("entro-auth.session_token")?.["max-age"],
		);
		expect(maxAge).toBeGreaterThan(2 * DAY - 60);
		expect(maxAge).toBeLessThanOrEqual(2 * DAY);
	});

	it("sends the new cookie from any endpoint that reads the session", async () => {
		const { before, rotated } = await createRotation(() => ({}));
		const headers = await signIn(before);

		const { session } = await (await getSession(before, headers)).json();

		const response = await send(rotated, "/list-sessions", { headers });
		expect(response.status).toBe(200);
		expect(cookiesSetBy(response).get("entro-auth.session_token")?.value).toBe(
			await signedWith(session.token, secretB.value),
		);
	});

	it("does not sign a new cookie for a session a plugin refuses", async () => {
		const { before, rotated } = await createRotation(() => ({
			plugins: [{ id: "refuses", validateSession: () => false }],
		}));
		const headers = await signIn(before);

		const response = await getSession(rotated, headers);
		expect(await response.json()).toBeNull();
		expect(cookiesSetBy(response).has("entro-auth.session_token")).toBe(false);
	});

	it("keeps a session that is not to be remembered a browser-session one", async () => {
		const { before, rotated, dropped } = await createRotation(() => ({}));
		const headers = await signIn(before, false);

		const response = await getSession(rotated, headers);
		const data = await response.json();
		const cookies = cookiesSetBy(response);
		expect(cookies.get("entro-auth.session_token")).toMatchObject({
			value: await signedWith(data.session.token, secretB.value),
		});
		expect(
			cookies.get("entro-auth.session_token")?.["max-age"],
		).toBeUndefined();
		expect(cookies.get("entro-auth.dont_remember")).toMatchObject({
			value: await signedWith("true", secretB.value),
		});
		expect(
			cookies.get("entro-auth.dont_remember")?.["max-age"],
		).toBeUndefined();

		// An endpoint that writes the session cookie reads the marker too.
		const session = headers.get("cookie") ?? "";
		const rename = (instance: Deployment, cookie: string) =>
			send(instance, "/update-user", {
				body: { name: "renamed" },
				headers: new Headers({ cookie }),
			});
		const renamed = await rename(rotated, session);
		expect(renamed.status).toBe(200);
		expect(
			cookiesSetBy(renamed).get("entro-auth.session_token")?.["max-age"],
		).toBeUndefined();

		// With the old secret gone, its marker says nothing: the same session,
		// under a cookie of the new secret, is written as a remembered one.
		const mixed = `entro-auth.session_token=${encodeURIComponent(
			await signedWith(data.session.token, secretB.value),
		)}; ${session
			.split("; ")
			.find((pair) => pair.startsWith("entro-auth.dont_remember="))}`;
		const forgotten = await rename(dropped, mixed);
		expect(
			cookiesSetBy(forgotten).get("entro-auth.session_token")?.["max-age"],
		).toBeDefined();
	});

	it("ends the session on sign-out", async () => {
		const { before, rotated, dropped } = await createRotation(() => ({}));
		const headers = await signIn(before);
		const data = await before.auth.api.getSession({ headers });
		const { internalAdapter } = await rotated.auth.$context;
		const stored = () => internalAdapter.findSession(data!.session.token);

		await send(dropped, "/sign-out", { headers, body: {} });
		expect(await stored()).not.toBeNull();

		await send(rotated, "/sign-out", { headers, body: {} });
		expect(await stored()).toBeNull();
	});

	it("accepts a cookie from before `secrets`, while `secret` stays set", async () => {
		const single = await getTestInstance({ secret: secretA.value });
		const headers = await signIn(single);
		const { database }: EntroAuthOptions = single.auth.options;
		const restart = (secret: string | undefined) =>
			getTestInstance(
				{ database, secret, secrets: [secretB] },
				{ disableTestUser: true },
			);

		const kept = await getSession(await restart(secretA.value), headers);
		expect((await kept.json())?.user.email).toBe(PERSON.email);
		const removed = await getSession(await restart(undefined), headers);
		expect(await removed.json()).toBeNull();
	});

	it("accepts only the one secret when `secret` is all there is", async () => {
		const single = await getTestInstance({ secret: secretA.value });
		const headers = await signIn(single);
		const { database }: EntroAuthOptions = single.auth.options;
		const replaced = await getTestInstance(
			{ database, secret: secretB.value },
			{ disableTestUser: true },
		);

		const same = await getSession(single, headers);
		expect(await same.json()).not.toBeNull();
		expect(same.headers.getSetCookie()).toEqual([]);
		const other = await getSession(replaced, headers);
		expect(await other.json()).toBeNull();
		expect(other.headers.getSetCookie()).toEqual([]);
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe.each(["compact", "jwt", "jwe"] as const)(
	"the %s cookie cache across a secret rotation",
	(strategy) => {
		const session = {
			cookieCache: { enabled: true, strategy, maxAge: 300 },
		} satisfies EntroAuthOptions["session"];
		const read = (headers: Headers, { value }: typeof secretA) =>
			getCookieCache(headers, { strategy, secret: value });

		it("is read, and written again under the new secret as it was", async () => {
			// Stateless, so the cache is the only place the session can come from.
			const { before, rotated, dropped } = await createRotation(() => ({
				database: undefined,
				session: {
					cookieCache: {
						...session.cookieCache,
						claims: () => ({ plan: "pro" }),
					},
				},
			}));
			const headers = await signIn(before);
			const cached = await read(headers, secretA);
			expect(cached?.claims).toEqual({ plan: "pro" });

			vi.useFakeTimers({ now: Date.now() + 100_000 });
			const response = await getSession(rotated, headers);
			expect((await response.json())?.session.token).toBe(
				cached?.session.token,
			);

			// The same data, for no longer than it had left.
			const maxAge = Number(
				cookiesSetBy(response).get("entro-auth.session_data")?.["max-age"],
			);
			expect(maxAge).toBeGreaterThan(190);
			expect(maxAge).toBeLessThanOrEqual(200);
			const renewed = withCookies(response, headers);
			expect(await read(renewed, secretB)).toMatchObject({
				updatedAt: cached?.updatedAt,
				claims: { plan: "pro" },
			});

			expect(await (await getSession(dropped, headers)).json()).toBeNull();
			const kept = await getSession(dropped, renewed);
			expect((await kept.json())?.session.token).toBe(cached?.session.token);
			expect(cookiesSetBy(kept).has("entro-auth.session_data")).toBe(false);
		});

		it("stays a browser-session cookie when the session is not to be remembered", async () => {
			const { before, rotated } = await createRotation(() => ({
				database: undefined,
				session,
			}));
			const headers = await signIn(before, false);

			const response = await getSession(rotated, headers);
			expect(await response.json()).not.toBeNull();
			const cache = cookiesSetBy(response).get("entro-auth.session_data");
			expect(cache?.value).toBeTruthy();
			expect(cache?.["max-age"]).toBeUndefined();
		});

		it("is read by getCookieCache under any secret it is given", async () => {
			const { before } = await createRotation(() => ({ session }));
			const headers = await signIn(before);

			expect(
				await getCookieCache(headers, {
					strategy,
					secrets: [secretB, secretA],
				}),
			).not.toBeNull();
			expect(
				await getCookieCache(headers, { strategy, secrets: [secretB] }),
			).toBeNull();

			// The environment, as `entroAuth()` reads it.
			vi.stubEnv("ENTRO_AUTH_SECRET", "");
			vi.stubEnv("AUTH_SECRET", "");
			vi.stubEnv(
				"ENTRO_AUTH_SECRETS",
				`${secretB.version}:${secretB.value},${secretA.version}:${secretA.value}`,
			);
			expect(await getCookieCache(headers, { strategy })).not.toBeNull();
			vi.stubEnv("ENTRO_AUTH_SECRETS", `${secretB.version}:${secretB.value}`);
			expect(await getCookieCache(headers, { strategy })).toBeNull();
			vi.stubEnv("ENTRO_AUTH_SECRET", secretA.value);
			expect(await getCookieCache(headers, { strategy })).not.toBeNull();
			// A secret passed in is the only one that counts.
			expect(
				await getCookieCache(headers, { strategy, secret: secretB.value }),
			).toBeNull();
		});
	},
);

describe("refreshing the cookie cache of a session that is not to be remembered", () => {
	it("keeps the cache a browser-session cookie", async () => {
		const instance = await getTestInstance({
			database: undefined,
			session: {
				cookieCache: {
					enabled: true,
					maxAge: 300,
					refreshCache: { updateAge: 60 },
				},
			},
		});
		const headers = await signIn(instance, false);

		vi.useFakeTimers({ now: Date.now() + 250_000 });
		const response = await getSession(instance, headers);
		expect(await response.json()).not.toBeNull();
		const cache = cookiesSetBy(response).get("entro-auth.session_data");
		expect(cache?.value).toBeTruthy();
		expect(cache?.["max-age"]).toBeUndefined();
	});
});

/**
 * Whoever knows an earlier secret can make both cookies of a session that
 * never was. Accepting them ends with that secret, so nothing they claim may
 * come back under the current one.
 */
describe.each(["compact", "jwt", "jwe"] as const)(
	"a %s cookie cache forged with an earlier secret",
	(strategy) => {
		const session = {
			cookieCache: { enabled: true, strategy, maxAge: 300 },
		} satisfies EntroAuthOptions["session"];
		const YEAR = 365 * DAY * 1000;
		const inAYear = () => new Date(Date.now() + YEAR);

		interface Forged {
			token: string;
			user: object;
			expiresAt?: Date;
			rememberMe?: boolean;
		}
		/** Both cookies, signed with the earlier secret. */
		async function forge({
			token,
			user,
			expiresAt = inAYear(),
			rememberMe = true,
		}: Forged) {
			const payload = {
				session: {
					id: "forged",
					token,
					userId: "victim",
					createdAt: new Date(),
					updatedAt: new Date(),
					expiresAt: inAYear(),
				},
				user: {
					id: "victim",
					email: "victim@test.com",
					name: "Victim",
					emailVerified: true,
					createdAt: new Date(),
					updatedAt: new Date(),
					...user,
				},
				updatedAt: Date.now(),
				version: "1",
			};
			const seconds = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
			let cache: string;
			if (strategy === "jwt") {
				cache = await signJWT(payload, secretA.value, seconds);
			} else if (strategy === "jwe") {
				cache = await symmetricEncodeJWT(
					payload,
					secretA.value,
					"entro-auth-session",
					seconds,
				);
			} else {
				const expires = expiresAt.getTime();
				cache = base64Url.encode(
					JSON.stringify({
						session: payload,
						expiresAt: expires,
						signature: await createHMAC("SHA-256", "base64urlnopad").sign(
							secretA.value,
							JSON.stringify({ ...payload, expiresAt: expires }),
						),
					}),
					{ padding: false },
				);
			}
			const signed = async (value: string) =>
				encodeURIComponent(await signedWith(value, secretA.value));
			return new Headers({
				cookie: [
					`entro-auth.session_token=${await signed(token)}`,
					`entro-auth.session_data=${cache}`,
					...(rememberMe
						? []
						: [`entro-auth.dont_remember=${await signed("true")}`]),
				].join("; "),
			});
		}
		const secondaryStorage = () => {
			const store = new Map<string, string>();
			return {
				get: (key: string) => store.get(key) ?? null,
				set: (key: string, value: string) => {
					store.set(key, value);
				},
				delete: (key: string) => {
					store.delete(key);
				},
				getAndDelete: (key: string) => {
					const value = store.get(key) ?? null;
					store.delete(key);
					return value;
				},
				increment: (key: string) => {
					const count = Number(store.get(key) ?? 0) + 1;
					store.set(key, String(count));
					return count;
				},
			};
		};

		describe.each(["database", "secondary storage"] as const)(
			"with sessions in the %s",
			(kind) => {
				const setup = () => {
					const shared = secondaryStorage();
					return createRotation(() => ({
						session,
						...(kind === "database"
							? {}
							: { database: undefined, secondaryStorage: shared }),
					}));
				};

				it("is refused, and nothing is signed for it", async () => {
					const { rotated, dropped } = await setup();
					const headers = await forge({ token: "never-stored", user: {} });

					const response = await getSession(rotated, headers);
					expect(await response.json()).toBeNull();
					for (const { value } of cookiesSetBy(response).values()) {
						expect(value).toBe("");
					}
					const after = withCookies(response, headers);
					expect(await (await getSession(dropped, after)).json()).toBeNull();
				});

				it("cannot say who a stored session belongs to", async () => {
					const { before, rotated } = await setup();
					for (const rememberMe of [true, false]) {
						const own = await signIn(before, rememberMe);
						const { session: stored } = await (
							await getSession(before, own)
						).json();
						const headers = await forge({
							token: stored.token,
							user: { role: "admin" },
							rememberMe,
						});

						const response = await getSession(rotated, headers);
						expect((await response.json())?.user.email).toBe(PERSON.email);
						const renewed = await getCookieCache(
							withCookies(response, headers),
							{ strategy, secret: secretB.value },
						);
						expect(renewed?.user.email).toBe(PERSON.email);
					}
				});

				it("does not keep a real session from surviving the rotation", async () => {
					const { before, rotated, dropped } = await setup();
					const headers = await signIn(before);

					const response = await getSession(rotated, headers);
					expect((await response.json())?.user.email).toBe(PERSON.email);
					const kept = await getSession(
						dropped,
						withCookies(response, headers),
					);
					expect((await kept.json())?.user.email).toBe(PERSON.email);
				});
			},
		);

		it.each([false, { updateAge: 60 }])(
			"lasts no longer than a new one without a session store (refreshCache: %o)",
			async (refreshCache) => {
				const { rotated, dropped } = await createRotation(() => ({
					database: undefined,
					session: {
						cookieCache: { ...session.cookieCache, refreshCache },
					},
				}));
				for (const expiresAt of [
					inAYear(),
					// Due to be refreshed.
					new Date(Date.now() + 30_000),
				]) {
					const headers = await forge({
						token: "never-stored",
						user: {},
						expiresAt,
					});
					const response = await getSession(rotated, headers);
					// Its cookies are all there is to go by, while the secret counts.
					expect(await response.json()).not.toBeNull();
					const cookies = cookiesSetBy(response);
					expect(
						Number(cookies.get("entro-auth.session_data")?.["max-age"]),
					).toBeLessThanOrEqual(300);
					expect(
						Number(cookies.get("entro-auth.session_token")?.["max-age"]),
					).toBeLessThanOrEqual(7 * DAY);

					const renewed = withCookies(response, headers);
					const cached = await getCookieCache(renewed, {
						strategy,
						secret: secretB.value,
					});
					expect(
						new Date(cached?.session.expiresAt ?? 0).getTime(),
					).toBeLessThanOrEqual(Date.now() + 7 * DAY * 1000);

					vi.useFakeTimers({ now: Date.now() + 330_000 });
					expect(await (await getSession(dropped, renewed)).json()).toBeNull();
					vi.useRealTimers();
				}
			},
		);
	},
);

describe("a caller that asks for no refresh", () => {
	const DAYS = 7 * DAY;
	const noRefresh = (instance: Deployment, headers: Headers) =>
		send(instance, "/get-session?disableRefresh=true", { headers });

	it.each(["compact", "jwt", "jwe"] as const)(
		"leaves a stateless session as it is, however close its end (%s)",
		async (strategy) => {
			const instance = await getTestInstance({
				database: undefined,
				session: {
					cookieCache: {
						enabled: true,
						strategy,
						maxAge: DAYS,
						refreshCache: { updateAge: DAYS - 60 },
					},
				},
			});
			const headers = await signIn(instance);
			vi.useFakeTimers({ now: Date.now() + DAY * 1000 });

			const response = await noRefresh(instance, headers);
			expect((await response.json())?.user.email).toBe(PERSON.email);
			expect(response.headers.getSetCookie()).toEqual([]);
			// A read that may set cookies refreshes them.
			const refreshed = await getSession(instance, headers);
			expect(cookiesSetBy(refreshed).has("entro-auth.session_token")).toBe(
				true,
			);
		},
	);

	it("clears nothing either, whatever is wrong with the cookies", async () => {
		const instance = await getTestInstance({
			session: { cookieCache: { enabled: true } },
		});
		const headers = await signIn(instance);
		const cookie = headers.get("cookie") ?? "";
		const unreadable = new Headers({
			cookie: cookie.replace(/session_data=[^;]+/, "session_data=nonsense"),
		});
		const read = await noRefresh(instance, unreadable);
		expect((await read.json())?.user.email).toBe(PERSON.email);
		expect(read.headers.getSetCookie()).toEqual([]);

		await send(instance, "/sign-out", { headers, body: {} });
		const ended = await noRefresh(instance, unreadable);
		expect(await ended.json()).toBeNull();
		expect(ended.headers.getSetCookie()).toEqual([]);
	});

	it("is given the session and no cookie", async () => {
		for (const cookieCache of [undefined, { enabled: true }]) {
			for (const rememberMe of [true, false]) {
				const { before, rotated } = await createRotation(() => ({
					session: { cookieCache },
				}));
				const headers = await signIn(before, rememberMe);

				const response = await send(
					rotated,
					"/get-session?disableRefresh=true",
					{ headers },
				);
				expect((await response.json())?.user.email).toBe(PERSON.email);
				expect(response.headers.getSetCookie()).toEqual([]);
			}
		}
	});
});

/** Without a database the cookie is the only place the account is kept. */
describe("the account cookie of an app without a database", () => {
	const options = () => ({
		database: undefined,
		// Every read refreshes the cache, and writes the account cookie with it.
		session: {
			cookieCache: {
				enabled: true,
				maxAge: 7 * DAY,
				refreshCache: { updateAge: 7 * DAY },
			},
		},
	});
	const accountOf = (userId: string) => ({
		id: "account",
		providerId: "github",
		accountId: "provider-account",
		userId,
		accessToken: "forged",
		createdAt: new Date(),
		updatedAt: new Date(),
	});
	async function withAccount(headers: Headers, userId: string, secret: string) {
		const value = await symmetricEncodeJWT(
			accountOf(userId),
			secret,
			"entro-auth-account",
			7 * DAY,
		);
		return new Headers({
			cookie: `${headers.get("cookie")}; entro-auth.account_data=${value}`,
		});
	}
	const accounts = async (instance: Deployment, headers: Headers) => {
		const listed = await send(instance, "/list-accounts", { headers });
		const found: { accountId: string }[] = await listed.json();
		return found.map(({ accountId }) => accountId);
	};
	const accessToken = (instance: Deployment, headers: Headers) =>
		send(instance, "/get-access-token", {
			headers,
			body: { useAccountCookie: true },
		});

	it.each([true, false])(
		"is ignored and cleared when an earlier secret made it for somebody else (refreshCache: %s)",
		async (refreshes) => {
			const { before, rotated } = await createRotation(() => {
				const { session, ...rest } = options();
				return refreshes
					? { ...rest, session }
					: {
							...rest,
							session: {
								cookieCache: { ...session.cookieCache, refreshCache: false },
							},
						};
			});
			const headers = await withAccount(
				await signIn(before),
				"somebody-else",
				secretA.value,
			);

			expect(await accounts(rotated, headers)).toEqual([]);
			const refused = await accessToken(rotated, headers);
			expect(refused.status).toBe(400);
			expect(await refused.json()).toMatchObject({ code: "ACCOUNT_NOT_FOUND" });

			const response = await getSession(rotated, headers);
			expect((await response.json())?.user.email).toBe(PERSON.email);
			expect(
				cookiesSetBy(response).get("entro-auth.account_data"),
			).toMatchObject({ value: "", "max-age": 0 });
		},
	);

	it("does not outlive the session, however often it is written", async () => {
		const { before, rotated, dropped } = await createRotation(options);
		// A session that is not to be remembered lasts a day.
		const signedIn = await signIn(before, false);
		const { user, session } = await (await getSession(before, signedIn)).json();
		const ends = new Date(session.expiresAt).getTime();
		expect(ends).toBeLessThanOrEqual(Date.now() + DAY * 1000);
		let headers = await withAccount(signedIn, user.id, secretA.value);

		for (const instance of [rotated, dropped, dropped]) {
			vi.useFakeTimers({ now: Date.now() + 7 * 60 * 60 * 1000 });
			const response = await getSession(instance, headers);
			const cookie = cookiesSetBy(response).get("entro-auth.account_data");
			expect(cookie?.value).toBeTruthy();
			expect(Number(cookie?.["max-age"])).toBeLessThanOrEqual(
				(ends - Date.now()) / 1000,
			);
			const account = await symmetricDecodeJWT<{ exp: number }>(
				cookie?.value ?? "",
				secretB.value,
				"entro-auth-account",
			);
			expect((account?.exp ?? Infinity) * 1000).toBeLessThanOrEqual(ends);
			headers = withCookies(response, headers);
			expect(await accounts(instance, headers)).toEqual(["provider-account"]);
		}
	});
});
