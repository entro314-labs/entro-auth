import { describe, expect, it } from "vitest";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import { twoFactor, twoFactorClient } from ".";

/**
 * Starting to set up an authenticator app issues backup codes at once, and
 * they work as soon as the account has two-factor on. A setup that was left
 * unfinished while two-factor was off must not survive two-factor being turned
 * on another way: whoever started it would keep a second step to the account
 * that its owner cannot see.
 */
describe("backup codes of an authenticator app setup that was never finished", async () => {
	const { client, testUser, cookieSetter } = await getTestInstance(
		{
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		},
		{ clientOptions: { plugins: [twoFactorClient()] } },
	);
	const credentials = { email: testUser.email, password: testUser.password };

	it("do not pass the second step once two-factor is on by another method", async () => {
		const session = new Headers();
		const withSession = { headers: session, onSuccess: cookieSetter(session) };
		await client.signIn.email(credentials, {
			onSuccess: cookieSetter(session),
		});

		// The setup is started and left: no code from the app is ever verified.
		const started = await client.twoFactor.enable(
			{ password: testUser.password },
			withSession,
		);
		const abandoned =
			started.data?.method === "totp" ? (started.data.backupCodes ?? []) : [];
		expect(abandoned).not.toHaveLength(0);

		// Later, two-factor is turned on with sent codes.
		const enabled = await client.twoFactor.enable(
			{ password: testUser.password, method: "otp" },
			withSession,
		);
		expect(enabled.data).toEqual({ method: "otp" });

		const pending = new Headers();
		const signIn = await client.signIn.email(credentials, {
			onSuccess: cookieSetter(pending),
		});
		expect(signIn.data).toMatchObject({
			twoFactorRedirect: true,
			// The unfinished app is not a method, so neither are its codes.
			twoFactorMethods: ["otp"],
		});

		const used = await client.twoFactor.verifyBackupCode(
			{ code: abandoned[0]! },
			{ headers: pending, onSuccess: cookieSetter(pending) },
		);
		expect(used.data).toBeNull();
		expect(used.error?.code).toBe("BACKUP_CODES_NOT_ENABLED");
		expect(
			(await client.getSession({ fetchOptions: { headers: pending } })).data,
		).toBeNull();
	});

	it("do not survive two-factor being turned on by verifying a sent code", async () => {
		let sentCode = "";
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [
				twoFactor({
					otpOptions: {
						sendOTP: async ({ otp }) => {
							sentCode = otp;
						},
					},
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const started = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");

		await auth.api.sendTwoFactorOTP({ headers, body: {} });
		await auth.api.verifyTwoFactorOTP({ headers, body: { code: sentCode } });

		const signIn = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			asResponse: true,
		});
		const pending = convertSetCookieToCookie(signIn.headers);
		const used = await auth.api.verifyBackupCode({
			body: { code: started.backupCodes?.[0] ?? "" },
			headers: pending,
			asResponse: true,
		});
		expect(used.status).toBe(400);
		expect(await used.json()).toMatchObject({
			code: "BACKUP_CODES_NOT_ENABLED",
		});
	});

	it("do not survive when the row of the setup reads as finished", async () => {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const { user, headers } = await signInWithTestUser();
		const started = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");
		// Rows from before they said whether they were finished read as
		// verified, and so does one a turn-off that failed halfway left behind.
		const { adapter } = await auth.$context;
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { verified: true },
		});

		await auth.api.enableTwoFactor({
			body: { password: testUser.password, method: "otp" },
			headers,
		});

		const signIn = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			asResponse: true,
		});
		const used = await auth.api.verifyBackupCode({
			body: { code: started.backupCodes?.[0] ?? "" },
			headers: convertSetCookieToCookie(signIn.headers),
			asResponse: true,
		});
		expect(used.status).toBe(400);
		expect(await used.json()).toMatchObject({
			code: "BACKUP_CODES_NOT_ENABLED",
		});
	});
});
