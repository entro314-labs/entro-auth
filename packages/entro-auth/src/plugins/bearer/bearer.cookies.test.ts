import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createAuthMiddleware,
	createEmailVerificationToken,
	getSessionFromCtx,
} from "../../api";
import { entroAuth } from "../../auth/full";
import { parseCookies, parseSetCookieHeader } from "../../cookies";
import { signJWT, symmetricEncodeJWT } from "../../crypto";
import { send, withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthPlugin } from "../../types";
import { accountEvents } from "../account-events";
import { admin } from "../admin";
import { anonymous } from "../anonymous";
import { multiSession } from "../multi-session";
import { organization } from "../organization";
import { twoFactor } from "../two-factor";
import { bearer } from ".";

/**
 * A client that sends a bearer token keeps the token, not cookies: its session
 * is handed back in `set-auth-token` only.
 */
const PERSON = { email: "test@test.com", password: "test123456" };

type Options = NonNullable<Parameters<typeof getTestInstance>[0]>;

async function setup(options: Options = {}, rememberMe = true) {
	const instance = await getTestInstance({
		...options,
		plugins: [organization(), twoFactor(), multiSession(), anonymous()],
	});
	const signedIn = await send(instance, "/sign-in/email", {
		body: { ...PERSON, rememberMe },
	});
	// Signing in hands out both, for whichever the client keeps.
	const token = signedIn.headers.get("set-auth-token") ?? "";
	expect(token).not.toBe("");
	expect(signedIn.headers.get("set-cookie")).toContain("session_token=");
	const headers = new Headers({ authorization: `Bearer ${token}` });
	return { instance, signedIn, token, headers };
}

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("a session read with a bearer token", () => {
	it.each([
		{ name: "without a cookie cache", session: undefined },
		{ name: "with one", session: { cookieCache: { enabled: true } } },
	])("is refreshed without a cookie ($name)", async ({ session }) => {
		// Not to be remembered: due for a refresh at the first read.
		const { instance, headers, token } = await setup({ session }, false);

		const response = await send(instance, "/get-session", { headers });

		expect((await response.json())?.user.email).toBe(PERSON.email);
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(response.headers.get("set-auth-token")).toBe(token);
	});

	it("is written back without a cookie by the endpoints that change it", async () => {
		const { instance, headers } = await setup({
			session: { cookieCache: { enabled: true } },
		});
		const created = await send(instance, "/organization/create", {
			headers,
			body: { name: "Acme", slug: "acme" },
		});
		expect(created.headers.getSetCookie()).toEqual([]);
		const { id } = await created.json();
		for (const { path, body } of [
			{ path: "/update-user", body: { name: "renamed" } },
			{ path: "/organization/set-active", body: { organizationId: id } },
		]) {
			const response = await send(instance, path, { headers, body });
			expect(`${path} ${response.status}`).toBe(`${path} 200`);
			expect(response.headers.getSetCookie()).toEqual([]);
			expect(response.headers.get("set-auth-token")).toBeTruthy();
		}
	});

	it("is handed on in the header alone when it gets a new token", async () => {
		const { instance, headers, token } = await setup();

		const renewed = await send(instance, "/renew-session", {
			headers,
			body: { password: PERSON.password },
		});

		expect(renewed.status).toBe(200);
		expect(renewed.headers.getSetCookie()).toEqual([]);
		const next = renewed.headers.get("set-auth-token") ?? "";
		expect(next).toBeTruthy();
		expect(next).not.toBe(token);
		const read = await send(instance, "/get-session", {
			headers: new Headers({ authorization: `Bearer ${next}` }),
		});
		expect((await read.json())?.user.email).toBe(PERSON.email);
	});

	it("leaves the cookies of another session alone", async () => {
		const { instance, headers } = await setup(
			{ session: { cookieCache: { enabled: true } } },
			false,
		);
		const other = withCookies(
			await send(instance, "/sign-in/email", { body: PERSON }),
		);
		const both = new Headers(other);
		both.set("authorization", headers.get("authorization") ?? "");

		for (const { path, body } of [
			{ path: "/get-session", body: undefined },
			{ path: "/update-user", body: { name: "renamed" } },
			{ path: "/sign-out", body: {} },
		]) {
			const response = await send(instance, path, { headers: both, body });
			expect({ path, cookies: response.headers.getSetCookie() }).toEqual({
				path,
				cookies: [],
			});
		}
		// It ended the bearer's session, and that one only.
		const bearer = await send(instance, "/get-session", { headers });
		expect(await bearer.json()).toBeNull();
		const read = await send(instance, "/get-session", { headers: other });
		expect((await read.json())?.user.email).toBe(PERSON.email);
	});

	it("keeps its cookie refreshed when the request carries that too", async () => {
		const { instance, signedIn, headers } = await setup();
		const both = withCookies(signedIn);
		both.set("authorization", headers.get("authorization") ?? "");

		vi.useFakeTimers({
			now: Date.now() + 2 * 24 * 60 * 60 * 1000,
			toFake: ["Date"],
		});
		const response = await send(instance, "/get-session", { headers: both });

		expect(response.headers.get("set-cookie")).toContain("session_token=");
		expect(response.headers.get("set-auth-token")).toBeTruthy();
	});

	it("still becomes the account an anonymous visitor signs in to", async () => {
		const linked: string[] = [];
		const secret = "a-secret-that-is-at-least-32-characters-long";
		const instance = await getTestInstance({
			secret,
			emailVerification: { autoSignInAfterVerification: true },
			plugins: [
				anonymous({
					async onLinkAccount({ newUser }) {
						linked.push(newUser.user.email);
					},
				}),
			],
		});
		const visitor = await send(instance, "/sign-in/anonymous", { body: {} });
		const headers = new Headers({
			authorization: `Bearer ${visitor.headers.get("set-auth-token")}`,
		});
		const token = await createEmailVerificationToken(secret, PERSON.email);

		// Reads the visitor's session first, then signs the person in.
		const verified = await send(instance, `/verify-email?token=${token}`, {
			headers,
		});

		expect(verified.status).toBe(200);
		// A sign-in, so the new session comes in both.
		expect(verified.headers.get("set-cookie")).toContain("session_token=");
		expect(linked).toEqual([PERSON.email]);
		const next = verified.headers.get("set-auth-token");
		const read = await send(instance, "/get-session", {
			headers: new Headers({ authorization: `Bearer ${next}` }),
		});
		expect((await read.json())?.user.email).toBe(PERSON.email);
	});
});

