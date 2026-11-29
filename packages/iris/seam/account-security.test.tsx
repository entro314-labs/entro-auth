import { passkey } from "@entro314labs/entro-auth-passkey";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";
import {
	emailOTPClient,
	organizationClient,
	twoFactorClient,
} from "@entro314labs/entro-auth/client/plugins";
import {
	emailOTP,
	organization,
	twoFactor,
} from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { useCallback, useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AccountSecurity } from "@/registry/blocks/account-security/account-security";
import type {
	AccountSecurityClient,
	AccountSecurityData,
	AccountSecurityOptions,
	AuthProvider,
} from "../src";
import { accountSecurityHandlers, loadAccountSecurity } from "../src";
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
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};
const safariOnIphone =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";

/** The page an app writes: load, draw, load again after a change. */
function SecurityPage({
	client,
	options = passwordAndSessions,
	providers,
}: {
	client: AccountSecurityClient;
	options?: AccountSecurityOptions;
	providers?: AuthProvider[];
}) {
	const [data, setData] = useState<AccountSecurityData>({});
	const reload = useCallback(() => {
		void loadAccountSecurity(client, options).then(setData);
	}, [client, options]);
	useEffect(reload, [reload]);
	return (
		<AccountSecurity
			{...data}
			{...accountSecurityHandlers(client, { ...options, onChange: reload })}
			providers={providers}
		/>
	);
}

const passwordAndSessions: AccountSecurityOptions = {
	sections: ["password", "sessions"],
};
const deleteAccountOnly: AccountSecurityOptions = {
	sections: ["delete-account"],
};
const twoFactorByPasskey: AccountSecurityOptions = {
	sections: ["two-factor"],
	twoFactorMethods: ["totp", "passkey"],
};

