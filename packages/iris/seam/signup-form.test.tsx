import { emailOTPClient } from "@entro314labs/entro-auth/client/plugins";
import { emailOTP } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignupForm } from "@/registry/blocks/signup-form/signup-form";
import { signUpHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import {
	alert,
	eventually,
	field,
	firstDigit,
	render,
	submit,
	type,
} from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

describe("Iris UI SignupForm on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("creates an account and confirms its address with the emailed code", async () => {
		const codes: { email: string; otp: string; type: string }[] = [];
		const { client, auth } = await getTestInstance(
			{
				emailAndPassword: { enabled: true, requireEmailVerification: true },
				emailVerification: { autoSignInAfterVerification: true },
				plugins: [
					emailOTP({
						sendVerificationOnSignUp: true,
						overrideDefaultEmailVerification: true,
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
		const onSignUp = vi.fn();
		const container = await render(
			<SignupForm
				{...signUpHandlers(client, { confirmEmail: "code" })}
				onSignUp={onSignUp}
			/>,
		);
		// No single sign-on was asked for, so none is offered.
		expect(container.querySelector("fieldset")).toBeNull();

		await type(await field(container, 'input[name="name"]'), ada.name);
		await type(await field(container, 'input[name="email"]'), ada.email);
		const password = await field(container, 'input[name="password"]');
		await type(password, ada.password);
		await submit(password);

		// The account exists, and waits for the code.
		await field(container, firstDigit);
		expect(codes).toHaveLength(1);
		expect((await stored())?.emailVerified).toBe(false);
		expect(onSignUp).not.toHaveBeenCalled();

		const wrong = codes[0]!.otp === "000000" ? "111111" : "000000";
		await type(await field(container, firstDigit), wrong);
		await eventually(() => expect(alert(container)).toContain("Invalid OTP"));

		await type(await field(container, firstDigit), codes[0]!.otp);
		await eventually(() =>
			expect(container.textContent).toContain("Welcome, Ada"),
		);
		expect((await stored())?.emailVerified).toBe(true);
		// The app is told, and the last step no longer offers to wipe the form.
		expect(onSignUp).toHaveBeenCalledWith(
			{ name: ada.name, email: ada.email },
			"Email",
		);
		expect(container.textContent).not.toContain("Start over");
		// With autoSignInAfterVerification, confirming also signs in.
		expect((await client.getSession()).data?.user.email).toBe(ada.email);
	});
});