/**
 * The header can hold anything that looks like a token: that of a session that
 * has ended, or another API's key, which the plugin signs itself. Unless its
 * session is found and accepted, the cookies are what the request came with.
 */
describe("a bearer header without a live session, beside a session cookie", () => {
	async function dead(kind: string) {
		const { instance, headers } = await setup();
		const cookies = withCookies(
			await send(instance, "/sign-in/email", { body: PERSON }),
		);
		const { internalAdapter } = await instance.auth.$context;
		const { session } = await (
			await send(instance, "/get-session", { headers: cookies })
		).json();
		const both = new Headers(cookies);
		if (kind === "an ended session") {
			await send(instance, "/sign-out", { headers, body: {} });
			both.set("authorization", headers.get("authorization") ?? "");
		} else {
			both.set("authorization", "Bearer somebody-elses-api-key");
		}
		const isStored = async () =>
			!!(await internalAdapter.findSession(session.token));
		return { instance, both, session, isStored };
	}
	const kinds = ["an ended session", "another API's key"];

	it.each(kinds)("signs out the cookie's session (%s)", async (kind) => {
		const { instance, both, isStored } = await dead(kind);
		expect(await isStored()).toBe(true);

		const out = await send(instance, "/sign-out", { headers: both, body: {} });

		expect(await out.json()).toMatchObject({ success: true });
		expect(await isStored()).toBe(false);
		const cleared = parseSetCookieHeader(out.headers.get("set-cookie") ?? "");
		expect(cleared.get("entro-auth.session_token")).toMatchObject({
			value: "",
			"max-age": 0,
		});
		// The device's other sessions go with it, as they do without the header.
		expect(
			[...cleared.keys()].filter((name) => name.includes("_multi-")),
		).toHaveLength(1);
	});

	it.each(kinds)("reads the cookie's session (%s)", async (kind) => {
		const { instance, both, session } = await dead(kind);
		const read = await send(instance, "/get-session", { headers: both });
		expect((await read.json())?.session.id).toBe(session.id);
	});

	it.each([...kinds, "a live session"])(
		"lets a cookie client sign in with an ID token (%s)",
		async (kind) => {
			const instance = await getTestInstance({
				socialProviders: {
					google: {
						clientId: "test",
						clientSecret: "test",
						verifyIdToken: async () => true,
					},
				},
				// Behind the bearer plugin: it reads the session of the cookie.
				plugins: [anonymous()],
			});
			const first = await send(instance, "/sign-in/email", { body: PERSON });
			const authorization =
				kind === "another API's key"
					? "Bearer somebody-elses-api-key"
					: `Bearer ${first.headers.get("set-auth-token")}`;
			if (kind === "an ended session") {
				await send(instance, "/sign-out", {
					headers: new Headers({ authorization }),
					body: {},
				});
			}
			const headers = withCookies(
				await send(instance, "/sign-in/anonymous", { body: {} }),
			);
			headers.set("authorization", authorization);

			const signedIn = await send(instance, "/sign-in/social", {
				headers,
				body: {
					provider: "google",
					idToken: {
						token: await signJWT(
							{
								sub: "google-user",
								email: "google-user@test.com",
								email_verified: true,
								name: "Google User",
							},
							"any-key-since-the-token-is-not-verified-here",
						),
					},
				},
			});

			expect(signedIn.status).toBe(200);
			const cookies = new Headers(headers);
			cookies.delete("authorization");
			const read = await send(instance, "/get-session", {
				headers: withCookies(signedIn, cookies),
			});
			expect((await read.json())?.user.email).toBe("google-user@test.com");
			expect(signedIn.headers.get("set-auth-token")).toBeTruthy();
		},
	);

	it("still clears the cookies of a sign-out that has no session left", async () => {
		const { instance } = await setup();
		const out = await send(instance, "/sign-out", {
			headers: new Headers({
				authorization: "Bearer somebody-elses-api-key",
				cookie: "entro-auth.session_data=left-over",
			}),
			body: {},
		});
		expect(out.headers.get("set-cookie")).toContain("session_data=; Max-Age=0");
	});
});

describe("a session another one is changed for, beside a bearer token", () => {
	it("comes in both, the cookie and the header", async () => {
		const { instance, headers, signedIn } = await setup();
		const other = await send(instance, "/sign-up/email", {
			body: { email: "other@test.com", password: "password1234", name: "O" },
		});
		const { token } = await other.clone().json();
		const both = withCookies(other, withCookies(signedIn));
		both.set("authorization", headers.get("authorization") ?? "");

		const switched = await send(instance, "/multi-session/set-active", {
			headers: both,
			body: { sessionToken: token },
		});
		expect((await switched.json()).user.email).toBe("other@test.com");
		expect(switched.headers.get("set-cookie")).toContain("session_token=");
		expect(switched.headers.get("set-auth-token")).toContain(token);
	});

	it("comes in both when an administrator impersonates somebody", async () => {
		const instance = await getTestInstance({ plugins: [admin()] });
		await instance.db.update({
			model: "user",
			where: [{ field: "email", value: PERSON.email }],
			update: { role: "admin" },
		});
		const target = await instance.auth.api.signUpEmail({
			body: { email: "target@test.com", password: "password1234", name: "T" },
		});
		const signedIn = await send(instance, "/sign-in/email", { body: PERSON });
		const headers = new Headers({
			authorization: `Bearer ${signedIn.headers.get("set-auth-token")}`,
		});

		const started = await send(instance, "/admin/impersonate-user", {
			headers,
			body: { userId: target.user.id },
		});

		expect(started.headers.get("set-cookie")).toContain("session_token=");
		const read = await send(instance, "/get-session", {
			headers: new Headers({
				authorization: `Bearer ${started.headers.get("set-auth-token")}`,
			}),
		});
		expect((await read.json())?.user.email).toBe("target@test.com");
	});
});

