import { emailOTPClient, twoFactorClient } from "entro-auth/client/plugins";
import { emailOTP, twoFactor } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { MotionGlobalConfig } from "motion/react";
import type { ReactElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignIn } from "@/registry/blocks/sign-in/sign-in";
import { signInHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
MotionGlobalConfig.skipAnimations = true;

const ada = {
	email: "ada@example.com",
	name: "Ada Lovelace",
	password: "correct horse battery",
};

/** A server with the emailed code, passwords and a second step. */
async function server() {
	const codes: { email: string; otp: string; type: string }[] = [];
	const secondFactorCodes: string[] = [];
	const { client, auth } = await getTestInstance(
		{
			plugins: [
				emailOTP({
					async sendVerificationOTP(message) {
						codes.push(message);
					},
				}),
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
				plugins: [emailOTPClient(), twoFactorClient(), cookieJar()],
			},
		},
	);
	await auth.api.signUpEmail({ body: ada });
	const signedIn = async () => (await client.getSession()).data?.user.email;
	return { client, codes, secondFactorCodes, signedIn };
}

/** Renders into the page and hands back what a person would look through. */
async function render(element: ReactElement) {
	const container = document.body.appendChild(document.createElement("div"));
	const root = createRoot(container);
	await act(async () => {
		root.render(element);
	});
	return container;
}

/**
 * Waits until the check stops throwing. React applies the updates of an `act`
 * when it ends, so each look is its own `act`. Checking a password takes the
 * server most of a second, hence the long deadline.
 */
async function eventually<Found>(check: () => Found): Promise<Found> {
	const deadline = Date.now() + 5000;
	for (;;) {
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 20));
		});
		try {
			return check();
		} catch (error) {
			if (Date.now() > deadline) throw error;
		}
	}
}

/** The field a selector finds, once the step that holds it has opened. */
function field(container: HTMLElement, selector: string) {
	return eventually(() => {
		const input = container.querySelector<HTMLInputElement>(selector);
		if (!input) throw new Error(`No field matches ${selector}`);
		return input;
	});
}

/** Types into a field the way a person does, so React sees the change. */
async function type(input: HTMLInputElement, value: string) {
	const setValue = Object.getOwnPropertyDescriptor(
		HTMLInputElement.prototype,
		"value",
	)?.set;
	await act(async () => {
		setValue?.call(input, value);
		input.dispatchEvent(new Event("input", { bubbles: true }));
	});
}

async function submit(input: HTMLInputElement) {
	await act(async () => {
		input.form?.requestSubmit();
	});
}

async function press(container: HTMLElement, name: string) {
	const button = [...container.querySelectorAll("button")].find(
		(candidate) => candidate.textContent === name,
	);
	if (!button) throw new Error(`No button reads ${name}`);
	await act(async () => {
		button.click();
	});
}

const firstDigit = 'input[autocomplete="one-time-code"]';
const alert = (container: HTMLElement) =>
	container.querySelector('[role="alert"]')?.textContent;

describe("Iris UI SignIn on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("signs in with the code the server sent", async () => {
		const { client, codes, signedIn } = await server();
		const onSignIn = vi.fn();
		const container = await render(
			<SignIn
				{...signInHandlers(client, { methods: ["email-code"] })}
				onSignIn={onSignIn}
			/>,
		);
		// Only the method named is offered: nothing is simulated beside it.
		expect(container.textContent).not.toContain("passkey");
		expect(container.querySelector("fieldset")).toBeNull();

		const email = await field(container, 'input[type="email"]');
		await type(email, ada.email);
		await submit(email);
		await eventually(() => expect(codes).toHaveLength(1));
		expect(codes[0]).toMatchObject({ email: ada.email, type: "sign-in" });

		// A wrong code first: the server's refusal is what the block shows.
		const wrong = codes[0]!.otp === "000000" ? "111111" : "000000";
		await type(await field(container, firstDigit), wrong);
		await eventually(() => expect(alert(container)).toContain("Invalid OTP"));
		expect(onSignIn).not.toHaveBeenCalled();

		await type(await field(container, firstDigit), codes[0]!.otp);
		await eventually(() => expect(onSignIn).toHaveBeenCalledTimes(1));
		expect(onSignIn).toHaveBeenCalledWith(
			{ name: ada.name, email: ada.email },
			"Email code",
		);
		expect(await signedIn()).toBe(ada.email);
	});

	it("signs in with a password and the second step the account asks for", async () => {
		const { client, secondFactorCodes, signedIn } = await server();
		await client.signIn.email({ email: ada.email, password: ada.password });
		await client.twoFactor.enable({ password: ada.password });
		await client.signOut();
		const onSignIn = vi.fn();
		const container = await render(
			<SignIn
				{...signInHandlers(client, { methods: ["password"] })}
				onSignIn={onSignIn}
			/>,
		);

		const email = await field(container, 'input[type="email"]');
		await type(email, ada.email);
		await submit(email);

		const current = 'input[autocomplete="current-password"]';
		await type(await field(container, current), "not the password");
		await submit(await field(container, current));
		await eventually(() =>
			expect(alert(container)).toContain("Invalid email or password"),
		);

		await type(await field(container, current), ada.password);
		await submit(await field(container, current));
		// The password was right, and the account wants one more step.
		await field(container, firstDigit);
		expect(onSignIn).not.toHaveBeenCalled();
		expect(await signedIn()).toBeUndefined();

		await press(container, "Send me a code");
		await eventually(() => expect(secondFactorCodes).toHaveLength(1));
		await type(await field(container, firstDigit), secondFactorCodes[0]!);
		await eventually(() => expect(onSignIn).toHaveBeenCalledTimes(1));
		expect(onSignIn).toHaveBeenCalledWith(
			{ name: ada.name, email: ada.email },
			"Password",
		);
		expect(await signedIn()).toBe(ada.email);
	});
});
