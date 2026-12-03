import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import { passkey } from "@entro314labs/entro-auth-passkey";
import type { PasskeyCeremony } from "@entro314labs/entro-auth-passkey/client";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";
import {
	emailOTPClient,
	twoFactorClient,
} from "@entro314labs/entro-auth/client/plugins";
import { emailOTP, twoFactor } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { createAuthenticator } from "../../passkey/test/webauthn";
import { cookieJar } from "./cookie-jar";
import { signUpHandlers } from "./sign-up";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
	productUpdates: true,
};

/**
 * A server that confirms a new address by code, by link or not at all, and
 * what it sent by email.
 */
async function setup(
	confirm?: "code" | "link",
	user?: EntroAuthOptions["user"],
) {
	const codes: { email: string; otp: string; type: string }[] = [];
	const links: { email: string; url: string }[] = [];
	const { client, auth } = await getTestInstance(
		{
			...(user && { user }),
			emailAndPassword: { enabled: true, requireEmailVerification: !!confirm },
			...(confirm === "link" && {
				emailVerification: {
					sendOnSignUp: true,
					async sendVerificationEmail({ user, url }) {
						links.push({ email: user.email, url });
					},
				},
			}),
			plugins: [
				emailOTP({
					sendVerificationOnSignUp: confirm === "code",
					overrideDefaultEmailVerification: confirm === "code",
					async sendVerificationOTP(message) {
						codes.push(message);
					},
				}),
			],
		},
		{
			disableTestUser: true,
			clientOptions: { plugins: [emailOTPClient(), cookieJar()] },
		},
	);
	const { internalAdapter } = await auth.$context;
	const stored = async () =>
		(await internalAdapter.findUserByEmail(ada.email))?.user;
	const signedIn = async () => (await client.getSession()).data?.user.email;
	return { client, codes, links, stored, signedIn };
}

describe("signUpHandlers", () => {
	it("creates an account that is ready at once", async () => {
		const { client, stored, signedIn } = await setup();
		const handlers = signUpHandlers(client);

		expect(await handlers.onSubmit(ada)).toEqual({});
		expect((await stored())?.name).toBe(ada.name);
		expect(await signedIn()).toBe(ada.email);
		expect(handlers.onConfirmCode).toBeUndefined();
		expect(handlers.onResendConfirmation).toBeUndefined();
		expect(handlers.onProvider).toBeUndefined();
	});

	it("throws the server's message for a password it refuses", async () => {
		const { client, stored } = await setup();
		await expect(
			signUpHandlers(client).onSubmit({ ...ada, password: "short" }),
		).rejects.toThrow("Password too short");
		expect(await stored()).toBeUndefined();
	});

	it("asks for the emailed code, and confirms the address with it", async () => {
		const { client, codes, stored, signedIn } = await setup("code");
		const handlers = signUpHandlers(client, { confirmEmail: "code" });

		expect(await handlers.onSubmit(ada)).toEqual({ confirmEmail: "code" });
		expect(await signedIn()).toBeUndefined();
		expect((await stored())?.emailVerified).toBe(false);
		expect(codes).toHaveLength(1);
		expect(codes[0]).toMatchObject({
			email: ada.email,
			type: "email-verification",
		});

		const wrong = codes[0]!.otp === "000000" ? "111111" : "000000";
		await expect(handlers.onConfirmCode?.(ada.email, wrong)).rejects.toThrow(
			"Invalid OTP",
		);
		expect((await stored())?.emailVerified).toBe(false);

		await handlers.onResendConfirmation?.(ada.email);
		expect(codes).toHaveLength(2);
		await handlers.onConfirmCode?.(ada.email, codes[1]!.otp);
		expect((await stored())?.emailVerified).toBe(true);
	});

	it("asks for the emailed link, and sends it again", async () => {
		const { client, links, signedIn } = await setup("link");
		const handlers = signUpHandlers(client, {
			confirmEmail: "link",
			callbackURL: "/welcome",
		});

		expect(await handlers.onSubmit(ada)).toEqual({ confirmEmail: "link" });
		expect(await signedIn()).toBeUndefined();
		expect(links).toHaveLength(1);
		expect(links[0]?.email).toBe(ada.email);

		await handlers.onResendConfirmation?.(ada.email);
		expect(links).toHaveLength(2);
		expect(links[1]?.url).toContain(
			`callbackURL=${encodeURIComponent("/welcome")}`,
		);
		expect(handlers.onConfirmCode).toBeUndefined();
	});

	it("stores the extra fields you map", async () => {
		const { client, stored } = await setup(undefined, {
			additionalFields: {
				productUpdates: { type: "boolean", defaultValue: false },
			},
		});
		const handlers = signUpHandlers(client, {
			fields: ({ productUpdates }) => ({ productUpdates }),
		});
		await handlers.onSubmit(ada);
		expect(await stored()).toMatchObject({ productUpdates: true });
	});

	it("names where a refused single sign-on lands", async () => {
		const sent: unknown[] = [];
		const client = {
			signIn: {
				social: async (input: unknown) => {
					sent.push(input);
					return { data: {}, error: null };
				},
			},
		} as unknown as Parameters<typeof signUpHandlers>[0];
		await signUpHandlers(client, {
			social: true,
			callbackURL: "/welcome",
			errorCallbackURL: "/sign-up",
		}).onProvider?.("Google");
		expect(sent).toEqual([
			{
				provider: "google",
				callbackURL: "/welcome",
				errorCallbackURL: "/sign-up",
			},
		]);
	});

	it("starts single sign-on and resolves with nothing", async () => {
		const { client } = await setup();
		const handlers = signUpHandlers(client, { social: true });
		await expect(handlers.onProvider?.("Google")).resolves.toBeUndefined();
		await expect(handlers.onProvider?.("Facebook")).rejects.toThrow(
			"Provider not found",
		);
	});
});

