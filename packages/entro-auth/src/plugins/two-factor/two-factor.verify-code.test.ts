import { describe, expect, it } from "vitest";
import { symmetricDecrypt } from "../../crypto";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import type { User } from "../../types";
import { DEFAULT_SECRET } from "../../utils/constants";
import { TWO_FACTOR_ERROR_CODES, twoFactor } from ".";
import { nextTotpCode } from "./test-totp";
import type { TwoFactorOptions, TwoFactorTable } from "./types";

async function setup(options?: Pick<TwoFactorOptions, "accountLockout">) {
	const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
		secret: DEFAULT_SECRET,
		plugins: [twoFactor(options)],
	});
	const { headers } = await signInWithTestUser();
	const dbUser = await db.findOne<User>({
		model: "user",
		where: [{ field: "email", value: testUser.email }],
	});
	if (!dbUser) throw new Error("expected the test user");
	const userId = dbUser.id;
	const enrollment = await auth.api.enableTwoFactor({
		body: { password: testUser.password },
		headers,
	});
	if (enrollment.method !== "totp" || !enrollment.backupCodes) {
		throw new Error("expected an app setup with backup codes");
	}
	const findRow = async () => {
		const row = await db.findOne<TwoFactorTable>({
			model: "twoFactor",
			where: [{ field: "userId", value: userId }],
		});
		if (!row) throw new Error("expected a two-factor row");
		return row;
	};
	const secret = await symmetricDecrypt({
		key: DEFAULT_SECRET,
		data: (await findRow()).secret,
	});
	const correctTotp = () => nextTotpCode(secret);
	await auth.api.verifyTOTP({ body: { code: await correctTotp() }, headers });

	/** The second step of a browser sign-in, with its challenge cookie. */
	async function verifyTotpWithCookie(code: string) {
		const signIn = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			asResponse: true,
		});
		return auth.api.verifyTOTP({
			body: { code },
			headers: convertSetCookieToCookie(signIn.headers),
			asResponse: true,
		});
	}

	return {
		auth,
		db,
		userId,
		backupCodes: enrollment.backupCodes,
		findRow,
		correctTotp,
		verifyTotpWithCookie,
	};
}

async function errorCodeOf(promise: Promise<unknown>) {
	const error = await promise.then(
		() => null,
		(error: unknown) => error,
	);
	expect(error, "the call should have been refused").not.toBeNull();
	return (error as { body?: { code?: string } }).body?.code;
}

/**
 * @see https://github.com/better-auth/better-auth/pull/12674
 */