describe("the account cookie of a client that sends a bearer token", () => {
	it("is kept up with the session", async () => {
		const secret = "a-secret-that-is-at-least-32-characters-long";
		const { instance, headers } = await setup({
			secret,
			session: { cookieCache: { enabled: true } },
			account: { storeAccountCookie: true },
		});
		const { user } = await (
			await send(instance, "/get-session", { headers })
		).json();
		const account = await symmetricEncodeJWT(
			{ id: "account", providerId: "google", accountId: "g", userId: user.id },
			secret,
			"entro-auth-account",
		);
		headers.set("cookie", `entro-auth.account_data=${account}`);

		const response = await send(instance, "/get-session", { headers });

		const cookies = parseSetCookieHeader(
			response.headers.get("set-cookie") ?? "",
		);
		expect([...cookies.keys()]).toEqual(["entro-auth.account_data"]);
		expect(cookies.get("entro-auth.account_data")?.value).toBeTruthy();
	});
});

/**
 * A hook that reads the session is kept from deciding whose request it is:
 * the token's session, whatever the browser's cookies say.
 */
describe("a live bearer token beside the cookie of another session", () => {
	const OTHER = {
		email: "other@test.com",
		password: "password1234",
		name: "Other",
	};
	const readsSession = (seen: (string | undefined)[]) =>
		({
			id: "reads-session",
			hooks: {
				before: [
					{
						matcher: () => true,
						handler: createAuthMiddleware(async (ctx) => {
							if (!ctx.headers?.has("authorization")) return;
							seen.push((await getSessionFromCtx(ctx))?.user.email);
						}),
					},
				],
			},
		}) satisfies EntroAuthPlugin;

	async function mixed(
		order: "before" | "after",
		options: Options = {},
		rememberMe = true,
	) {
		const seen: (string | undefined)[] = [];
		const base = await getTestInstance(options);
		const reads = readsSession(seen);
		const instance = {
			auth: entroAuth({
				...base.auth.options,
				plugins:
					order === "before"
						? [reads, bearer(), ...(options.plugins ?? [])]
						: [bearer(), reads, ...(options.plugins ?? [])],
			}),
		};
		const sent = await send(instance, "/sign-in/email", {
			body: { ...PERSON, rememberMe },
		});
		const cookies = withCookies(
			await send(instance, "/sign-up/email", { body: OTHER }),
		);
		const headers = new Headers(cookies);
		const authorization = `Bearer ${sent.headers.get("set-auth-token")}`;
		headers.set("authorization", authorization);
		const nameOf = async (email: string) =>
			(
				await base.db.findOne<{ name: string }>({
					model: "user",
					where: [{ field: "email", value: email }],
				})
			)?.name;
		return { instance, base, headers, cookies, sent, seen, nameOf };
	}

	it.each(["before", "after"] as const)(
		"acts for the token's user, also when a hook read the session first (listed %s bearer)",
		async (order) => {
			const { instance, headers, seen, nameOf } = await mixed(order);

			const updated = await send(instance, "/update-user", {
				headers,
				body: { name: "changed" },
			});

			expect(updated.status).toBe(200);
			expect(await nameOf(PERSON.email)).toBe("changed");
			expect(await nameOf(OTHER.email)).toBe(OTHER.name);
			expect(updated.headers.getSetCookie()).toEqual([]);
			// A hook that runs behind the bearer plugin sees the same session.
			if (order === "after") expect(seen).toEqual([PERSON.email]);
		},
	);

	it("does so for a direct call as well, and leaves its headers alone", async () => {
		const { instance, headers, nameOf } = await mixed("after");
		const cookie = headers.get("cookie");
		await instance.auth.api.updateUser({ headers, body: { name: "changed" } });
		expect(await nameOf(PERSON.email)).toBe("changed");
		expect(await nameOf(OTHER.email)).toBe(OTHER.name);
		expect(headers.get("cookie")).toBe(cookie);
	});

	it("does not hand on the cookie's session when a hook refreshed it", async () => {
		const { instance, base, headers, cookies, sent } = await mixed("before");
		const { internalAdapter } = await instance.auth.$context;
		const other = await base.db.findOne<{ id: string }>({
			model: "user",
			where: [{ field: "email", value: OTHER.email }],
		});
		const [session] = await internalAdapter.listSessions(other?.id ?? "");
		// Due for a refresh: past the update age, not yet at its end.
		await internalAdapter.updateSession(session?.token ?? "", {
			expiresAt: new Date(Date.now() + 60_000),
		});

		const updated = await send(instance, "/update-user", {
			headers,
			body: { name: "changed" },
		});

		expect(updated.status).toBe(200);
		expect(updated.headers.getSetCookie()).toEqual([]);
		const handedOn = updated.headers.get("set-auth-token");
		expect([null, sent.headers.get("set-auth-token")]).toContain(handedOn);
		// The refresh did happen, and the cookie still stands for its session.
		const [after] = await internalAdapter.listSessions(other?.id ?? "");
		expect(after?.expiresAt.getTime()).toBeGreaterThan(Date.now() + 120_000);
		const read = await send(instance, "/get-session", { headers: cookies });
		expect((await read.json())?.user.email).toBe(OTHER.email);
	});

	it("names the token's user as the one who acted in account events", async () => {
		const receiver = "https://api.receiver.test/account-events";
		const events: { data: { metadata?: { actorId?: string } } }[] = [];
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (url !== receiver) return realFetch(input, init);
				events.push(JSON.parse(String(init?.body)));
				return new Response(null);
			},
		);
		const { instance, headers, sent } = await mixed("before", {
			plugins: [
				accountEvents({
					url: receiver,
					secret: `whsec_${btoa("account-events-signing-key")}`,
					events: ["user.signed_up"],
				}),
			],
		});
		events.length = 0;
		await send(instance, "/sign-up/email", {
			headers,
			body: { ...OTHER, email: "third@test.com" },
		});
		expect(events.map(({ data }) => data.metadata?.actorId)).toEqual([
			(await sent.json()).user.id,
		]);
	});

	it("lists a session signed in to on the device, after the token's was handed on", async () => {
		const secret = "a-secret-that-is-at-least-32-characters-long";
		const { instance, headers } = await mixed(
			"after",
			{
				secret,
				emailVerification: { autoSignInAfterVerification: true },
				plugins: [multiSession()],
			},
			// Due for a refresh, so the first read hands the token on.
			false,
		);
		const only = new Headers({
			authorization: headers.get("authorization") ?? "",
		});
		const token = await createEmailVerificationToken(secret, OTHER.email);

		const verified = await send(instance, `/verify-email?token=${token}`, {
			headers: only,
		});

		const cookies = withCookies(verified);
		expect(cookies.get("cookie")).toContain("session_token=");
		const listed = await send(instance, "/multi-session/list-device-sessions", {
			headers: cookies,
		});
		const sessions: { user: { email: string } }[] = await listed.json();
		expect(sessions.map(({ user }) => user.email)).toEqual([OTHER.email]);
	});

	it.each(["the same user", "another user"])(
		"leaves the browser's account cookie alone, of %s",
		async (whose) => {
			const secret = "a-secret-that-is-at-least-32-characters-long";
			const logged: string[] = [];
			const instance = await getTestInstance({
				secret,
				database: undefined,
				session: { cookieCache: { enabled: true, refreshCache: false } },
				account: { storeAccountCookie: true },
				logger: {
					log(level, message) {
						if (level === "warn") logged.push(message);
					},
				},
			});
			const sent = await send(instance, "/sign-in/email", { body: PERSON });
			const signedIn =
				whose === "the same user"
					? await send(instance, "/sign-in/email", { body: PERSON })
					: await send(instance, "/sign-up/email", { body: OTHER });
			const headers = withCookies(signedIn);
			const { user } = await signedIn.json();
			const account = await symmetricEncodeJWT(
				{ id: "a", providerId: "google", accountId: "g", userId: user.id },
				secret,
				"entro-auth-account",
			);
			headers.set(
				"cookie",
				`${headers.get("cookie")}; entro-auth.account_data=${account}`,
			);
			headers.set(
				"authorization",
				`Bearer ${sent.headers.get("set-auth-token")}`,
			);

			const read = await send(instance, "/get-session", { headers });
			expect((await read.json())?.user.email).toBe(PERSON.email);
			expect(read.headers.getSetCookie()).toEqual([]);
			expect(logged.filter((m) => m.includes("account cookie"))).toEqual([]);

			// Asked for its tokens, the other user's cookie is not used.
			const tokens = await send(instance, "/get-access-token", {
				headers,
				body: { useAccountCookie: true },
			});
			expect(tokens.headers.getSetCookie()).toEqual([]);
			if (whose === "another user") {
				expect((await tokens.json()).code).toBe("ACCOUNT_NOT_FOUND");
				const [message, ...more] = logged.filter((m) =>
					m.includes("account cookie"),
				);
				expect(message).toContain("ignored");
				expect(message).not.toContain("cleared");
				expect(more).toEqual([]);
			}
		},
	);

	it.each(["before", "after"] as const)(
		"names the token's session as the one that ended in account events (a hook read the session, listed %s bearer)",
		async (order) => {
			const receiver = "https://api.receiver.test/account-events";
			const ended: { user_id?: string }[] = [];
			const realFetch = globalThis.fetch;
			vi.stubGlobal(
				"fetch",
				async (input: RequestInfo | URL, init?: RequestInit) => {
					const url = input instanceof Request ? input.url : String(input);
					if (url !== receiver) return realFetch(input, init);
					ended.push(JSON.parse(String(init?.body)).data);
					return new Response(null);
				},
			);
			const { instance, headers, sent } = await mixed(order, {
				plugins: [
					accountEvents({
						url: receiver,
						secret: `whsec_${btoa("account-events-signing-key")}`,
						events: ["session.ended"],
					}),
				],
			});
			await send(instance, "/sign-out", { headers, body: {} });
			expect(ended.map(({ user_id }) => user_id)).toEqual([
				(await sent.json()).user.id,
			]);
		},
	);

	/** Refreshing a provider's tokens writes them to the account cookie. */
	describe("refreshing a provider's tokens", () => {
		const secret = "a-secret-that-is-at-least-32-characters-long";
		const options = {
			secret,
			account: { storeAccountCookie: true },
			socialProviders: {
				google: {
					clientId: "id",
					clientSecret: "secret",
					refreshAccessToken: async () => ({
						accessToken: "new-access-token",
						refreshToken: "new-refresh-token",
						accessTokenExpiresAt: new Date(Date.now() + 3_600_000),
					}),
				},
			},
		} satisfies Options;
		const expired = (id: string, userId: string) => ({
			id,
			userId,
			providerId: "google",
			accountId: `google-${id}`,
			accessToken: "old-access-token",
			refreshToken: "old-refresh-token",
			accessTokenExpiresAt: new Date(Date.now() - 1000),
			createdAt: new Date(),
			updatedAt: new Date(),
		});
		const withAccountCookie = async (
			headers: Headers,
			account: ReturnType<typeof expired>,
			lasts: number,
		) => {
			const value = await symmetricEncodeJWT(
				account,
				secret,
				"entro-auth-account",
				lasts,
			);
			headers.set(
				"cookie",
				`${headers.get("cookie")}; entro-auth.account_data=${value}`,
			);
		};

		it("does not put the account of the token's user in the browser", async () => {
			const { instance, base, headers, sent } = await mixed("after", options);
			const { user } = await sent.json();
			const account = await base.db.create({
				model: "account",
				data: expired("mine", user.id),
				forceAllowId: true,
			});
			await withAccountCookie(headers, expired("theirs", "other"), 600);

			const tokens = await send(instance, "/get-access-token", {
				headers,
				body: { accountId: account.id },
			});

			expect((await tokens.json()).accessToken).toBe("new-access-token");
			expect(tokens.headers.getSetCookie()).toEqual([]);
		});

		it.each(["/get-access-token", "/refresh-token"])(
			"keeps the end of a cookie that held the account (%s)",
			async (path) => {
				const { instance, headers, sent } = await mixed("after", options);
				const { user } = await sent.json();
				await withAccountCookie(headers, expired("shared", user.id), 120);

				const tokens = await send(instance, path, {
					headers,
					body: { useAccountCookie: true },
				});

				expect((await tokens.json()).accessToken).toBe("new-access-token");
				// The provider may have ended the earlier refresh token.
				const [cookie = "", ...more] = tokens.headers.getSetCookie();
				expect(cookie).toContain("account_data=");
				expect(more).toEqual([]);
				const maxAge = Number(/max-age=(\d+)/i.exec(cookie)?.[1]);
				expect(maxAge).toBeGreaterThan(110);
				expect(maxAge).toBeLessThanOrEqual(120);
			},
		);
	});
});