const ORIGIN = "http://localhost:3000";

/**
 * A server where an emailed code makes the account, and a client whose
 * passkey sheet is a software authenticator.
 */
async function setupPasskey(user?: EntroAuthOptions["user"]) {
	const codes: { email: string; otp: string; type: string }[] = [];
	const authenticator = await createAuthenticator("localhost");
	const ceremony: PasskeyCeremony = {
		create: async (options) =>
			authenticator.register(options.challenge, {
				origin: ORIGIN,
				userVerified: true,
			}),
		get: (options) =>
			authenticator.assert(options.challenge, {
				origin: ORIGIN,
				userVerified: true,
			}),
	};
	const { client, auth } = await getTestInstance(
		{
			baseURL: ORIGIN,
			...(user && { user }),
			plugins: [
				emailOTP({
					async sendVerificationOTP(message) {
						codes.push(message);
					},
				}),
				passkey(),
				twoFactor(),
			],
		},
		{
			disableTestUser: true,
			clientOptions: {
				plugins: [
					emailOTPClient(),
					passkeyClient({ ceremony }),
					twoFactorClient(),
					cookieJar(),
				],
			},
		},
	);
	const { internalAdapter, adapter } = await auth.$context;
	const stored = async () =>
		(await internalAdapter.findUserByEmail(ada.email))?.user;
	const signedIn = async () => (await client.getSession()).data?.user.email;
	const passkeys = async () =>
		adapter.findMany<{ userId: string }>({ model: "passkey" });
	const passwords = async (userId: string) =>
		(await internalAdapter.findAccounts(userId)).filter(
			(account) => account.providerId === "credential",
		);
	return {
		client,
		auth,
		adapter,
		internalAdapter,
		codes,
		stored,
		signedIn,
		passkeys,
		passwords,
	};
}

