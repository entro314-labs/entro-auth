import { passkey } from "@entro314labs/entro-auth-passkey";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";
import {
	emailOTPClient,
	magicLinkClient,
	twoFactorClient,
	usernameClient,
} from "@entro314labs/entro-auth/client/plugins";
import {
	emailOTP,
	magicLink,
	twoFactor,
	username,
} from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { cookieJar } from "./cookie-jar";
import { toResult } from "./response";
import type { SignInClient } from "./sign-in";
import { secondFactorFromRedirect, signInHandlers } from "./sign-in";

const ada = {
	email: "ada@example.com",
	name: "Ada Lovelace",
	password: "correct horse battery",
};

/** A server with every way in the handlers know, and what it sent by email. */
async function setup() {
	const codes: { email: string; otp: string; type: string }[] = [];
	const links: { email: string; url: string }[] = [];
	const resets: { email: string; url: string }[] = [];
	const secondFactorCodes: string[] = [];
	const { client, auth } = await getTestInstance(
		{
			emailAndPassword: {
				enabled: true,
				async sendResetPassword({ user, url }) {
					resets.push({ email: user.email, url });
				},
			},
			plugins: [
				emailOTP({
					async sendVerificationOTP(message) {
						codes.push(message);
					},
				}),
				magicLink({
					async sendMagicLink({ email, url }) {
						links.push({ email, url });
					},
				}),
				username(),
				passkey({ secondFactor: true }),
				twoFactor({
					skipVerificationOnEnable: true,
					otpOptions: {
						async sendOTP({ otp }) {
							secondFactorCodes.push(otp);
						},
					},
				}),
			],
		},
		{
			clientOptions: {
				plugins: [
					emailOTPClient(),
					magicLinkClient(),
					usernameClient(),
					passkeyClient(),
					twoFactorClient(),
					cookieJar(),
				],
			},
		},
	);
	await auth.api.signUpEmail({ body: { ...ada, username: "ada" } });
	const handlers = signInHandlers(client, {
		methods: ["email-code", "password", "magic-link", "passkey", "social"],
		resetPasswordURL: "/reset-password",
		callbackURL: "/dashboard",
	});
	const signedIn = async () => (await client.getSession()).data?.user.email;
	/** Gives Ada a passkey, as registering one in a browser would. */
	const addPasskey = async () => {
		const { adapter, internalAdapter } = await auth.$context;
		const found = await internalAdapter.findUserByEmail(ada.email);
		await adapter.create({
			model: "passkey",
			data: {
				userId: found!.user.id,
				name: "Security key",
				publicKey: "mockPublicKey",
				credentialID: "ada-key",
				counter: 0,
				deviceType: "singleDevice",
				createdAt: new Date(),
				backedUp: false,
				transports: "usb",
			},
		});
	};
	/**
	 * Turns two-factor on with the passkey alone. The setup is real up to the
	 * ceremony, which no authenticator is here to run: the server's records are
	 * set as it would leave them.
	 */
	const usePasskeyAsSecondStep = async () => {
		await addPasskey();
		await client.signIn.email({ email: ada.email, password: ada.password });
		const started = await client.twoFactor.enable({
			password: ada.password,
			method: "passkey",
		});
		const { adapter, internalAdapter } = await auth.$context;
		const found = await internalAdapter.findUserByEmail(ada.email);
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: found!.user.id }],
			update: { verified: true },
		});
		await internalAdapter.updateUser(found!.user.id, {
			twoFactorEnabled: true,
		});
		await client.signOut();
		const setup = started.data;
		return (setup && "backupCodes" in setup && setup.backupCodes) || [];
	};
	return {
		client,
		handlers,
		codes,
		links,
		resets,
		secondFactorCodes,
		signedIn,
		usePasskeyAsSecondStep,
	};
}

/** A client where every call succeeds with nothing, to see which one ran. */
function recordingClient(calls: string[]): SignInClient {
	const ok = (name: string) => async () => {
		calls.push(name);
		return { data: {}, error: null };
	};
	return {
		signIn: { email: ok("email"), social: ok("social") },
		requestPasswordReset: ok("reset"),
		twoFactor: {
			verifyTotp: ok("totp"),
			verifyOtp: ok("otp"),
			verifyBackupCode: ok("backup-code"),
			sendOtp: ok("send"),
		},
		signOut: ok("sign-out"),
	};
}

