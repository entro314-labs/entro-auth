import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import { emailOTPClient } from "@entro314labs/entro-auth/client/plugins";
import { emailOTP } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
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
