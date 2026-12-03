import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { describe, expect, it } from "vitest";
import { symmetricDecrypt } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import type { Session } from "../../types";
import { DEFAULT_SECRET } from "../../utils/constants";
import { TWO_FACTOR_ERROR_CODES, twoFactor } from ".";
import type { TwoFactorTable } from "./types";

/**
 * A code checked for a session that is already signed in (the second-factor
 * endpoints accept one). Two things follow from letting that mean something:
 * wrong codes are counted toward the account's lockout, as they are at a
 * sign-in, or a stolen session could guess without limit; and a right code is
 * proof that the person is there now, so the session is renewed (a new token,
 * and fresh), which is the step-up an account with two-factor on would
 * otherwise have to sign in again for.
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

async function enrolled() {
	const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
		secret: DEFAULT_SECRET,
		session: { freshAge: 600 },
		plugins: [twoFactor()],
	});
	const { headers } = await signInWithTestUser();
	const enrollment = await auth.api.enableTwoFactor({
		body: { password: testUser.password },
		headers,
	});
	const row = await db.findOne<TwoFactorTable>({
		model: "twoFactor",
		where: [],
	});
	const secret = await symmetricDecrypt({
		key: DEFAULT_SECRET,
		data: row!.secret,
	});
	const code = () => createOTP(secret).totp();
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
	// Turning it on answers with the new token of the session that asked.
	const turnedOn = await post(
		"/two-factor/verify-totp",
		{ code: await code() },
		headers.get("cookie") ?? "",
	);
	const live = cookieOf(turnedOn);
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
	const listSessions = (cookie: string) =>
		auth.handler(
			new Request("http://localhost:3000/api/auth/list-sessions", {
				headers: { cookie },
			}),
		);
	const backupCodes =
		enrollment.method === "totp" ? (enrollment.backupCodes ?? []) : [];
	return { post, live, code, age, sessions, listSessions, backupCodes };
}

describe("two-factor: a code checked for a signed-in session", () => {
	it("replaces the session with a fresh one when the code is right", async () => {
		const account = await enrolled();
		await account.age();
		const before = (await account.sessions()).map(({ id }) => id).sort();
		// What a fresh session may do, this one may not.
		expect((await account.listSessions(account.live)).status).toBe(403);

		const proved = await account.post(
			"/two-factor/verify-totp",
			{ code: await account.code() },
			account.live,
		);
		expect(proved.status).toBe(200);
		const renewed = cookieOf(proved);
		expect(renewed).not.toBe("");
		expect(renewed).not.toBe(account.live);
		expect((await account.listSessions(renewed)).status).toBe(200);
		// It is the same session under a new token: none was ended, none added.
		expect((await account.sessions()).map(({ id }) => id).sort()).toEqual(
			before,
		);
		expect((await account.listSessions(account.live)).status).toBe(401);
	});

	it("does the same for a backup code", async () => {
		const account = await enrolled();
		await account.age();
		const proved = await account.post(
			"/two-factor/verify-backup-code",
			{ code: account.backupCodes[0] },
			account.live,
		);
		expect(proved.status).toBe(200);
		expect((await account.listSessions(cookieOf(proved))).status).toBe(200);
	});

	it("leaves the session as it was when the code is wrong", async () => {
		const account = await enrolled();
		await account.age();
		const wrong = await account.post(
			"/two-factor/verify-totp",
			{ code: "000000" },
			account.live,
		);
		expect(wrong.status).toBe(401);
		expect(cookieOf(wrong)).toBe("");
		expect((await account.listSessions(account.live)).status).toBe(403);
	});

	it("counts wrong codes toward the account's lockout, which then refuses the right one", async () => {
		const account = await enrolled();
		for (let attempt = 0; attempt < 10; attempt += 1) {
			const wrong = await account.post(
				"/two-factor/verify-totp",
				{ code: "000000" },
				account.live,
			);
			expect(wrong.status).toBe(401);
		}
		const right = await account.post(
			"/two-factor/verify-totp",
			{ code: await account.code() },
			account.live,
		);
		expect(right.status).toBe(429);
		expect(((await right.json()) as { code: string }).code).toBe(
			TWO_FACTOR_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED.code,
		);
		// A backup code is refused by the same lock.
		const spare = await account.post(
			"/two-factor/verify-backup-code",
			{ code: account.backupCodes[0] },
			account.live,
		);
		expect(spare.status).toBe(429);
	});
});