describe("signInHandlers", () => {
	it("signs in with a code sent by email", async () => {
		const { handlers, codes, signedIn } = await setup();
		const email = "grace@example.com";

		await handlers.onSendCode?.(email);
		expect(codes).toHaveLength(1);
		expect(codes[0]).toMatchObject({ email, type: "sign-in" });

		// A first sign in creates an account without a name: the block keeps the
		// one it made from the address.
		expect(await handlers.onVerifyCode?.(email, codes[0]!.otp)).toEqual({});
		expect(await signedIn()).toBe(email);

		await handlers.onSignOut();
		expect(await signedIn()).toBeUndefined();
	});

	it("throws the server's message for a wrong code", async () => {
		const { handlers, codes, signedIn } = await setup();
		await handlers.onSendCode?.(ada.email);
		const wrong = codes[0]!.otp === "000000" ? "111111" : "000000";

		await expect(handlers.onVerifyCode?.(ada.email, wrong)).rejects.toThrow(
			"Invalid OTP",
		);
		expect(await signedIn()).toBeUndefined();
	});

	it("signs in with a password, by email or by username", async () => {
		const { handlers, signedIn } = await setup();
		const account = { name: ada.name, email: ada.email };

		expect(await handlers.onPassword?.(ada.email, ada.password)).toEqual({
			account,
		});
		expect(await signedIn()).toBe(ada.email);
		await handlers.onSignOut();

		expect(await handlers.onPassword?.("ada", ada.password)).toEqual({
			account,
		});
		expect(await signedIn()).toBe(ada.email);
	});

	it("throws the server's message for a wrong password", async () => {
		const { handlers, signedIn } = await setup();
		await expect(
			handlers.onPassword?.(ada.email, "not the password"),
		).rejects.toThrow("Invalid email or password");
		expect(await signedIn()).toBeUndefined();
	});

	it("asks for the second step and signs in once it is given", async () => {
		const { client, handlers, secondFactorCodes, signedIn } = await setup();
		await handlers.onPassword?.(ada.email, ada.password);
		const enabled = await client.twoFactor.enable({ password: ada.password });
		const backupCodes =
			enabled.data?.method === "totp" ? (enabled.data.backupCodes ?? []) : [];
		expect(backupCodes).not.toHaveLength(0);
		await handlers.onSignOut();

		// The password alone no longer opens a session.
		expect(await handlers.onPassword?.(ada.email, ada.password)).toEqual({
			secondFactor: ["totp", "otp", "backup-code"],
		});
		expect(await signedIn()).toBeUndefined();

		await handlers.onSendSecondFactor?.();
		expect(secondFactorCodes).toHaveLength(1);
		await expect(handlers.onSecondFactor?.("000000", "otp")).rejects.toThrow();
		expect(
			await handlers.onSecondFactor?.(secondFactorCodes[0]!, "otp"),
		).toEqual({ account: { name: ada.name, email: ada.email } });
		expect(await signedIn()).toBe(ada.email);
		await handlers.onSignOut();

		await handlers.onPassword?.(ada.email, ada.password);
		await handlers.onSecondFactor?.(backupCodes[0]!, "backup-code");
		expect(await signedIn()).toBe(ada.email);
	});

	it("asks for the second step after an emailed code too, with no password offered", async () => {
		const { client, codes, secondFactorCodes, signedIn } = await setup();
		await client.signIn.email({ email: ada.email, password: ada.password });
		await client.twoFactor.enable({ password: ada.password });
		await client.signOut();
		const byCode = signInHandlers(client, { methods: ["email-code"] });

		await byCode.onSendCode?.(ada.email);
		const emailed = codes.findLast(({ type }) => type === "sign-in");
		expect(await byCode.onVerifyCode?.(ada.email, emailed?.otp ?? "")).toEqual({
			secondFactor: ["totp", "otp", "backup-code"],
		});
		expect(await signedIn()).toBeUndefined();

		await byCode.onSendSecondFactor?.();
		expect(
			await byCode.onSecondFactor?.(secondFactorCodes.at(-1) ?? "", "otp"),
		).toEqual({ account: { name: ada.name, email: ada.email } });
		expect(await signedIn()).toBe(ada.email);
	});

	it("reads the second step a redirect came back owing", () => {
		expect(
			secondFactorFromRedirect(
				"https://app.example/sign-in?twoFactorRedirect=true&twoFactorMethods=totp,otp",
			),
		).toEqual({ secondFactor: ["totp", "otp"] });
		// A passkey goes first, as in a handler's answer.
		expect(
			secondFactorFromRedirect(
				"/sign-in?twoFactorRedirect=true&twoFactorMethods=totp,passkey",
			),
		).toEqual({ secondFactor: ["passkey", "totp"] });
		expect(secondFactorFromRedirect("/dashboard")).toBeUndefined();
		expect(
			secondFactorFromRedirect("/dashboard?twoFactorMethods=totp"),
		).toBeUndefined();
	});

	it("offers a passkey as the second step, and the backup codes its setup issued", async () => {
		const { handlers, signedIn, usePasskeyAsSecondStep } = await setup();
		const backupCodes = await usePasskeyAsSecondStep();
		expect(backupCodes).not.toHaveLength(0);

		expect(await handlers.onPassword?.(ada.email, ada.password)).toEqual({
			secondFactor: ["passkey", "otp", "backup-code"],
		});
		// No authenticator in the test runtime: the ceremony is reported cancelled.
		await expect(handlers.onSecondFactor?.("", "passkey")).rejects.toThrow(
			"Auth cancelled",
		);
		expect(await signedIn()).toBeUndefined();
		// No app on the account: the codes are the way in without the key.
		await handlers.onSecondFactor?.(backupCodes[0]!, "backup-code");
		expect(await signedIn()).toBe(ada.email);
	});

	it("offers a backup code only to an account that holds some", () => {
		const answer = { twoFactorRedirect: true, twoFactorMethods: ["otp"] };
		expect(toResult({ ...answer, twoFactorBackupCodes: false })).toEqual({
			secondFactor: ["otp"],
		});
		expect(toResult({ ...answer, twoFactorBackupCodes: true })).toEqual({
			secondFactor: ["otp", "backup-code"],
		});
	});

	it("checks each second step with its own call", async () => {
		const calls: string[] = [];
		const handlers = signInHandlers(recordingClient(calls), {
			methods: ["password"],
		});
		await handlers.onSecondFactor?.("123456", "totp");
		await handlers.onSecondFactor?.("123456", "otp");
		await handlers.onSecondFactor?.("abcde-fghij", "backup-code");
		expect(calls).toEqual(["totp", "otp", "backup-code"]);
	});

	it("names where a refused single sign-on lands", async () => {
		const sent: unknown[] = [];
		const client: SignInClient = {
			...recordingClient([]),
			signIn: {
				email: async () => ({ data: {}, error: null }),
				social: async (input) => {
					sent.push(input);
					return { data: {}, error: null };
				},
			},
		};
		await signInHandlers(client, {
			methods: ["social"],
			callbackURL: "/dashboard",
			errorCallbackURL: "/sign-in",
		}).onProvider?.("Google");
		expect(sent).toEqual([
			{
				provider: "google",
				callbackURL: "/dashboard",
				errorCallbackURL: "/sign-in",
			},
		]);
	});

	it("sends the reset email with the page that finishes it", async () => {
		const { handlers, resets } = await setup();
		await handlers.onForgotPassword?.(ada.email);
		expect(resets).toHaveLength(1);
		expect(resets[0]?.email).toBe(ada.email);
		expect(resets[0]?.url).toContain(
			`callbackURL=${encodeURIComponent("/reset-password")}`,
		);
	});

	it("sends a sign-in link that lands on the callback", async () => {
		const { handlers, links } = await setup();
		await handlers.onSendLink?.(ada.email);
		expect(links).toHaveLength(1);
		expect(links[0]?.email).toBe(ada.email);
		expect(links[0]?.url).toContain(
			`callbackURL=${encodeURIComponent("/dashboard")}`,
		);
	});

	it("throws when the passkey ceremony does not complete", async () => {
		const { handlers, signedIn } = await setup();
		// No authenticator in the test runtime: the client reports a cancelled
		// ceremony, which the block shows under the shortcuts.
		await expect(handlers.onPasskey?.()).rejects.toThrow("Auth cancelled");
		expect(await signedIn()).toBeUndefined();
	});

	it("starts single sign-on and resolves with nothing", async () => {
		const { handlers } = await setup();
		await expect(handlers.onProvider?.("Google")).resolves.toBeUndefined();
		await expect(handlers.onProvider?.("Facebook")).rejects.toThrow(
			"Provider not found",
		);
	});

	it("returns the handlers of the methods named, and no others", () => {
		const client = recordingClient([]);
		const keys = (options: Parameters<typeof signInHandlers>[1]) =>
			Object.keys(signInHandlers(client, options)).sort();

		expect(keys({ methods: [] })).toEqual(["onSignOut"]);
		// Any way in can be answered with a second step.
		expect(keys({ methods: ["social"] })).toEqual([
			"onProvider",
			"onSecondFactor",
			"onSendSecondFactor",
			"onSignOut",
		]);
		expect(
			keys({ methods: ["password"], resetPasswordURL: "/reset-password" }),
		).toEqual([
			"onForgotPassword",
			"onPassword",
			"onSecondFactor",
			"onSendSecondFactor",
			"onSignOut",
		]);
		// A reset page alone adds nothing: there is no password step to reset from.
		expect(
			keys({ methods: ["social"], resetPasswordURL: "/reset-password" }),
		).toEqual([
			"onProvider",
			"onSecondFactor",
			"onSendSecondFactor",
			"onSignOut",
		]);
	});

	it("names the client plugin a method is missing", async () => {
		const client = recordingClient([]);
		expect(() => signInHandlers(client, { methods: ["email-code"] })).toThrow(
			"Add emailOTPClient() to the auth client's plugins.",
		);
		expect(() => signInHandlers(client, { methods: ["passkey"] })).toThrow(
			"Add passkeyClient() to the auth client's plugins.",
		);
		const handlers = signInHandlers(client, { methods: ["password"] });
		await expect(handlers.onPassword?.("ada", ada.password)).rejects.toThrow(
			"Add usernameClient() to the auth client's plugins.",
		);
	});
});