describe('signUpHandlers with credential: "passkey"', () => {
	const details = { ...ada, password: "" };

	it("makes the account with the emailed code and adds a passkey to it, with no password", async () => {
		const { client, codes, stored, signedIn, passkeys, passwords } =
			await setupPasskey({
				additionalFields: {
					productUpdates: { type: "boolean", defaultValue: false },
				},
			});
		const handlers = signUpHandlers(client, {
			credential: "passkey",
			fields: ({ productUpdates }) => ({ productUpdates }),
		});

		expect(await handlers.onSubmit(details)).toEqual({ confirmEmail: "code" });
		// Nothing exists until the address is proven.
		expect(await stored()).toBeUndefined();
		expect(codes).toHaveLength(1);
		expect(codes[0]).toMatchObject({ email: ada.email, type: "sign-in" });

		const wrong = codes[0]!.otp === "000000" ? "111111" : "000000";
		await expect(handlers.onConfirmCode?.(ada.email, wrong)).rejects.toThrow(
			"Invalid OTP",
		);
		expect(await stored()).toBeUndefined();

		await handlers.onResendConfirmation?.(ada.email);
		expect(codes).toHaveLength(2);
		await handlers.onConfirmCode?.(ada.email, codes[1]!.otp);
		const user = await stored();
		expect(user).toMatchObject({
			name: ada.name,
			emailVerified: true,
			productUpdates: true,
		});
		expect(await signedIn()).toBe(ada.email);
		expect(await passwords(user!.id)).toHaveLength(0);
		expect(await passkeys()).toHaveLength(0);

		await handlers.onCreatePasskey?.();
		expect(await passkeys()).toEqual([
			expect.objectContaining({ userId: user!.id }),
		]);
		expect(await passwords(user!.id)).toHaveLength(0);
	});

	it("leaves an account that skipped the passkey with the emailed code as its way in", async () => {
		const { client, codes, signedIn, passkeys } = await setupPasskey();
		const handlers = signUpHandlers(client, { credential: "passkey" });
		await handlers.onSubmit(details);
		await handlers.onConfirmCode?.(ada.email, codes[0]!.otp);
		// "Not now": the block goes on without calling onCreatePasskey.
		await client.signOut();
		expect(await signedIn()).toBeUndefined();
		expect(await passkeys()).toHaveLength(0);

		await client.emailOtp.sendVerificationOtp({
			email: ada.email,
			type: "sign-in",
		});
		await client.signIn.emailOtp({ email: ada.email, otp: codes[1]!.otp });
		expect(await signedIn()).toBe(ada.email);
	});

	it("signs an address that has an account into it, and adds the passkey there", async () => {
		const { client, codes, stored, passkeys } = await setupPasskey();
		const handlers = signUpHandlers(client, { credential: "passkey" });
		await handlers.onSubmit(details);
		await handlers.onConfirmCode?.(ada.email, codes[0]!.otp);
		const first = await stored();
		await client.signOut();

		await handlers.onSubmit({ ...details, name: "Somebody Else" });
		await handlers.onConfirmCode?.(ada.email, codes[1]!.otp);
		await handlers.onCreatePasskey?.();
		expect(await stored()).toMatchObject({ id: first!.id, name: ada.name });
		expect(await passkeys()).toEqual([
			expect.objectContaining({ userId: first!.id }),
		]);
	});

	it("tells an address whose account has two-factor on to sign in, and makes no passkey", async () => {
		const {
			client,
			auth,
			adapter,
			internalAdapter,
			codes,
			signedIn,
			passkeys,
		} = await setupPasskey();
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });
		await client.twoFactor.enable({ password: ada.password });
		const userId = (await internalAdapter.findUserByEmail(ada.email))!.user.id;
		// The first code of an authenticator app finishes the setup: the
		// records are set as the server leaves them after it.
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: userId }],
			update: { verified: true },
		});
		await internalAdapter.updateUser(userId, { twoFactorEnabled: true });
		await client.signOut();

		const handlers = signUpHandlers(client, {
			credential: "passkey",
			existingAccountMessage: "Υπάρχει ήδη λογαριασμός. Συνδεθείτε.",
		});
		await handlers.onSubmit(details);
		await expect(
			handlers.onConfirmCode?.(ada.email, codes[0]!.otp),
		).rejects.toThrow("Υπάρχει ήδη λογαριασμός. Συνδεθείτε.");
		// The code was right, and it still opened no session.
		expect(await signedIn()).toBeUndefined();
		await expect(handlers.onCreatePasskey?.()).rejects.toThrow();
		expect(await passkeys()).toHaveLength(0);
	});

	it("names the client plugin that is missing", () => {
		const client = {
			signIn: { social: async () => ({ data: {}, error: null }) },
		} as unknown as Parameters<typeof signUpHandlers>[0];
		expect(() => signUpHandlers(client, { credential: "passkey" })).toThrow(
			"Add emailOTPClient() to the auth client's plugins.",
		);
	});
});