describe("Iris UI AccountSecurity on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("signs another device out and changes the password", async () => {
		const { client, auth } = await getTestInstance(
			{},
			{ disableTestUser: true, clientOptions: { plugins: [cookieJar()] } },
		);
		const { internalAdapter } = await auth.$context;
		const created = await auth.api.signUpEmail({ body: ada });
		const signIn = (password: string, userAgent = "") =>
			client.signIn.email({
				email: ada.email,
				password,
				fetchOptions: { headers: { "user-agent": userAgent } },
			});
		await signIn(ada.password, safariOnIphone);
		await signIn(ada.password);
		const stored = () => internalAdapter.listSessions(created.user.id);
		expect(await stored()).toHaveLength(3);

		const container = await render(<SecurityPage client={client} />);
		await eventually(() =>
			expect(container.querySelectorAll("li")).toHaveLength(3),
		);
		expect(container.textContent).toContain("This device");

		await press(container, "Sign out of Safari on iPhone");
		await eventually(() =>
			expect(container.querySelectorAll("li")).toHaveLength(2),
		);
		expect(await stored()).toHaveLength(2);
		expect(container.textContent).not.toContain("Safari on iPhone");

		await press(container, "Change password");
		await type(
			await field(container, 'input[name="current-password"]'),
			ada.password,
		);
		const next = await field(container, 'input[name="new-password"]');
		await type(next, "A brand new password 9!");
		await submit(next);
		await eventually(() =>
			expect(container.textContent).toContain("Password changed."),
		);
		expect((await signIn(ada.password)).error?.message).toBe(
			"Invalid email or password",
		);
		expect((await signIn("A brand new password 9!")).data?.user.email).toBe(
			ada.email,
		);
	});

	it("starts two-factor by passkey: backup codes first, on only once the passkey is used", async () => {
		const { client, auth } = await getTestInstance(
			{ plugins: [twoFactor(), passkey({ secondFactor: true })] },
			{
				disableTestUser: true,
				clientOptions: {
					plugins: [twoFactorClient(), passkeyClient(), cookieJar()],
				},
			},
		);
		const { adapter } = await auth.$context;
		const created = await auth.api.signUpEmail({ body: ada });
		await adapter.create({
			model: "passkey",
			data: {
				userId: created.user.id,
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
		const twoFactorOn = async () =>
			(await client.getSession()).data?.user.twoFactorEnabled;

		const container = await render(
			<SecurityPage client={client} options={twoFactorByPasskey} />,
		);
		await eventually(() => expect(container.textContent).toContain("Off"));
		await press(container, "Turn on");
		// The account has a passkey, so it is offered beside the app.
		await eventually(() => press(container, "Passkey"));
		const password = await field(container, 'input[name="password"]');
		await type(password, ada.password);
		await submit(password);

		await eventually(() =>
			expect(container.textContent).toContain("Backup codes"),
		);
		// The passkey setup has no address to scan and no code to type.
		expect(container.querySelector("svg[role=img]")).toBeNull();
		expect(
			container.querySelector('input[autocomplete="one-time-code"]'),
		).toBeNull();
		const stored = await adapter.findOne<{ verified: boolean }>({
			model: "twoFactor",
			where: [{ field: "userId", value: created.user.id }],
		});
		expect(stored?.verified).toBe(false);

		await press(container, "Use your passkey");
		// This runtime has no authenticator: the ceremony ends, and says so.
		await eventually(() =>
			expect(alert(container)).toContain("Auth cancelled"),
		);
		// Nothing proved the passkey, so two-factor is still off.
		expect(await twoFactorOn()).toBeFalsy();
		expect(container.textContent).toContain("Off");
	}, 20_000);

	it("shows no backup codes when the account keeps the ones it has", async () => {
		const { client } = await getTestInstance(
			{ plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })] },
			{
				disableTestUser: true,
				clientOptions: { plugins: [twoFactorClient(), cookieJar()] },
			},
		);
		await client.signUp.email(ada);
		// Two-factor is on by sent codes, and an app setup was started and left:
		// its backup codes are the account's.
		await client.twoFactor.enable({ password: ada.password, method: "otp" });
		const left = await client.twoFactor.enable({ password: ada.password });
		expect(left.data).toMatchObject({ method: "totp" });

		// A page that was loaded before all that still offers "Turn on".
		const container = await render(
			<AccountSecurity
				twoFactor={false}
				{...accountSecurityHandlers(client, { sections: ["two-factor"] })}
			/>,
		);
		await press(container, "Turn on");
		const password = await field(container, 'input[name="password"]');
		await type(password, ada.password);
		await submit(password);

		await eventually(() =>
			expect(container.textContent).toContain(
				"The backup codes you already saved still work.",
			),
		);
		// The app is still set up: an address to scan, and no empty field.
		expect(container.querySelector("svg[role=img]")).not.toBeNull();
		expect(container.textContent).not.toContain("Each works once");
	}, 20_000);

	/**
	 * A change the server refuses because the session signed in too long ago
	 * is not lost: the block asks "is it you?" over the page, and makes the
	 * change again once the password is given.
	 */
	it('asks "is it you?" in place when the session signed in too long ago, then makes the change', async () => {
		const { client, auth } = await getTestInstance(
			{
				session: { freshAge: 600 },
				socialProviders: { google: { clientId: "test", clientSecret: "test" } },
			},
			{ disableTestUser: true, clientOptions: { plugins: [cookieJar()] } },
		);
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });
		const { adapter } = await auth.$context;
		const age = () =>
			adapter.updateMany({
				model: "session",
				where: [{ field: "token", operator: "ne", value: "" }],
				update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
			});
		// The page's own client, except that it stays on the page where a
		// browser would leave for the provider.
		const started: unknown[] = [];
		const connecting: AccountSecurityClient = {
			getSession: () => client.getSession(),
			changePassword: (input) => client.changePassword(input),
			listDevices: () => client.listDevices(),
			revokeSession: (input) => client.revokeSession(input),
			revokeOtherSessions: () => client.revokeOtherSessions(),
			listAccounts: () => client.listAccounts(),
			unlinkAccount: (input) => client.unlinkAccount(input),
			renewSession: (input) => client.renewSession(input),
			linkSocial: async (input) => {
				const answer = await client.linkSocial({
					...input,
					disableRedirect: true,
				});
				if (!answer.error) started.push(input);
				return answer;
			},
		};
		const options: AccountSecurityOptions = {
			sections: ["connections"],
			callbackURL: "/account",
			errorCallbackURL: "/account",
		};
		const container = await render(
			<SecurityPage
				client={connecting}
				options={options}
				providers={["Google"]}
			/>,
		);
		await eventually(() =>
			expect(container.textContent).toContain("Not connected"),
		);
		const page = document.body;
		const asked = () => page.textContent?.includes("First, is it you?");

		await age();
		await press(container, "Connect Google");
		await eventually(() => expect(asked()).toBe(true));
		expect(started).toHaveLength(0);

		// A wrong password keeps the question open and says why.
		const password = 'input[name="current-password"]';
		await type(await field(page, password), "not the password");
		await submit(await field(page, password));
		await eventually(() => expect(alert(page)).toBe("Invalid password"));
		expect(started).toHaveLength(0);

		await type(await field(page, password), ada.password);
		await submit(await field(page, password));
		await eventually(() => expect(started).toHaveLength(1));
		expect(started[0]).toEqual({
			provider: "google",
			callbackURL: "/account",
			errorCallbackURL: "/account",
		});
		await eventually(() => expect(asked()).toBe(false));
		expect(alert(container)).toBeUndefined();

		// Given up, the change fails with the server's own words.
		await age();
		await press(container, "Connect Google");
		await eventually(() => expect(asked()).toBe(true));
		await press(page, "Cancel");
		await eventually(() =>
			expect(container.textContent).toContain("Session is not fresh"),
		);
		expect(started).toHaveLength(1);
	});

	/**
	 * An account without a password has nothing to type at "is it you?" but a
	 * code sent to its address: one made with an emailed code here, as one made
	 * through a provider or with a passkey is.
	 */
	it('asks "is it you?" of an account without a password by a code it emails', async () => {
		const codes: { email: string; otp: string }[] = [];
		const { client, auth } = await getTestInstance(
			{
				session: { freshAge: 600 },
				socialProviders: { google: { clientId: "test", clientSecret: "test" } },
				plugins: [
					emailOTP({
						sendVerificationOTP: async ({ email, otp }) => {
							codes.push({ email, otp });
						},
					}),
				],
			},
			{
				disableTestUser: true,
				clientOptions: { plugins: [emailOTPClient(), cookieJar()] },
			},
		);
		await client.emailOtp.sendVerificationOtp({
			email: ada.email,
			type: "sign-in",
		});
		await client.signIn.emailOtp({ email: ada.email, otp: codes[0]!.otp });
		const { adapter } = await auth.$context;
		await adapter.updateMany({
			model: "session",
			where: [{ field: "token", operator: "ne", value: "" }],
			update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
		});
		const started: unknown[] = [];
		const connecting: AccountSecurityClient = {
			getSession: () => client.getSession(),
			changePassword: (input) => client.changePassword(input),
			listDevices: () => client.listDevices(),
			revokeSession: (input) => client.revokeSession(input),
			revokeOtherSessions: () => client.revokeOtherSessions(),
			listAccounts: () => client.listAccounts(),
			unlinkAccount: (input) => client.unlinkAccount(input),
			renewSession: (input) => client.renewSession(input),
			emailOtp: client.emailOtp,
			linkSocial: async (input) => {
				const answer = await client.linkSocial({
					...input,
					disableRedirect: true,
				});
				if (!answer.error) started.push(input);
				return answer;
			},
		};
		const container = await render(
			<SecurityPage
				client={connecting}
				options={{ sections: ["connections"], emailCode: true }}
				providers={["Google"]}
			/>,
		);
		await eventually(() =>
			expect(container.textContent).toContain("Not connected"),
		);
		const page = document.body;

		await press(container, "Connect Google");
		await eventually(() =>
			expect(page.textContent).toContain("First, is it you?"),
		);
		// Nothing is sent until the person asks for it.
		expect(codes).toHaveLength(1);
		expect(page.querySelector(firstDigit)).toBeNull();
		await press(page, "Email me a code");
		await eventually(() => expect(codes).toHaveLength(2));
		expect(codes[1]?.email).toBe(ada.email);

		const wrong = codes[1]!.otp === "000000" ? "111111" : "000000";
		await type(await field(page, firstDigit), wrong);
		await eventually(() => expect(alert(page)).toBeTruthy());
		expect(started).toHaveLength(0);

		await type(await field(page, firstDigit), codes[1]!.otp);
		await eventually(() => expect(started).toHaveLength(1));
		await eventually(() =>
			expect(page.textContent).not.toContain("First, is it you?"),
		);
	}, 20_000);

	it("deletes the account of an organization's only owner after both questions", async () => {
		const { client, auth } = await getTestInstance(
			{
				user: { deleteUser: { enabled: true } },
				plugins: [organization({ confirmSoleOwnerDeletion: true })],
			},
			{
				disableTestUser: true,
				clientOptions: { plugins: [organizationClient(), cookieJar()] },
			},
		);
		const { internalAdapter } = await auth.$context;
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });
		await client.organization.create({
			name: "Analytical Engines",
			slug: "analytical-engines",
		});
		const exists = async () =>
			(await internalAdapter.findUserByEmail(ada.email)) !== null;

		const container = await render(
			<SecurityPage client={client} options={deleteAccountOnly} />,
		);
		const page = document.body;
		const question = () =>
			eventually(() => {
				const dialog = page.querySelector<HTMLElement>('[role="alertdialog"]');
				if (!dialog) throw new Error("No question is open");
				return dialog;
			});

		await press(container, "Delete account");
		const first = await question();
		expect(first.textContent).toContain("Delete your account?");
		await press(first, "Delete account");

		// The server holds it: the organization is named, and nothing is gone.
		await eventually(() =>
			expect(page.textContent).toContain(
				"Leave this organization without an owner?",
			),
		);
		const second = await question();
		expect(second.textContent).toContain("Analytical Engines");
		expect(await exists()).toBe(true);
		const goOn = [...second.querySelectorAll("button")].find(
			(button) => button.textContent === "Delete account anyway",
		);
		expect(goOn?.disabled).toBe(true);

		// Typed, then given up: the next time it is asked, nothing is typed yet.
		await type(await field(second, "input"), "delete my account");
		await eventually(() => expect(goOn?.disabled).toBe(false));
		await press(second, "Cancel");
		await eventually(() =>
			expect(page.querySelector('[role="alertdialog"]')).toBeNull(),
		);
		expect(await exists()).toBe(true);

		await press(container, "Delete account");
		await press(await question(), "Delete account");
		await eventually(() =>
			expect(page.textContent).toContain(
				"Leave this organization without an owner?",
			),
		);
		const again = await question();
		const input = await field(again, "input");
		expect(input.value).toBe("");
		const goOnAgain = [...again.querySelectorAll("button")].find(
			(button) => button.textContent === "Delete account anyway",
		);
		expect(goOnAgain?.disabled).toBe(true);

		await type(input, "delete my account");
		await eventually(() => expect(goOnAgain?.disabled).toBe(false));
		await press(again, "Delete account anyway");

		await eventually(() =>
			expect(container.textContent).toContain("Your account is deleted."),
		);
		expect(await exists()).toBe(false);
	}, 20_000);
});
