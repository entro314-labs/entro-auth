import { emailOTPClient } from "@entro314labs/entro-auth/client/plugins";
import { emailOTP } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginCentered } from "@/registry/blocks/login-centered/login-centered";
import { signInHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import {
	alert,
	eventually,
	field,
	firstDigit,
	press,
	render,
	submit,
	type,
} from "./dom";

describe("Iris UI LoginCentered on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("signs a new address up with the emailed code", async () => {
		const codes: { email: string; otp: string; type: string }[] = [];
		const { client, auth } = await getTestInstance(
			{
				plugins: [
					emailOTP({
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
		const onSignIn = vi.fn();
		const container = await render(
			<LoginCentered
				{...signInHandlers(client, { methods: ["email-code"] })}
				onSignIn={onSignIn}
			/>,
		);
		// Only the emailed code was named: no passkey, no providers, nothing simulated.
		expect(container.textContent).not.toContain("passkey");
		expect(container.querySelector("fieldset")).toBeNull();
		expect(container.textContent).toContain("Continue with email");

		await press(container, "Sign up");
		const email = await field(container, 'input[type="email"]');
		await type(email, "grace@example.com");
		await submit(email);
		await eventually(() => expect(codes).toHaveLength(1));
		expect(
			await internalAdapter.findUserByEmail("grace@example.com"),
		).toBeNull();

		const wrong = codes[0]!.otp === "000000" ? "111111" : "000000";
		await type(await field(container, firstDigit), wrong);
		await eventually(() => expect(alert(container)).toContain("Invalid OTP"));

		await type(await field(container, firstDigit), codes[0]!.otp);
		await eventually(() =>
			expect(onSignIn).toHaveBeenCalledWith(
				"grace@example.com",
				"Email code",
				"sign-up",
			),
		);
		expect(
			(await internalAdapter.findUserByEmail("grace@example.com"))?.user.email,
		).toBe("grace@example.com");
		expect((await client.getSession()).data?.user.email).toBe(
			"grace@example.com",
		);
	});
});
