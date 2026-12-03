import { BASE_ERROR_CODES } from "@entro314labs/entro-auth-core/error";
import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { describe, expect, it } from "vitest";
import { symmetricDecrypt } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import type { Session } from "../../types";
import { DEFAULT_SECRET } from "../../utils/constants";
import { anonymous } from "../anonymous";
import { twoFactor } from ".";
import type { TwoFactorTable } from "./types";

/**
 * With `allowPasswordless`, an account that has no password manages two-factor
 * without giving one. Nothing then stood between a live session and turning
 * two-factor on or off, reading the authenticator's key, or replacing the
 * backup codes, however long ago that session signed in. Where no password is
 * asked for, the session has to be fresh instead.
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

async function instance() {
	const { auth, db, signInWithTestUser, testUser } = await getTestInstance({
		secret: DEFAULT_SECRET,
		session: { freshAge: 600 },
		plugins: [
			anonymous(),
			twoFactor({ allowPasswordless: true, skipVerificationOnEnable: true }),
		],
	});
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
	const setup = () =>
		db.findOne<TwoFactorTable>({ model: "twoFactor", where: [] });
	const code = async () => {
		const row = await setup();
		const secret = await symmetricDecrypt({
			key: DEFAULT_SECRET,
			data: row!.secret,
		});
		return createOTP(secret).totp();
	};
	const codeOf = async (response: Response) =>
		((await response.json()) as { code?: string }).code;
	return { post, age, setup, code, codeOf, signInWithTestUser, testUser };
}

/** Signed in with no password, by the anonymous plugin. */
async function passwordless() {
	const account = await instance();
	const signedIn = await account.post("/sign-in/anonymous", {}, "");
	return { ...account, cookie: cookieOf(signedIn) };
}

/** The same, with two-factor already on. */
async function passwordlessWithTwoFactor() {
	const account = await passwordless();
	const enabled = await account.post("/two-factor/enable", {}, account.cookie);
	expect(enabled.status).toBe(200);
	return { ...account, cookie: cookieOf(enabled) || account.cookie };
}

const NOT_FRESH = BASE_ERROR_CODES.SESSION_NOT_FRESH.code;

describe("two-factor without a password: the session must be fresh", () => {
	it("turns two-factor on for a session that just signed in", async () => {
		const account = await passwordless();
		const enabled = await account.post(
			"/two-factor/enable",
			{},
			account.cookie,
		);
		expect(enabled.status).toBe(200);
		expect(await account.setup()).not.toBeNull();
	});

	it("does not turn it on for a session that signed in too long ago", async () => {
		const account = await passwordless();
		await account.age();
		const refused = await account.post(
			"/two-factor/enable",
			{},
			account.cookie,
		);
		expect(refused.status).toBe(403);
		expect(await account.codeOf(refused)).toBe(NOT_FRESH);
		expect(await account.setup()).toBeNull();
	});

	it.each([
		["/two-factor/disable"],
		["/two-factor/generate-backup-codes"],
		["/two-factor/get-totp-uri"],
	])("refuses %s from a session that signed in too long ago", async (path) => {
		const account = await passwordlessWithTwoFactor();
		const before = await account.setup();
		await account.age();
		const refused = await account.post(path, {}, account.cookie);
		expect(refused.status).toBe(403);
		expect(await account.codeOf(refused)).toBe(NOT_FRESH);
		// Nothing was turned off or replaced.
		expect(await account.setup()).toEqual(before);
	});

	it("takes a code from the authenticator as the way back to a fresh session", async () => {
		const account = await passwordlessWithTwoFactor();
		await account.age();
		const proved = await account.post(
			"/two-factor/verify-totp",
			{ code: await account.code() },
			account.cookie,
		);
		expect(proved.status).toBe(200);
		const turnedOff = await account.post(
			"/two-factor/disable",
			{},
			cookieOf(proved),
		);
		expect(turnedOff.status).toBe(200);
		expect(await account.setup()).toBeNull();
	});

	it("still takes the password of an account that has one, whatever the session's age", async () => {
		const account = await instance();
		const { headers } = await account.signInWithTestUser();
		await account.age();
		const enabled = await account.post(
			"/two-factor/enable",
			{ password: account.testUser.password },
			headers.get("cookie") ?? "",
		);
		expect(enabled.status).toBe(200);
	});
});
