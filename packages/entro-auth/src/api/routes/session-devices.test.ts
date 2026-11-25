import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import type { Session } from "../../types";

/**
 * An account screen shows where the account is signed in and lets its owner
 * sign one of those places out. `/list-sessions` hands out every session's
 * token, which is why it wants a fresh session, and `/revoke-session` wanted
 * one of those tokens. `/list-devices` names each session by its id, with no
 * token in it, for any live session; `/revoke-session` takes that id.
 */
async function signedInTwice() {
	const { auth, db, signInWithTestUser } = await getTestInstance({
		session: { freshAge: 600 },
	});
	const here = (await signInWithTestUser()).headers.get("cookie") ?? "";
	const elsewhere = (await signInWithTestUser()).headers.get("cookie") ?? "";
	/** Makes every session look an hour old, past the ten minutes it stays fresh. */
	const age = async () => {
		for (const session of await db.findMany<Session>({ model: "session" })) {
			await db.update({
				model: "session",
				where: [{ field: "id", value: session.id }],
				update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
			});
		}
	};
	const get = (path: string, cookie: string) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				headers: { cookie },
			}),
		);
	const post = (path: string, body: unknown, cookie: string) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie,
				},
				body: JSON.stringify(body),
			}),
		);
	const devices = async (cookie: string) => {
		const listed = await get("/list-devices", cookie);
		expect(listed.status).toBe(200);
		return (await listed.json()) as {
			id: string;
			current: boolean;
			token?: string;
		}[];
	};
	const signedIn = async (cookie: string) =>
		(await (await get("/get-session", cookie)).json()) !== null;
	return { auth, age, get, post, devices, signedIn, here, elsewhere };
}

describe("list-devices", () => {
	it("lists the account's sessions for a session that is no longer fresh, without their tokens", async () => {
		const account = await signedInTwice();
		await account.age();
		// The list with tokens is still held to a fresh session.
		expect((await account.get("/list-sessions", account.here)).status).toBe(
			403,
		);

		const listed = await account.devices(account.here);
		// The two sign-ins, and the session the test user was made with.
		expect(listed).toHaveLength(3);
		expect(listed.filter((device) => device.current)).toHaveLength(1);
		for (const device of listed) {
			expect(device.id).toEqual(expect.any(String));
			expect(device).not.toHaveProperty("token");
		}
		expect(JSON.stringify(listed)).not.toContain(
			decodeURIComponent(account.elsewhere.split("=")[1] ?? "").split(".")[0],
		);
	});

	it.each(["compact", "jwt", "jwe"] as const)(
		"lists the one session it can see when there is no session store (%s cookie)",
		async (strategy) => {
			const { auth, testUser } = await getTestInstance({
				database: undefined,
				session: {
					cookieCache: { enabled: true, strategy, maxAge: 300 },
				},
			});
			const signedIn = await auth.api.signInEmail({
				body: { email: testUser.email, password: testUser.password },
				returnHeaders: true,
			});
			const cookie = signedIn.headers
				.getSetCookie()
				.map((entry) => entry.split(";")[0])
				.join("; ");
			const listed = await auth.handler(
				new Request("http://localhost:3000/api/auth/list-devices", {
					headers: { cookie },
				}),
			);
			expect(listed.status).toBe(200);
			const devices = (await listed.json()) as {
				id: string;
				current: boolean;
			}[];
			expect(devices).toHaveLength(1);
			expect(devices[0]?.current).toBe(true);
		},
	);

	it("is refused without a session", async () => {
		const account = await signedInTwice();
		expect((await account.get("/list-devices", "")).status).toBe(401);
	});
});

describe("revoke-session by id", () => {
	it("signs the named session out and leaves the one that asked", async () => {
		const account = await signedInTwice();
		await account.age();
		const other = (await account.devices(account.elsewhere)).find(
			(device) => device.current,
		);
		const before = (await account.devices(account.here)).length;
		const revoked = await account.post(
			"/revoke-session",
			{ id: other?.id },
			account.here,
		);
		expect(revoked.status).toBe(200);
		expect(await revoked.json()).toEqual({ status: true });
		expect(await account.signedIn(account.elsewhere)).toBe(false);
		expect(await account.signedIn(account.here)).toBe(true);
		expect(await account.devices(account.here)).toHaveLength(before - 1);
	});

	it("clears the cookie when the id is the session that asked", async () => {
		const account = await signedInTwice();
		const mine = (await account.devices(account.here)).find(
			(device) => device.current,
		);
		const revoked = await account.post(
			"/revoke-session",
			{ id: mine?.id },
			account.here,
		);
		expect(revoked.status).toBe(200);
		expect(
			revoked.headers
				.getSetCookie()
				.some((entry) => entry.startsWith("entro-auth.session_token=;")),
		).toBe(true);
		expect(await account.signedIn(account.here)).toBe(false);
	});

	it("does nothing to another account's session", async () => {
		const account = await signedInTwice();
		const stranger = await account.auth.api.signUpEmail({
			body: {
				email: "stranger@example.com",
				password: "a-long-password",
				name: "Stranger",
			},
			asResponse: true,
		});
		const strangerCookie = (stranger.headers.getSetCookie()[0] ?? "").split(
			";",
		)[0] as string;
		const theirs = (await account.devices(strangerCookie))[0];
		expect(theirs?.current).toBe(true);

		const answered = await account.post(
			"/revoke-session",
			{ id: theirs?.id },
			account.here,
		);
		expect(answered.status).toBe(200);
		expect(await account.signedIn(strangerCookie)).toBe(true);
	});

	it("still takes a token", async () => {
		const account = await signedInTwice();
		const token = decodeURIComponent(
			account.elsewhere.split("=")[1] ?? "",
		).split(".")[0];
		const revoked = await account.post(
			"/revoke-session",
			{ token },
			account.here,
		);
		expect(revoked.status).toBe(200);
		expect(await account.signedIn(account.elsewhere)).toBe(false);
	});

	it("is typed on the client for either name, and for the list", async () => {
		const { client, signInWithTestUser } = await getTestInstance();
		const { headers } = await signInWithTestUser();
		const listed = await client.listDevices({ fetchOptions: { headers } });
		const mine = listed.data?.find((device) => device.current);
		expect(mine?.id).toEqual(expect.any(String));
		const byId = await client.revokeSession({
			id: mine?.id ?? "",
			fetchOptions: { headers },
		});
		expect(byId.data?.status).toBe(true);
		const byToken = await client.revokeSession({
			token: "no-such-token",
			fetchOptions: { headers },
		});
		// The session that asked was just revoked.
		expect(byToken.error?.status).toBe(401);
	});

	it("refuses a request that names no session", async () => {
		const account = await signedInTwice();
		const refused = await account.post("/revoke-session", {}, account.here);
		expect(refused.status).toBe(400);
	});
});
