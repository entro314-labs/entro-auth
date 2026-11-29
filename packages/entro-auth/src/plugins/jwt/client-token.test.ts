import { createAuthMiddleware } from "@entro314labs/entro-auth-core/api";
import { APIError } from "@entro314labs/entro-auth-core/error";
import { decodeJwt } from "jose";
import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { jwt } from ".";
import { jwtClient } from "./client";

/**
 * `getJwt` on the client: the token an application sends its own API, kept
 * until shortly before it runs out.
 */
describe("jwt client token", async () => {
	const tokenRequests = vi.fn();
	const { client, testUser, sessionSetter } = await getTestInstance(
		{
			plugins: [jwt({ jwt: { expirationTime: "5m" } })],
		},
		{
			clientOptions: {
				plugins: [jwtClient()],
				fetchOptions: {
					onRequest(context) {
						if (new URL(context.url).pathname.endsWith("/token")) {
							tokenRequests();
						}
					},
				},
			},
		},
	);

	// The test client keeps no cookies, so the session travels in these.
	const headers = new Headers();
	const signIn = async () => {
		const { error } = await client.signIn.email(
			{ email: testUser.email, password: testUser.password },
			{ onSuccess: sessionSetter(headers) },
		);
		expect(error).toBeNull();
	};

	it("has no token for someone who is not signed in", async () => {
		expect(await client.getJwt()).toBeNull();
	});

	it("asks once for calls made together and keeps the token while it is good", async () => {
		await signIn();
		tokenRequests.mockClear();

		const together = await Promise.all([
			client.getJwt({ headers }),
			client.getJwt({ headers }),
			client.getJwt({ headers }),
		]);
		const later = await client.getJwt({ headers });

		expect(decodeJwt(later ?? "").email).toBe(testUser.email);
		expect(new Set([...together, later]).size).toBe(1);
		expect(tokenRequests).toHaveBeenCalledOnce();
	});

	it("asks again for a token about to run out", async () => {
		const first = await client.getJwt({ headers });
		tokenRequests.mockClear();
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		try {
			// Inside the last 30 seconds of a 5-minute token.
			vi.setSystemTime(Date.now() + (5 * 60 - 20) * 1000);
			const next = await client.getJwt({ headers });
			expect(next).not.toBe(first);
			expect(decodeJwt(next ?? "").exp).toBeGreaterThan(
				decodeJwt(first ?? "").exp ?? 0,
			);
		} finally {
			vi.useRealTimers();
		}
		expect(tokenRequests).toHaveBeenCalledOnce();
	});

	it("drops the kept token when the client signs out", async () => {
		expect(await client.getJwt({ headers })).toBeTypeOf("string");
		tokenRequests.mockClear();

		const signedOut = new Headers();
		await client.signOut({
			fetchOptions: { headers, onSuccess: sessionSetter(signedOut) },
		});

		expect(await client.getJwt({ headers: signedOut })).toBeNull();
		expect(tokenRequests).toHaveBeenCalledOnce();
	});

	it("asks again once the token is forgotten", async () => {
		await signIn();
		const first = await client.getJwt({ headers });
		expect(first).toBeTypeOf("string");
		tokenRequests.mockClear();

		client.forgetJwt();
		expect(await client.getJwt({ headers })).toBeTypeOf("string");

		expect(tokenRequests).toHaveBeenCalledOnce();
	});
});

/**
 * Someone signs in as another person in a second tab. This tab made no
 * request, so nothing dropped its token; all it gets is a new session.
 */
describe("jwt client token: a session that changed elsewhere", async () => {
	const tokenRequests = vi.fn();
	const { client, testUser, sessionSetter } = await getTestInstance(
		{ plugins: [jwt({ jwt: { expirationTime: "5m" } })] },
		{
			clientOptions: {
				plugins: [jwtClient()],
				fetchOptions: {
					onRequest(context) {
						if (new URL(context.url).pathname.endsWith("/token")) {
							tokenRequests();
						}
					},
				},
			},
		},
	);
	const headers = new Headers();
	const arrives = (
		data: { user: { id: string }; session: { id: string } } | null,
	) =>
		client.$store.atoms.session!.set({
			data,
			error: null,
			isPending: false,
			isRefetching: false,
			refetch: async () => {},
		});

	it("keeps the token while the session names the same person, and drops it when it names another", async () => {
		await client.signIn.email(
			{ email: testUser.email, password: testUser.password },
			{ onSuccess: sessionSetter(headers) },
		);
		const first = await client.getJwt({ headers });
		expect(first).toBeTypeOf("string");
		tokenRequests.mockClear();

		// The session this tab loads first, and the same one read again.
		arrives({ user: { id: "u1" }, session: { id: "s1" } });
		arrives({ user: { id: "u1" }, session: { id: "s1" } });
		expect(await client.getJwt({ headers })).toBe(first);
		expect(tokenRequests).not.toHaveBeenCalled();

		arrives({ user: { id: "u2" }, session: { id: "s2" } });
		await client.getJwt({ headers });
		expect(tokenRequests).toHaveBeenCalledOnce();

		// Signed out in the other tab.
		arrives(null);
		await client.getJwt({ headers });
		expect(tokenRequests).toHaveBeenCalledTimes(2);
	});
});

describe("jwt client token: a failing server", async () => {
	const { client } = await getTestInstance(
		{
			plugins: [jwt()],
			hooks: {
				before: createAuthMiddleware(async (ctx) => {
					if (ctx.path === "/token") {
						throw new APIError("SERVICE_UNAVAILABLE", {
							message: "down for a moment",
						});
					}
				}),
			},
		},
		{ clientOptions: { plugins: [jwtClient()] } },
	);

	it("is not mistaken for being signed out", async () => {
		await expect(client.getJwt()).rejects.toThrow("down for a moment");
	});
});
