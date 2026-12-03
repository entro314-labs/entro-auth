import { passkey } from "@entro314labs/entro-auth-passkey";
import type { PasskeyCeremony } from "@entro314labs/entro-auth-passkey/client";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";
import { emailOTPClient } from "@entro314labs/entro-auth/client/plugins";
import { emailOTP } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignupForm } from "@/registry/blocks/signup-form/signup-form";
import { createAuthenticator } from "../../passkey/test/webauthn";
import { signUpHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import {
	alert,
	cleanup,
	eventually,
	field,
	firstDigit,
	press,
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
	afterEach(cleanup);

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

	it("offers the product-updates choice and the terms sentence unless told not to", async () => {
		const offered = await render(<SignupForm onSubmit={vi.fn()} />);
		expect(offered.querySelector('[role="checkbox"]')).not.toBeNull();
		expect(offered.textContent).toContain("By creating an account");
		expect(
			offered.querySelector('button[aria-label="Show password"]'),
		).not.toBeNull();
		document.body.replaceChildren();

		const onSubmit = vi.fn();
		const container = await render(
			<SignupForm
				onSubmit={onSubmit}
				productUpdatesChoice={false}
				terms={false}
				labels={{ showPassword: "Reveal" }}
			/>,
		);

		expect(container.querySelector('[role="checkbox"]')).toBeNull();
		expect(container.textContent).not.toContain("By creating an account");
		// The toggle of the password field carries the app's word.
		expect(
			container.querySelector('button[aria-label="Reveal"]'),
		).not.toBeNull();

		await type(await field(container, 'input[name="name"]'), ada.name);
		await type(await field(container, 'input[name="email"]'), ada.email);
		const password = await field(container, 'input[name="password"]');
		await type(password, ada.password);
		await submit(password);

		await eventually(() =>
			expect(onSubmit).toHaveBeenCalledWith({
				name: ada.name,
				email: ada.email,
				password: ada.password,
				productUpdates: false,
			}),
		);
		// The last step has no row for a choice that was not offered.
		await eventually(() =>
			expect(container.textContent).toContain("Welcome, Ada"),
		);
		expect(container.textContent).not.toContain("Product updates");
	});

	describe("with a passkey in place of a password", () => {
		const ORIGIN = "http://localhost:3000";

		/** The block on a server where a code makes the account, up to its passkey step. */
		async function reachPasskeyStep() {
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
					plugins: [
						emailOTP({
							async sendVerificationOTP(message) {
								codes.push(message);
							},
						}),
						passkey(),
					],
				},
				{
					disableTestUser: true,
					clientOptions: {
						plugins: [
							emailOTPClient(),
							passkeyClient({ ceremony }),
							cookieJar(),
						],
					},
				},
			);
			const { internalAdapter, adapter } = await auth.$context;
			const stored = async () =>
				(await internalAdapter.findUserByEmail(ada.email))?.user;
			const passkeys = () => adapter.findMany({ model: "passkey" });
			const onSignUp = vi.fn();
			const container = await render(
				<SignupForm
					credential="passkey"
					{...signUpHandlers(client, { credential: "passkey" })}
					onSignUp={onSignUp}
				/>,
			);
			// The form asks for no password.
			expect(container.querySelector('input[name="password"]')).toBeNull();
			await type(await field(container, 'input[name="name"]'), ada.name);
			const email = await field(container, 'input[name="email"]');
			await type(email, ada.email);
			await submit(email);

			// A code went out, and nothing exists until it is typed.
			const digit = await field(container, firstDigit);
			expect(codes).toMatchObject([{ email: ada.email, type: "sign-in" }]);
			expect(await stored()).toBeUndefined();
			await type(digit, codes[0]!.otp);
			await eventually(() =>
				expect(container.textContent).toContain("Add a passkey"),
			);
			// The account is there and signed in. The app is told after this step.
			expect(await stored()).toMatchObject({
				name: ada.name,
				emailVerified: true,
			});
			expect((await client.getSession()).data?.user.email).toBe(ada.email);
			expect(onSignUp).not.toHaveBeenCalled();
			return { container, onSignUp, passkeys };
		}

		it("makes the account with the emailed code, then a passkey from the button", async () => {
			const { container, onSignUp, passkeys } = await reachPasskeyStep();

			await press(container, "Create a passkey");
			await eventually(() =>
				expect(container.textContent).toContain("Welcome, Ada"),
			);
			expect(await passkeys()).toHaveLength(1);
			expect(onSignUp).toHaveBeenCalledWith(
				{ name: ada.name, email: ada.email },
				"Email",
			);
			expect(container.textContent).toContain("PasskeyAdded");
		});

		it("goes on without one when the person leaves it for later", async () => {
			const { container, onSignUp, passkeys } = await reachPasskeyStep();

			await press(container, "Not now");
			await eventually(() =>
				expect(container.textContent).toContain("Welcome, Ada"),
			);
			expect(await passkeys()).toHaveLength(0);
			expect(onSignUp).toHaveBeenCalledWith(
				{ name: ada.name, email: ada.email },
				"Email",
			);
			expect(container.textContent).toContain("PasskeyNot added");
		});
	});
});
