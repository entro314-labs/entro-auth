import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it } from "vitest";
import { ResetPassword } from "@/registry/blocks/reset-password/reset-password";
import { resetPasswordHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { eventually, field, render, submit, type } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

describe("Iris UI ResetPassword on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("changes the password with the token of the reset email", async () => {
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
		await client.requestPasswordReset({ email: ada.email });
		const container = await render(
			<ResetPassword {...resetPasswordHandlers(client, resets[0])} />,
		);

		const password = await field(container, 'input[name="password"]');
		await type(password, "A brand new password 9!");
		await submit(password);
		await eventually(() =>
			expect(container.textContent).toContain("Password changed"),
		);

		const signedIn = await client.signIn.email({
			email: ada.email,
			password: "A brand new password 9!",
		});
		expect(signedIn.data?.user.email).toBe(ada.email);
	});

	it("says so when the link carries no token", async () => {
		const { client } = await getTestInstance();
		const container = await render(
			<ResetPassword {...resetPasswordHandlers(client, null)} />,
		);
		expect(container.textContent).toContain("This link has expired");
		expect(container.querySelector("input")).toBeNull();
	});
});