/**
 * Whether the token stands for a session is not known. Signing out the
 * cookie's session instead, or answering that it worked, would both be wrong,
 * so the request fails and can be sent again.
 */
describe("a bearer token whose session cannot be looked up", () => {
	const down = () => new Error("the database is down");
	const refuses = {
		id: "checks-sessions",
		validateSession: () => true,
	} satisfies EntroAuthPlugin;

	async function withBoth(plugins: EntroAuthPlugin[]) {
		const instance = await getTestInstance({ plugins });
		const sent = await send(instance, "/sign-in/email", { body: PERSON });
		const only = new Headers({
			authorization: `Bearer ${sent.headers.get("set-auth-token")}`,
		});
		const both = withCookies(
			await send(instance, "/sign-up/email", {
				body: { email: "other@test.com", password: "password1234", name: "O" },
			}),
		);
		both.set("authorization", only.get("authorization") ?? "");
		const { internalAdapter } = await instance.auth.$context;
		const sessions = async () =>
			(await instance.db.findMany({ model: "session" })).length;
		return { instance, only, both, internalAdapter, sessions };
	}

	it.each([
		{ name: "multi-session", plugins: () => [multiSession()] },
		{ name: "a plugin that checks sessions", plugins: () => [refuses] },
	])(
		"fails a sign-out beside another session's cookie ($name)",
		async ({ plugins }) => {
			const { instance, both, internalAdapter, sessions } =
				await withBoth(plugins());
			const stored = await sessions();
			vi.spyOn(internalAdapter, "findSession").mockRejectedValue(down());

			const out = await send(instance, "/sign-out", {
				headers: both,
				body: {},
			});

			expect(out.status).toBe(500);
			expect(out.headers.getSetCookie()).toEqual([]);
			expect(await sessions()).toBe(stored);
			vi.restoreAllMocks();
			const again = await send(instance, "/sign-out", {
				headers: both,
				body: {},
			});
			expect(again.status).toBe(200);
			expect(await sessions()).toBe(stored - 1);
		},
	);

	it.each([
		{ name: "the look-up", method: "findSession", plugins: [] },
		{ name: "the look-up, checked", method: "findSession", plugins: [refuses] },
		{ name: "the deletion", method: "deleteSession", plugins: [] },
	] as const)(
		"does not call a sign-out done when it was not ($name fails)",
		async ({ method, plugins }) => {
			const { instance, only, internalAdapter, sessions } = await withBoth([
				...plugins,
				multiSession(),
			]);
			const stored = await sessions();
			vi.spyOn(internalAdapter, method).mockRejectedValue(down());

			const out = await send(instance, "/sign-out", {
				headers: only,
				body: {},
			});

			expect(out.status).toBe(500);
			expect(await sessions()).toBe(stored);
		},
	);

	it("fails when a plugin's check of the session does", async () => {
		const validateSession = vi.fn(() => true);
		const { instance, only, sessions } = await withBoth([
			{ id: "checks-sessions", validateSession },
		]);
		const stored = await sessions();
		validateSession.mockImplementation(() => {
			throw down();
		});
		const out = await send(instance, "/sign-out", { headers: only, body: {} });
		expect(out.status).toBe(500);
		expect(await sessions()).toBe(stored);
	});

	it("does not decide again after a failed look-up", async () => {
		const { instance, both, internalAdapter } = await withBoth([]);
		vi.spyOn(internalAdapter, "findSession")
			.mockRejectedValueOnce(down())
			.mockResolvedValueOnce(null);

		const read = await send(instance, "/get-session", { headers: both });

		expect(read.headers.getSetCookie()).toEqual([]);
		expect(read.status).toBe(500);
	});
});

