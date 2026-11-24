import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { cookieJar } from "./cookie-jar";
import { resetPasswordHandlers } from "./reset-password";
import { signInHandlers } from "./sign-in";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

async function setup() {
	const resets: string[] = [];
	const { client, auth } = await getTestInstance(
		{
			emailAndPassword: {
				enabled: true,
				async sendResetPassword({ token }) {
					resets.push(token);
				},
			},
		},
		{ clientOptions: { plugins: [cookieJar()] } },
	);
	await auth.api.signUpEmail({ body: ada });
	const signIn = signInHandlers(client, {
		methods: ["password"],
		resetPasswordURL: "/reset-password",
	});
	return { client, resets, signIn };
}

describe("resetPasswordHandlers", () => {
	it("stores the new password for the token of the reset email", async () => {
		const { client, resets, signIn } = await setup();
		await signIn.onForgotPassword?.(ada.email);
		expect(resets).toHaveLength(1);

		const handlers = resetPasswordHandlers(client, resets[0]);
		expect(handlers.expired).toBe(false);
		await handlers.onSubmit("a brand new password");

		await expect(signIn.onPassword?.(ada.email, ada.password)).rejects.toThrow(
			"Invalid email or password",
		);
		expect(
			await signIn.onPassword?.(ada.email, "a brand new password"),
		).toEqual({ account: { name: ada.name, email: ada.email } });
	});

	it("throws the server's message for a token that was already used", async () => {
		const { client, resets, signIn } = await setup();
		await signIn.onForgotPassword?.(ada.email);
		const handlers = resetPasswordHandlers(client, resets[0]);
		await handlers.onSubmit("a brand new password");

		await expect(handlers.onSubmit("another password")).rejects.toThrow(
			"Invalid token",
		);
		await expect(
			signIn.onPassword?.(ada.email, "another password"),
		).rejects.toThrow("Invalid email or password");
	});

	it("reports a link without a token as expired", async () => {
		const { client } = await setup();
		expect(resetPasswordHandlers(client, null).expired).toBe(true);
		expect(resetPasswordHandlers(client, "").expired).toBe(true);
	});
});
