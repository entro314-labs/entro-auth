import { afterEach, describe, expect, it, vi } from "vitest";
import { makeSignature } from "../crypto";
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
