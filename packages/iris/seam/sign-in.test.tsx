import { passkey } from "@entro314labs/entro-auth-passkey";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";
import {
	emailOTPClient,
	magicLinkClient,
	twoFactorClient,
} from "@entro314labs/entro-auth/client/plugins";
import {
	emailOTP,
	magicLink,
	twoFactor,
} from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignIn } from "@/registry/blocks/sign-in/sign-in";
import { secondFactorFromRedirect, signInHandlers } from "../src";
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

const ada = {
	email: "ada@example.com",
	name: "Ada Lovelace",
	password: "correct horse battery",
};

/** A server with the emailed code, passwords and a second step. */
async function server() {
	const codes: { email: string; otp: string; type: string }[] = [];
	const secondFactorCodes: string[] = [];
	const links: string[] = [];
	const { client, auth } = await getTestInstance(
		{
			plugins: [
				emailOTP({
					async sendVerificationOTP(message) {
						codes.push(message);
					},
				}),
				magicLink({
					async sendMagicLink({ email }) {
						links.push(email);
					},
				}),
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
					twoFactorClient(),
					passkeyClient(),
					cookieJar(),
				],
			},
		},
	);
	await auth.api.signUpEmail({ body: ada });
	const signedIn = async () => (await client.getSession()).data?.user.email;
	return { client, auth, codes, links, secondFactorCodes, signedIn };
}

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

	/**
	 * A provider or a sign-in link comes back to the page with the second
	 * step owed, and no handler ran on this page to say so: the address does.
	 */
	it("opens on the second step for a sign-in that came back held", async () => {
		const { client, secondFactorCodes, signedIn } = await server();
		await client.signIn.email({ email: ada.email, password: ada.password });
		await client.twoFactor.enable({ password: ada.password });
		await client.signOut();
		// The first step, taken somewhere else: the pending step is all that is left.
		const held = await client.signIn.email({
			email: ada.email,
			password: ada.password,
		});
		expect(held.data).toMatchObject({ twoFactorRedirect: true });
		const owed = secondFactorFromRedirect(
			"https://app.example.com/sign-in?twoFactorRedirect=true&twoFactorMethods=otp",
		);
		expect(owed).toEqual({ secondFactor: ["otp"] });

		const onSignIn = vi.fn();
		const container = await render(
			<SignIn
				{...signInHandlers(client, { methods: ["password"] })}
				resume={owed && { ...owed, method: "Google" }}
				onSignIn={onSignIn}
			/>,
		);
		// No email field: the block is on the code, and has asked for it to be sent.
		expect(container.querySelector('input[type="email"]')).toBeNull();
		await eventually(() => expect(secondFactorCodes).toHaveLength(1));
		await type(await field(container, firstDigit), secondFactorCodes[0]!);
		await eventually(() => expect(onSignIn).toHaveBeenCalledTimes(1));
		expect(onSignIn).toHaveBeenCalledWith(
			{ name: ada.name, email: ada.email },
			"Google",
		);
		expect(await signedIn()).toBe(ada.email);
		// Sent once, though the step was opened by the block and not by a press.
		expect(secondFactorCodes).toHaveLength(1);
	});

	it("sends a sign-in link when that is the only way in, and simulates nothing", async () => {
		const { client, codes, links } = await server();
		const container = await render(
			<SignIn {...signInHandlers(client, { methods: ["magic-link"] })} />,
		);
		expect(container.textContent).not.toContain("passkey");
		expect(container.querySelector("fieldset")).toBeNull();

		const email = await field(container, 'input[type="email"]');
		await type(email, ada.email);
		await submit(email);
		await eventually(() => expect(links).toEqual([ada.email]));
		await eventually(() =>
			expect(container.textContent).toContain(
				`We sent a sign in link to ${ada.email}`,
			),
		);
		// No code was sent, and no code step pretends one was.
		expect(codes).toHaveLength(0);
		expect(container.querySelector(firstDigit)).toBeNull();
	});

	it("keeps the email form beside single sign-on when the link is the emailed way in", async () => {
		const { client, links } = await server();
		const container = await render(
			<SignIn
				{...signInHandlers(client, { methods: ["magic-link", "social"] })}
				providers={["Google"]}
			/>,
		);
		expect(container.querySelector("fieldset")?.textContent).toBe("Google");

		const email = await field(container, 'input[type="email"]');
		await type(email, ada.email);
		await submit(email);
		await eventually(() => expect(links).toEqual([ada.email]));
	});

	it("asks for the passkey of an account whose second step it is, and takes a backup code instead", async () => {
		const { client, auth, signedIn } = await server();
		const { adapter, internalAdapter } = await auth.$context;
		const found = await internalAdapter.findUserByEmail(ada.email);
		const userId = found!.user.id;
		await adapter.create({
			model: "passkey",
			data: {
				userId,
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
		await client.signIn.email({ email: ada.email, password: ada.password });
		const started = await client.twoFactor.enable({
			password: ada.password,
			method: "passkey",
		});
		const setup = started.data;
		const backupCodes =
			(setup && "backupCodes" in setup && setup.backupCodes) || [];
		expect(backupCodes).not.toHaveLength(0);
		// The ceremony that finishes the setup has no authenticator to run on
		// here: the records are set as the server leaves them after it.
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: userId }],
			update: { verified: true },
		});
		await internalAdapter.updateUser(userId, { twoFactorEnabled: true });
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
		await type(await field(container, current), ada.password);
		await submit(await field(container, current));

		// The step with the fewest keystrokes comes first, and it has no field.
		await eventually(() =>
			expect(container.textContent).toContain("Use your passkey"),
		);
		expect(container.querySelector(firstDigit)).toBeNull();
		await press(container, "Use your passkey");
		// This runtime has no authenticator: the ceremony ends, and says so.
		await eventually(() =>
			expect(alert(container)).toContain("Auth cancelled"),
		);
		expect(onSignIn).not.toHaveBeenCalled();
		expect(await signedIn()).toBeUndefined();

		// Without the key, a backup code of the passkey setup is the way in.
		await press(container, "Use a backup code");
		const code = await field(container, firstDigit);
		await type(code, backupCodes[0]!);
		await submit(code);
		await eventually(() => expect(onSignIn).toHaveBeenCalledTimes(1));
		expect(await signedIn()).toBe(ada.email);
		// Three passwords are hashed on the way here.
	}, 20_000);
});
