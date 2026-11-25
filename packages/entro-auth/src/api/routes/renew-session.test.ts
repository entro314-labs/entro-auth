import { BASE_ERROR_CODES } from "@entro314labs/entro-auth-core/error";
import { describe, expect, it } from "vitest";
import { anonymous } from "../../plugins/anonymous";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions, Session } from "../../types";

/**
 * Some changes want a session that signed in recently. An account that has a
 * password can prove it is still the same person by giving it again:
 * `/renew-session` then renews the session it was asked from (a new token,
 * and fresh), in place of a second sign-in that leaves the first behind.
 */
const cookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((entry) => entry.split(";")[0] ?? "")
		.filter(
			(entry) =>
				entry.startsWith("entro-auth.session_token=") && !entry.endsWith("="),
		)
		.join("; ");

async function signedIn(options: Partial<EntroAuthOptions> = {}) {
	const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
		session: { freshAge: 600 },
		...options,
	});
	const cookie = (await signInWithTestUser()).headers.get("cookie") ?? "";
	const sessions = () => db.findMany<Session>({ model: "session" });
	/** Makes every session look an hour old, past the ten minutes it stays fresh. */
	const age = async () => {
		for (const session of await sessions()) {
			await db.update({
				model: "session",
				where: [{ field: "id", value: session.id }],
				update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
			});
		}
	};
	const post = (path: string, body: unknown, withCookie: string) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie: withCookie,
				},
				body: JSON.stringify(body),
			}),
		);
	/** 200 for a fresh session, 403 for one that is not, 401 for none. */
	const freshness = async (withCookie: string) =>
		(
			await auth.handler(
				new Request("http://localhost:3000/api/auth/list-sessions", {
					headers: { cookie: withCookie },
				}),
			)
		).status;
	const codeOf = async (response: Response) =>
		((await response.json()) as { code?: string }).code;
	return { cookie, age, post, freshness, sessions, codeOf, testUser };
}

describe("renew-session", () => {
	it("renews the session for the account's password: a new token, fresh, the same session", async () => {
		const account = await signedIn();
		await account.age();
		const before = (await account.sessions()).map(({ id }) => id).sort();
		expect(await account.freshness(account.cookie)).toBe(403);

		const renewed = await account.post(
			"/renew-session",
			{ password: account.testUser.password },
			account.cookie,
		);
		expect(renewed.status).toBe(200);
		const cookie = cookieOf(renewed);
		expect(cookie).not.toBe("");
		expect(cookie).not.toBe(account.cookie);
		expect(await account.freshness(cookie)).toBe(200);
		expect(await account.freshness(account.cookie)).toBe(401);
		expect((await account.sessions()).map(({ id }) => id).sort()).toEqual(
			before,
		);
	});

	it("refuses a wrong password and leaves the session as it was", async () => {
		const account = await signedIn();
		await account.age();
		const refused = await account.post(
			"/renew-session",
			{ password: "not-the-password" },
			account.cookie,
		);
		expect(refused.status).toBe(400);
		expect(await account.codeOf(refused)).toBe(
			BASE_ERROR_CODES.INVALID_PASSWORD.code,
		);
		expect(cookieOf(refused)).toBe("");
		expect(await account.freshness(account.cookie)).toBe(403);
	});

	it("is refused without a session", async () => {
		const account = await signedIn();
		const refused = await account.post(
			"/renew-session",
			{ password: account.testUser.password },
			"",
		);
		expect(refused.status).toBe(401);
	});

	it("tells an account with no password that it has none", async () => {
		const account = await signedIn({ plugins: [anonymous()] });
		const guest = await account.post("/sign-in/anonymous", {}, "");
		const refused = await account.post(
			"/renew-session",
			{ password: "anything-at-all" },
			cookieOf(guest),
		);
		expect(refused.status).toBe(400);
		expect(await account.codeOf(refused)).toBe(
			BASE_ERROR_CODES.CREDENTIAL_ACCOUNT_NOT_FOUND.code,
		);
	});

	it("is on the client as renewSession, and answers the new token", async () => {
		const { client, signInWithTestUser, testUser } = await getTestInstance();
		const { headers } = await signInWithTestUser();
		const before = await client.getSession({ fetchOptions: { headers } });
		const renewed = await client.renewSession({
			password: testUser.password,
			fetchOptions: { headers },
		});
		expect(renewed.error).toBeNull();
		expect(renewed.data?.user.email).toBe(testUser.email);
		expect(renewed.data?.token).toBeTruthy();
		expect(renewed.data?.token).not.toBe(before.data?.session.token);
	});

	it("limits guesses as it limits sign-in", async () => {
		const account = await signedIn({ rateLimit: { enabled: true } });
		const statuses: number[] = [];
		for (let attempt = 0; attempt < 4; attempt += 1) {
			statuses.push(
				(
					await account.post(
						"/renew-session",
						{ password: "not-the-password" },
						account.cookie,
					)
				).status,
			);
		}
		expect(statuses).toEqual([400, 400, 400, 429]);
	});
});
