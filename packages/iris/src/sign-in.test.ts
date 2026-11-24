import { passkey } from "@entro-auth/passkey";
import { passkeyClient } from "@entro-auth/passkey/client";
import { emailOTPClient } from "entro-auth/client/plugins";
import { emailOTP } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { cookieJar } from "./cookie-jar";
import { signInHandlers } from "./sign-in";

async function setup() {
	const sent: { email: string; otp: string; type: string }[] = [];
	const { client, auth } = await getTestInstance(
		{
			plugins: [
				emailOTP({
					async sendVerificationOTP(message) {
						sent.push(message);
					},
				}),
				passkey(),
			],
		},
		{
			clientOptions: {
				plugins: [emailOTPClient(), passkeyClient(), cookieJar()],
			},
		},
	);
	return { client, auth, sent, handlers: signInHandlers(client) };
}

describe("signInHandlers", () => {
	it("signs in with a code sent by email", async () => {
		const { client, sent, handlers } = await setup();
		const email = "ada@example.com";

		await handlers.onSendCode(email);
		expect(sent).toHaveLength(1);
		expect(sent[0]).toMatchObject({ email, type: "sign-in" });

		// A first sign in creates an account without a name: the block keeps the
		// one it made from the address.
		expect(await handlers.onVerifyCode(email, sent[0]!.otp)).toEqual({});
		const session = await client.getSession();
		expect(session.data?.user.email).toBe(email);

		await handlers.onSignOut();
		expect((await client.getSession()).data).toBeNull();
	});

	it("throws the server's message for a wrong code", async () => {
		const { client, sent, handlers } = await setup();
		const email = "ada@example.com";
		await handlers.onSendCode(email);
		const wrong = sent[0]!.otp === "000000" ? "111111" : "000000";

		await expect(handlers.onVerifyCode(email, wrong)).rejects.toThrow(
			"Invalid OTP",
		);
		expect((await client.getSession()).data).toBeNull();
	});

	it("starts single sign-on and resolves with nothing", async () => {
		const { handlers } = await setup();
		const calls: { provider: string; callbackURL?: string }[] = [];
		const withSpy = signInHandlers(
			{
				emailOtp: {
					sendVerificationOtp: async () => ({ data: {}, error: null }),
				},
				signIn: {
					emailOtp: async () => ({ data: {}, error: null }),
					async social(input) {
						calls.push(input);
						return {
							data: { url: "https://example.com", redirect: true },
							error: null,
						};
					},
				},
				signOut: async () => ({ data: {}, error: null }),
			},
			{ callbackURL: "/dashboard" },
		);

		await expect(withSpy.onProvider("GitHub")).resolves.toBeUndefined();
		expect(calls).toEqual([{ provider: "github", callbackURL: "/dashboard" }]);
		// The real client answers the same call with the provider's address.
		await expect(handlers.onProvider("Google")).resolves.toBeUndefined();
		expect(withSpy.onPasskey).toBeUndefined();
	});

	it("signs in again as the named account", async () => {
		const { auth, sent, handlers } = await setup();
		const email = "ada@example.com";
		await auth.api.signUpEmail({
			body: { email, name: "Ada Lovelace", password: "correct horse battery" },
		});

		await handlers.onSendCode(email);
		expect(await handlers.onVerifyCode(email, sent[0]!.otp)).toEqual({
			account: { name: "Ada Lovelace", email },
		});
	});

	it("throws when the passkey ceremony does not complete", async () => {
		const { client, handlers } = await setup();
		// No authenticator in the test runtime: the client reports a cancelled
		// ceremony, which the block shows under the shortcuts.
		await expect(handlers.onPasskey?.()).rejects.toThrow("Auth cancelled");
		expect((await client.getSession()).data).toBeNull();
	});

	it("throws when a provider is not configured", async () => {
		const { handlers } = await setup();
		await expect(handlers.onProvider("Facebook")).rejects.toThrow(
			"Provider not found",
		);
	});
});