describe("two-factor: verifyTwoFactorCode", () => {
	it("accepts a right app code and creates no session and no cookie", async () => {
		const { auth, db, userId, correctTotp } = await setup();
		const sessions = () =>
			db.count({
				model: "session",
				where: [{ field: "userId", value: userId }],
			});
		const before = await sessions();
		const response = await auth.api.verifyTwoFactorCode({
			body: { userId, code: await correctTotp(), method: "totp" },
			asResponse: true,
		});
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ status: true });
		expect(response.headers.get("set-cookie")).toBeNull();
		expect(await sessions()).toBe(before);
	});

	it("refuses an app code that was already accepted, here or in a browser sign-in", async () => {
		const { auth, userId, correctTotp, verifyTotpWithCookie } = await setup();
		const code = await correctTotp();
		await auth.api.verifyTwoFactorCode({
			body: { userId, code, method: "totp" },
		});
		expect(
			await errorCodeOf(
				auth.api.verifyTwoFactorCode({
					body: { userId, code, method: "totp" },
				}),
			),
		).toBe(TWO_FACTOR_ERROR_CODES.INVALID_CODE.code);
		expect((await verifyTotpWithCookie(code)).status).toBe(401);
	});

	it("refuses a wrong app code and counts it toward the account's lockout", async () => {
		const { auth, userId, findRow } = await setup();
		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: "000000", method: "totp" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.INVALID_CODE.code);
		expect((await findRow()).failedVerificationCount).toBe(1);
	});

	it("clears the failure count after a right code", async () => {
		const { auth, userId, findRow, correctTotp } = await setup();
		await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: "000000", method: "totp" },
			}),
		);
		expect((await findRow()).failedVerificationCount).toBe(1);
		await auth.api.verifyTwoFactorCode({
			body: { userId, code: await correctTotp(), method: "totp" },
		});
		expect((await findRow()).failedVerificationCount).toBe(0);
	});

	it("locks the browser sign-in once its wrong codes reach the limit", async () => {
		const { auth, userId, correctTotp, verifyTotpWithCookie } = await setup({
			accountLockout: { maxFailedAttempts: 3 },
		});
		for (let i = 0; i < 3; i++) {
			await errorCodeOf(
				auth.api.verifyTwoFactorCode({
					body: { userId, code: "000000", method: "totp" },
				}),
			);
		}
		const response = await verifyTotpWithCookie(await correctTotp());
		expect(response.status).toBe(429);
		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: await correctTotp(), method: "totp" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED.code);
	});

	it("is locked by wrong codes at the browser sign-in", async () => {
		const { auth, userId, correctTotp, verifyTotpWithCookie } = await setup({
			accountLockout: { maxFailedAttempts: 3 },
		});
		for (let i = 0; i < 3; i++) {
			expect((await verifyTotpWithCookie("000000")).status).toBe(401);
		}
		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: await correctTotp(), method: "totp" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED.code);
	});

	it("spends a backup code", async () => {
		const { auth, userId, backupCodes, findRow } = await setup();
		const backupCode = backupCodes[0];
		if (!backupCode) throw new Error("expected a backup code");
		await expect(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: backupCode, method: "backup_code" },
			}),
		).resolves.toEqual({ status: true });
		const left = await auth.api.viewBackupCodes({ body: { userId } });
		expect(left.backupCodes).not.toContain(backupCode);
		expect(left.backupCodes).toHaveLength(backupCodes.length - 1);

		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: backupCode, method: "backup_code" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.INVALID_BACKUP_CODE.code);
		expect((await findRow()).failedVerificationCount).toBe(1);
	});

	/** @see https://cwe.mitre.org/data/definitions/362.html */
	it("lets only one of two calls at the same moment spend a backup code", async () => {
		const { auth, userId, backupCodes } = await setup();
		const backupCode = backupCodes[0];
		if (!backupCode) throw new Error("expected a backup code");
		const results = await Promise.allSettled(
			[0, 1].map(() =>
				auth.api.verifyTwoFactorCode({
					body: { userId, code: backupCode, method: "backup_code" },
				}),
			),
		);
		expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
	});

	it("refuses an app whose setup was not finished", async () => {
		const { auth, db, userId, findRow, correctTotp } = await setup();
		const row = await findRow();
		await db.update({
			model: "twoFactor",
			where: [{ field: "id", value: row.id }],
			update: { verified: false },
		});
		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: await correctTotp(), method: "totp" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.TOTP_NOT_ENABLED.code);
	});

	it("reads whether two-factor is on from the database", async () => {
		const { auth, db, userId, correctTotp } = await setup();
		await db.update({
			model: "user",
			where: [{ field: "id", value: userId }],
			update: { twoFactorEnabled: false },
		});
		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId, code: await correctTotp(), method: "totp" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code);
	});

	it("answers an unknown user as one without two-factor", async () => {
		const { auth } = await setup();
		for (const method of ["totp", "backup_code"] as const) {
			const code = await errorCodeOf(
				auth.api.verifyTwoFactorCode({
					body: { userId: "missing-user", code: "000000", method },
				}),
			);
			expect(code).toBe(TWO_FACTOR_ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code);
		}
	});

	it("is not replaced by a code check through $asUser, which is refused", async () => {
		const { auth, db, userId, correctTotp } = await setup();
		const sessions = () =>
			db.findMany<{ token: string }>({
				model: "session",
				where: [{ field: "userId", value: userId }],
			});
		const before = (await sessions()).map((session) => session.token);
		const code = await errorCodeOf(
			auth.api.$asUser(userId).verifyTOTP({
				body: { code: await correctTotp() },
			}),
		);
		expect(code).toBe("SESSION_NOT_FRESH");
		// No session was renewed or made.
		expect((await sessions()).map((session) => session.token)).toEqual(before);
	});

	it("refuses an app code when the app is turned off in the options", async () => {
		const { auth, db } = await getTestInstance({
			secret: DEFAULT_SECRET,
			plugins: [twoFactor({ totpOptions: { disable: true } })],
		});
		const user = await db.findOne<User>({ model: "user", where: [] });
		const code = await errorCodeOf(
			auth.api.verifyTwoFactorCode({
				body: { userId: user?.id ?? "", code: "000000", method: "totp" },
			}),
		);
		expect(code).toBe(TWO_FACTOR_ERROR_CODES.TOTP_NOT_CONFIGURED.code);
	});
});