/** The cookie reader wants one signature, in padded base64. */
describe("a bearer token in a form the session cookie is not read in", () => {
	const malformed: { name: string; of: (token: string) => string }[] = [
		{ name: "a third part", of: (token) => `${token}.junk` },
		{ name: "no padding", of: (token) => token.replace(/=$/, "") },
		{
			name: "base64url",
			of: (token) =>
				token.replace(/[^.]+$/, (signature) =>
					signature.replace(/\+/g, "-").replace(/\//g, "_"),
				),
		},
	];

	async function beside(of: (token: string) => string) {
		const instance = await getTestInstance({});
		let token = "";
		// Only a signature with one of the two differs in base64url.
		while (!/[+/]/.test(token)) {
			const sent = await send(instance, "/sign-in/email", { body: PERSON });
			token = decodeURIComponent(sent.headers.get("set-auth-token") ?? "");
		}
		expect(of(token)).not.toBe(token);
		const other = await send(instance, "/sign-up/email", {
			body: { email: "other@test.com", password: "password1234", name: "O" },
		});
		const headers = withCookies(other);
		headers.set("authorization", `Bearer ${of(token)}`);
		return { instance, headers };
	}

	it.each(malformed)("reads the cookie's session ($name)", async ({ of }) => {
		const { instance, headers } = await beside(of);
		const read = await send(instance, "/get-session", { headers });
		expect((await read.json())?.user.email).toBe("other@test.com");
	});

	it.each(malformed)(
		"signs the cookie's session out ($name)",
		async ({ of }) => {
			const { instance, headers } = await beside(of);
			const out = await send(instance, "/sign-out", { headers, body: {} });
			expect(out.status).toBe(200);
			expect(out.headers.get("set-cookie")).toContain(
				"session_token=; Max-Age=0",
			);
			headers.delete("authorization");
			const read = await send(instance, "/get-session", { headers });
			expect(await read.json()).toBeNull();
		},
	);
});

/** The marker is of the sign-in under way, or of the browser's own session. */
describe("remember me, signing in beside a bearer token and another session", () => {
	const NEXT = { email: "next@test.com", password: "password1234", name: "N" };
	const MARKER = "entro-auth.dont_remember";

	async function signInBeside(
		{ browser, next }: { browser: boolean; next: boolean },
		secondStep = true,
	) {
		let otp = "";
		const instance = await getTestInstance({
			plugins: [
				twoFactor({
					otpOptions: {
						sendOTP: async (data) => {
							otp = data.otp;
						},
					},
				}),
			],
		});
		await send(instance, "/sign-up/email", { body: NEXT });
		await instance.db.update({
			model: "user",
			where: [{ field: "email", value: NEXT.email }],
			update: { twoFactorEnabled: secondStep },
		});
		const other = { email: "other@test.com", password: "password1234" };
		await send(instance, "/sign-up/email", { body: { ...other, name: "O" } });
		const sent = await send(instance, "/sign-in/email", { body: PERSON });
		const headers = withCookies(
			await send(instance, "/sign-in/email", {
				body: { ...other, rememberMe: browser },
			}),
		);
		headers.set(
			"authorization",
			`Bearer ${sent.headers.get("set-auth-token")}`,
		);
		const signedIn = await send(instance, "/sign-in/email", {
			headers,
			body: { ...NEXT, rememberMe: next },
		});
		expect(signedIn.status).toBe(200);
		const set = parseSetCookieHeader(signedIn.headers.get("set-cookie") ?? "");
		const verify = async () => {
			const pending = withCookies(signedIn, headers);
			pending.delete("authorization");
			await send(instance, "/two-factor/send-otp", {
				headers: pending,
				body: {},
			});
			const verified = await send(instance, "/two-factor/verify-otp", {
				headers: pending,
				body: { code: otp },
			});
			expect(verified.status).toBe(200);
			const cookies = parseSetCookieHeader(
				verified.headers.get("set-cookie") ?? "",
			);
			return {
				user: (await verified.json()).user,
				cookie: cookies.get("entro-auth.session_token"),
			};
		};
		return { set, verify };
	}

	it.each([
		{ browser: true, next: false },
		{ browser: false, next: true },
	])(
		"is as the sign-in asked after its second step (browser $browser, sign-in $next)",
		async (remembered) => {
			const { set, verify } = await signInBeside(remembered);
			// The browser's session made way for the sign-in. With its cookie, the
			// second step would be that session's and not the sign-in's.
			expect(set.get("entro-auth.session_token")).toMatchObject({
				value: "",
				"max-age": 0,
			});
			expect(!!set.get(MARKER)?.value).toBe(!remembered.next);
			const { user, cookie } = await verify();
			expect(user.email).toBe(NEXT.email);
			expect(cookie?.value).toBeTruthy();
			expect(!!cookie?.["max-age"]).toBe(remembered.next);
		},
	);

	it("does not outlast the browser's session", async () => {
		const { set } = await signInBeside({ browser: false, next: true }, false);
		expect(set.get("entro-auth.session_token")?.["max-age"]).toBeTruthy();
		expect(set.get(MARKER)).toMatchObject({ value: "", "max-age": 0 });
	});
});

/**
 * The bearer hook found the token's session live. That it is gone a moment
 * later (another sign-out, a revocation) does not make the request the
 * cookie's.
 */
describe("a bearer token whose session ends while the request runs", () => {
	it.each(["/sign-out", "/get-session", "/update-user"])(
		"leaves the browser's session alone (%s)",
		async (path) => {
			const instance = await getTestInstance({ plugins: [multiSession()] });
			const sent = await send(instance, "/sign-in/email", { body: PERSON });
			const other = await send(instance, "/sign-up/email", {
				body: { email: "other@test.com", password: "password1234", name: "O" },
			});
			const browser = withCookies(other);
			expect(browser.get("cookie")).toContain("_multi-");
			const both = new Headers(browser);
			both.set("authorization", `Bearer ${sent.headers.get("set-auth-token")}`);
			const { internalAdapter } = await instance.auth.$context;
			const find = internalAdapter.findSession;
			vi.spyOn(internalAdapter, "findSession")
				.mockImplementationOnce(find)
				.mockResolvedValue(null);

			const response = await send(instance, path, {
				headers: both,
				body: path === "/get-session" ? undefined : { name: "changed" },
			});

			expect(response.status).toBe(path === "/update-user" ? 401 : 200);
			expect(response.headers.getSetCookie()).toEqual([]);
			vi.restoreAllMocks();
			const read = await send(instance, "/get-session", { headers: browser });
			expect((await read.json())?.user.email).toBe("other@test.com");
		},
	);
});

describe("a cookie cache in parts, signing in beside a bearer token", () => {
	it.each([
		{ name: "held to a second step", secondStep: true },
		{ name: "at once", secondStep: false },
	])(
		"does not outlast the session it is of ($name)",
		async ({ secondStep }) => {
			const instance = await getTestInstance({
				session: { cookieCache: { enabled: true } },
				user: {
					additionalFields: { bio: { type: "string", required: false } },
				},
				plugins: [twoFactor()],
			});
			const next = { email: "next@test.com", password: "password1234" };
			await send(instance, "/sign-up/email", { body: { ...next, name: "N" } });
			await instance.db.update({
				model: "user",
				where: [{ field: "email", value: next.email }],
				update: { twoFactorEnabled: secondStep },
			});
			const sent = await send(instance, "/sign-in/email", { body: PERSON });
			const headers = withCookies(
				await send(instance, "/sign-up/email", {
					body: {
						email: "other@test.com",
						password: "password1234",
						name: "O",
						bio: "long ".repeat(1500),
					},
				}),
			);
			const parts = [
				...(headers.get("cookie") ?? "").matchAll(/[^; ]*session_data\.\d+/g),
			].map(([name]) => name);
			expect(parts.length).toBeGreaterThan(1);
			headers.set(
				"authorization",
				`Bearer ${sent.headers.get("set-auth-token")}`,
			);

			const signedIn = await send(instance, "/sign-in/email", {
				headers,
				body: next,
			});

			expect(signedIn.status).toBe(200);
			const set = parseSetCookieHeader(
				signedIn.headers.get("set-cookie") ?? "",
			);
			for (const part of parts) {
				expect(set.get(part), part).toMatchObject({ value: "", "max-age": 0 });
			}
		},
	);
});

describe("a session that takes the place of the bearer token's", () => {
	it("comes in the header alone when the others are revoked with a new password", async () => {
		const { instance, headers, token } = await setup({
			session: { cookieCache: { enabled: true } },
		});

		const changed = await send(instance, "/change-password", {
			headers,
			body: {
				currentPassword: PERSON.password,
				newPassword: "another-password",
				revokeOtherSessions: true,
			},
		});

		expect(changed.status).toBe(200);
		expect(changed.headers.getSetCookie()).toEqual([]);
		const next = changed.headers.get("set-auth-token") ?? "";
		expect(next).toBeTruthy();
		expect(next).not.toBe(token);
		const read = await send(instance, "/get-session", {
			headers: new Headers({ authorization: `Bearer ${next}` }),
		});
		expect((await read.json())?.user.email).toBe(PERSON.email);
	});

	it("is not another one of the device, once the token's is revoked there", async () => {
		const { instance, headers, signedIn, token } = await setup();
		const other = await send(instance, "/sign-up/email", {
			body: { email: "other@test.com", password: "password1234", name: "O" },
			headers: withCookies(signedIn),
		});
		const both = withCookies(other, withCookies(signedIn));
		both.set("authorization", headers.get("authorization") ?? "");

		const revoked = await send(instance, "/multi-session/revoke", {
			headers: both,
			body: { sessionToken: token.split(".")[0] },
		});

		expect(revoked.status).toBe(200);
		const names = parseSetCookieHeader(
			revoked.headers.get("set-cookie") ?? "",
		).keys();
		expect([...names]).toEqual([expect.stringContaining("_multi-")]);
		expect(revoked.headers.get("set-auth-token")).toBeNull();
	});
});

it("goes back from an impersonation to the administrator's own session", async () => {
	const instance = await getTestInstance({ plugins: [admin()] });
	await instance.db.update({
		model: "user",
		where: [{ field: "email", value: PERSON.email }],
		update: { role: "admin" },
	});
	const target = await instance.auth.api.signUpEmail({
		body: { email: "target@test.com", password: "password1234", name: "T" },
	});
	const other = { email: "other@test.com", password: "password1234" };
	await send(instance, "/sign-up/email", { body: { ...other, name: "O" } });
	const sent = await send(instance, "/sign-in/email", { body: PERSON });
	// The browser's session is not to be remembered. The administrator's is.
	const headers = withCookies(
		await send(instance, "/sign-in/email", {
			body: { ...other, rememberMe: false },
		}),
	);
	headers.set("authorization", `Bearer ${sent.headers.get("set-auth-token")}`);

	const started = await send(instance, "/admin/impersonate-user", {
		headers,
		body: { userId: target.user.id },
	});
	const stopped = await send(instance, "/admin/stop-impersonating", {
		headers: withCookies(started),
		body: {},
	});

	expect((await stopped.json()).user.email).toBe(PERSON.email);
	const cookie = parseSetCookieHeader(
		stopped.headers.get("set-cookie") ?? "",
	).get("entro-auth.session_token");
	expect(cookie?.["max-age"]).toBeGreaterThan(0);
});

it("hides the browser's session from later hooks, and no other cookie", async () => {
	const seen: string[] = [];
	const instance = await getTestInstance({
		plugins: [
			{
				id: "reads-cookies",
				hooks: {
					before: [
						{
							matcher: (ctx) => !!ctx.headers?.has("authorization"),
							handler: createAuthMiddleware(async (ctx) => {
								const cookies = parseCookies(ctx.headers?.get("cookie") ?? "");
								seen.push(...cookies.keys());
							}),
						},
					],
				},
			} satisfies EntroAuthPlugin,
		],
	});
	const sent = await send(instance, "/sign-in/email", { body: PERSON });
	const headers = withCookies(
		await send(instance, "/sign-up/email", {
			body: { email: "other@test.com", password: "password1234", name: "O" },
		}),
	);
	const kept = [
		// The OAuth provider names the state of a logout like this.
		"entro-auth.session_token.oauth_logout_confirmation",
		"entro-auth.dont_remember",
		"app_theme",
	];
	headers.set(
		"cookie",
		[
			headers.get("cookie"),
			"entro-auth.session_data.0=a",
			"entro-auth.session_data.1=b",
			...kept.map((name) => `${name}=1`),
		].join("; "),
	);
	headers.set("authorization", `Bearer ${sent.headers.get("set-auth-token")}`);

	await send(instance, "/get-session", { headers });

	// The session cookie is the bearer token's by now.
	expect(seen.sort()).toEqual(["entro-auth.session_token", ...kept].sort());
});

it.each([true, false])(
	"clears the account cookie of a session that a sign-in replaces (database: %s)",
	async (database) => {
		const secret = "a-secret-that-is-at-least-32-characters-long";
		const logged: string[] = [];
		const instance = await getTestInstance({
			secret,
			...(database ? {} : { database: undefined }),
			session: { cookieCache: { enabled: true, refreshCache: false } },
			account: { storeAccountCookie: true },
			logger: {
				log(level, message) {
					if (level === "warn") logged.push(message);
				},
			},
		});
		const next = { email: "next@test.com", password: "password1234" };
		await send(instance, "/sign-up/email", { body: { ...next, name: "N" } });
		const other = await send(instance, "/sign-up/email", {
			body: { email: "other@test.com", password: "password1234", name: "O" },
		});
		const sent = await send(instance, "/sign-in/email", { body: PERSON });
		const { user } = await other.clone().json();
		const account = await symmetricEncodeJWT(
			{ id: "a", providerId: "google", accountId: "g", userId: user.id },
			secret,
			"entro-auth-account",
		);
		const headers = withCookies(other);
		headers.set(
			"cookie",
			`${headers.get("cookie")}; entro-auth.account_data=${account}`,
		);
		headers.set(
			"authorization",
			`Bearer ${sent.headers.get("set-auth-token")}`,
		);
		// As the person of the token too: it is the browser that signs in.
		for (const body of [next, PERSON]) {
			logged.length = 0;
			const signedIn = await send(instance, "/sign-in/email", {
				headers,
				body,
			});

			const set = parseSetCookieHeader(
				signedIn.headers.get("set-cookie") ?? "",
			);
			expect(set.get("entro-auth.account_data")).toMatchObject({
				value: "",
				"max-age": 0,
			});
			const about = logged.filter((line) => line.includes("account cookie"));
			expect(about).toEqual(
				database ? [] : [expect.stringContaining("refused and cleared")],
			);
		}
	},
);

describe("an impersonation that a bearer token stops", () => {
	async function impersonating() {
		const instance = await getTestInstance({ plugins: [admin()] });
		await instance.db.update({
			model: "user",
			where: [{ field: "email", value: PERSON.email }],
			update: { role: "admin" },
		});
		const signedIn = await send(instance, "/sign-in/email", { body: PERSON });
		const start = async (email: string) => {
			const target = await instance.auth.api.signUpEmail({
				body: { email, password: "password1234", name: "T" },
			});
			const started = await send(instance, "/admin/impersonate-user", {
				headers: withCookies(signedIn),
				body: { userId: target.user.id },
			});
			const token = started.headers.get("set-auth-token");
			return { cookies: withCookies(started), token };
		};
		return { instance, start };
	}
	const administrator = async (
		instance: Parameters<typeof send>[0],
		response: Response,
	) => {
		const read = await send(instance, "/get-session", {
			headers: new Headers({
				authorization: `Bearer ${response.headers.get("set-auth-token")}`,
			}),
		});
		return (await read.json())?.user.email;
	};

	it("leaves another one, by the same administrator, in the browser", async () => {
		const { instance, start } = await impersonating();
		const stopped = await start("first@test.com");
		const browser = await start("second@test.com");
		const headers = new Headers(browser.cookies);
		headers.set("authorization", `Bearer ${stopped.token}`);

		const response = await send(instance, "/admin/stop-impersonating", {
			headers,
			body: {},
		});

		expect((await response.clone().json()).user.email).toBe(PERSON.email);
		expect(response.headers.getSetCookie()).toEqual([]);
		expect(await administrator(instance, response)).toBe(PERSON.email);
		// The browser goes on with its own, and can stop it.
		const read = await send(instance, "/get-session", {
			headers: browser.cookies,
		});
		expect((await read.json())?.user.email).toBe("second@test.com");
		const own = await send(instance, "/admin/stop-impersonating", {
			headers: browser.cookies,
			body: {},
		});
		expect(own.status).toBe(200);
	});

	it("gives the administrator's session back in the header", async () => {
		const { instance, start } = await impersonating();
		const { cookies, token } = await start("first@test.com");
		const name = "entro-auth.admin_session";
		const value = parseCookies(cookies.get("cookie") ?? "").get(name);

		const response = await send(instance, "/admin/stop-impersonating", {
			headers: new Headers({
				authorization: `Bearer ${token}`,
				cookie: `${name}=${encodeURIComponent(value ?? "")}`,
			}),
			body: {},
		});

		expect(await administrator(instance, response)).toBe(PERSON.email);
		// The way back is used, and nothing else in the browser needs it.
		const set = parseSetCookieHeader(response.headers.get("set-cookie") ?? "");
		expect([...set]).toEqual([
			[name, expect.objectContaining({ value: "", "max-age": 0 })],
		]);
	});
});

/**
 * The token names a session and is signed. It holds neither the session nor
 * when it ends, so without a store only the instance that made it knows both.
 */
it("is good on one instance only without a database", async () => {
	const secret = "a-secret-that-is-at-least-32-characters-long";
	const start = () =>
		getTestInstance({
			secret,
			database: undefined,
			session: { cookieCache: { enabled: true } },
		});
	const [first, second] = [await start(), await start()];
	const signedIn = await send(first, "/sign-in/email", { body: PERSON });
	const headers = new Headers({
		authorization: `Bearer ${signedIn.headers.get("set-auth-token")}`,
	});
	const read = async (instance: typeof first, sent: Headers) =>
		(await (await send(instance, "/get-session", { headers: sent })).json())
			?.user.email;

	expect(await read(first, headers)).toBe(PERSON.email);
	expect(await read(second, headers)).toBeUndefined();
	// The cookies hold the session, and are good on both.
	expect(await read(second, withCookies(signedIn))).toBe(PERSON.email);
	// Not found there, the token does not count beside a session cookie.
	const both = withCookies(
		await send(second, "/sign-up/email", {
			body: { email: "other@test.com", password: "password1234", name: "O" },
		}),
		headers,
	);
	expect(await read(second, both)).toBe("other@test.com");
});
