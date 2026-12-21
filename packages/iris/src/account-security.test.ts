import { base32 } from "@entro-auth/core/utils/base32";
import { createOTP } from "@entro-auth/core/utils/otp";
import { passkey } from "@entro-auth/passkey";
import { passkeyClient } from "@entro-auth/passkey/client";
import {
	emailOTPClient,
	organizationClient,
	twoFactorClient,
} from "entro-auth/client/plugins";
import { emailOTP, organization, twoFactor } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import type {
	AccountSecurityClient,
	AccountSecurityOptions,
} from "./account-security";
import {
	accountSecurityHandlers,
	loadAccountSecurity,
} from "./account-security";
import { cookieJar } from "./cookie-jar";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};
const chromeOnMac =
	"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const safariOnIphone =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";

/**
 * Ada, signed in on a phone and then, in this client, on a laptop. Signing up
 * opened a session of its own before those, from no browser at all.
 */
async function setup(
	sections: AccountSecurityOptions["sections"],
	twoFactorMethods?: AccountSecurityOptions["twoFactorMethods"],
) {
	const { client, auth } = await getTestInstance(
		{
			// A session is fresh for ten minutes after it signs in.
			session: { freshAge: 600 },
			socialProviders: { google: { clientId: "test", clientSecret: "test" } },
			plugins: [twoFactor(), passkey({ secondFactor: true })],
		},
		{
			disableTestUser: true,
			clientOptions: {
				plugins: [twoFactorClient(), passkeyClient(), cookieJar()],
			},
		},
	);
	await auth.api.signUpEmail({ body: ada });
	const signIn = (userAgent: string, password = ada.password) =>
		client.signIn.email({
			email: ada.email,
			password,
			fetchOptions: { headers: { "user-agent": userAgent } },
		});
	await signIn(safariOnIphone);
	await signIn(chromeOnMac);
	const onChange = vi.fn();
	const onSessionNotFresh = vi.fn();
	/** Makes every session look an hour old, so none is fresh. */
	const age = async () => {
		const { adapter } = await auth.$context;
		await adapter.updateMany({
			model: "session",
			where: [{ field: "token", operator: "ne", value: "" }],
			update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
		});
	};
	const options: AccountSecurityOptions = {
		sections,
		onChange,
		onSessionNotFresh,
		formatDate: () => "today",
		...(twoFactorMethods ? { twoFactorMethods } : {}),
	};
	return {
		client,
		auth,
		signIn,
		onChange,
		onSessionNotFresh,
		age,
		handlers: accountSecurityHandlers(client, options),
		load: () => loadAccountSecurity(client, options),
	};
}

describe("account security", () => {
	it("lists the sessions, marks this one and signs the others out", async () => {
		const { handlers, load, onChange } = await setup(["sessions"]);
		const { sessions = [] } = await load();
		expect(
			sessions.map(({ device, detail, current }) => ({
				device,
				detail,
				current,
			})),
		).toEqual([
			{ device: "Unknown device", detail: "today", current: false },
			{
				device: "Safari on iPhone",
				detail: "127.0.0.1 · today",
				current: false,
			},
			{ device: "Chrome on macOS", detail: "127.0.0.1 · today", current: true },
		]);

		await handlers.onRevokeSession?.(sessions[1]!.id);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect((await load()).sessions).toEqual([sessions[0], sessions[2]]);
	});

	it("lists and signs out by a session's id once this session is no longer fresh, with no token on the page", async () => {
		const { handlers, load, age, auth } = await setup(["sessions"]);
		await age();
		const { sessions = [] } = await load();
		expect(sessions).toHaveLength(3);
		expect(sessions.filter(({ current }) => current)).toHaveLength(1);

		const { adapter } = await auth.$context;
		const tokens = (
			await adapter.findMany<{ token: string }>({ model: "session" })
		).map(({ token }) => token);
		for (const { id } of sessions) expect(tokens).not.toContain(id);

		const other = sessions.find(({ current }) => !current);
		await handlers.onRevokeSession?.(other?.id ?? "");
		expect((await load()).sessions).toHaveLength(2);
	});

	it("tells the app when a change needs a session that signed in recently, and still shows why", async () => {
		const { handlers, age, onSessionNotFresh } = await setup(["connections"]);
		await handlers.onConnect?.("Google");
		expect(onSessionNotFresh).not.toHaveBeenCalled();

		await age();
		await expect(handlers.onConnect?.("Google")).rejects.toThrow(
			"Session is not fresh",
		);
		expect(onSessionNotFresh).toHaveBeenCalledOnce();
	});

	it("names a session with the app's own words when it is told how", async () => {
		const { client } = await setup(["sessions"]);

		const { sessions = [] } = await loadAccountSecurity(client, {
			sections: ["sessions"],
			formatDevice: ({ browser, system }) =>
				browser && system
					? `${browser} σε ${system}`
					: (browser ?? system ?? "Άγνωστη συσκευή"),
		});

		expect(sessions.map((session) => session.device)).toEqual([
			"Άγνωστη συσκευή",
			"Safari σε iPhone",
			"Chrome σε macOS",
		]);
	});

	it("signs every other device out at once", async () => {
		const { handlers, load } = await setup(["sessions"]);
		await handlers.onRevokeOtherSessions?.();
		const { sessions = [] } = await load();
		expect(sessions.map((session) => session.device)).toEqual([
			"Chrome on macOS",
		]);
		expect(sessions[0]?.current).toBe(true);
	});

	it("changes the password", async () => {
		const { handlers, signIn, onChange } = await setup(["password"]);
		await expect(
			handlers.onChangePassword?.("not the password", "a brand new password"),
		).rejects.toThrow("Invalid password");
		expect(onChange).not.toHaveBeenCalled();

		await handlers.onChangePassword?.(ada.password, "a brand new password");
		expect(onChange).toHaveBeenCalledTimes(1);
		expect((await signIn(chromeOnMac)).error?.message).toBe(
			"Invalid email or password",
		);
		const again = await signIn(chromeOnMac, "a brand new password");
		expect(again.data?.user.email).toBe(ada.email);
	});

	it("turns two-factor on with the first code from the app, and off", async () => {
		const { handlers, load } = await setup(["two-factor"]);
		expect((await load()).twoFactor).toBe(false);
		await expect(
			handlers.onEnableTwoFactor?.("not the password", "totp"),
		).rejects.toThrow("Invalid password");

		const setupAnswer = await handlers.onEnableTwoFactor?.(
			ada.password,
			"totp",
		);
		expect(setupAnswer?.backupCodes).not.toHaveLength(0);
		// Not on yet: the first code is what turns it on.
		expect((await load()).twoFactor).toBe(false);
		await expect(
			handlers.onConfirmTwoFactor?.("000000", "totp"),
		).rejects.toThrow();

		const key =
			new URL(setupAnswer?.uri ?? "").searchParams.get("secret") ?? "";
		const secret = new TextDecoder().decode(base32.decode(key));
		await handlers.onConfirmTwoFactor?.(await createOTP(secret).totp(), "totp");
		expect((await load()).twoFactor).toBe(true);

		await handlers.onDisableTwoFactor?.(ada.password);
		expect((await load()).twoFactor).toBe(false);
	});

	it("starts two-factor by passkey, which stays off until the passkey is used", async () => {
		const { auth, handlers, load, onChange } = await setup(
			["two-factor"],
			["totp", "passkey"],
		);
		// Not offered to an account without a passkey, and refused if asked for.
		expect((await load()).twoFactorMethods).toEqual(["totp"]);
		await expect(
			handlers.onEnableTwoFactor?.(ada.password, "passkey"),
		).rejects.toThrow("Register a passkey");

		const { adapter, internalAdapter } = await auth.$context;
		const stored = await internalAdapter.findUserByEmail(ada.email);
		await adapter.create({
			model: "passkey",
			data: {
				userId: stored!.user.id,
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
		expect((await load()).twoFactorMethods).toEqual(["totp", "passkey"]);

		const setupAnswer = await handlers.onEnableTwoFactor?.(
			ada.password,
			"passkey",
		);
		expect(setupAnswer?.uri).toBeUndefined();
		expect(setupAnswer?.backupCodes).not.toHaveLength(0);
		// No authenticator in the test runtime: the ceremony is reported cancelled.
		await expect(handlers.onConfirmTwoFactor?.("", "passkey")).rejects.toThrow(
			"Auth cancelled",
		);
		expect(onChange).not.toHaveBeenCalled();
		expect((await load()).twoFactor).toBe(false);
	});

	it("confirms two-factor by passkey with the passkey's own call", async () => {
		const calls: unknown[] = [];
		const done = async () => ({ data: {}, error: null });
		const client = {
			twoFactor: {
				enable: async (input: unknown) => {
					calls.push(input);
					return { data: { backupCodes: ["one", "two"] }, error: null };
				},
				verifyTotp: async () => {
					calls.push("totp");
					return done();
				},
				disable: done,
			},
			passkey: {
				verifySecondFactor: async () => {
					calls.push("passkey");
					return done();
				},
			},
		} as unknown as AccountSecurityClient;
		const onChange = vi.fn();
		const handlers = accountSecurityHandlers(client, {
			sections: ["two-factor"],
			onChange,
		});
		expect(await handlers.onEnableTwoFactor?.("secret", "passkey")).toEqual({
			backupCodes: ["one", "two"],
		});
		await handlers.onConfirmTwoFactor?.("", "passkey");
		expect(calls).toEqual([
			{ password: "secret", method: "passkey" },
			"passkey",
		]);
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it("lists passkeys, and throws when the ceremony does not complete", async () => {
		const { handlers, load, onChange } = await setup(["passkeys"]);
		expect((await load()).passkeys).toEqual([]);
		// No authenticator in the test runtime.
		await expect(handlers.onAddPasskey?.()).rejects.toThrow();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("lists the providers connected, not the password, and disconnects one", async () => {
		const { auth, handlers, load, onChange } = await setup(["connections"]);
		expect((await load()).connections).toEqual([]);
		await expect(handlers.onConnect?.("Google")).resolves.toBeUndefined();
		await expect(handlers.onDisconnect?.("Google")).rejects.toThrow(
			"Google is not connected.",
		);

		const { internalAdapter } = await auth.$context;
		const stored = await internalAdapter.findUserByEmail(ada.email);
		await internalAdapter.createAccount({
			userId: stored!.user.id,
			providerId: "google",
			accountId: "google-user-1",
		});
		expect((await load()).connections).toEqual([{ provider: "Google" }]);

		await handlers.onDisconnect?.("Google");
		expect(onChange).toHaveBeenCalledTimes(1);
		expect((await load()).connections).toEqual([]);
	});

	it('loads and returns only the sections named, and how the account answers "is it you?"', async () => {
		const { handlers, load } = await setup(["password"]);
		expect(await load()).toEqual({ identityWays: ["password"] });
		expect(Object.keys(handlers)).toEqual([
			"onConfirmIdentity",
			"onChangePassword",
		]);
	});

	it("sends a provider that refused the connection back to the address named", async () => {
		const sent: unknown[] = [];
		const client = {
			linkSocial: async (input: unknown) => {
				sent.push(input);
				return { data: {}, error: null };
			},
		} as unknown as AccountSecurityClient;
		const handlers = accountSecurityHandlers(client, {
			sections: ["connections"],
			callbackURL: "/account",
			errorCallbackURL: "/account?connecting=failed",
		});
		await handlers.onConnect?.("Google");
		expect(sent).toEqual([
			{
				provider: "google",
				callbackURL: "/account",
				errorCallbackURL: "/account?connecting=failed",
			},
		]);
	});

	/**
	 * Without `onSessionNotFresh` the refusal is named for the block, which
	 * asks "is it you?" in place and makes the change again.
	 */
	it("names the refusal of a stale session, and makes the session fresh with the password", async () => {
		const { client, age } = await setup(["connections"]);
		const options: AccountSecurityOptions = { sections: ["connections"] };
		const handlers = accountSecurityHandlers(client, options);
		expect((await loadAccountSecurity(client, options)).identityWays).toEqual([
			"password",
		]);

		await age();
		const refused = await handlers.onConnect?.("Google").then(
			() => null,
			(error: unknown) => error,
		);
		expect(refused).toMatchObject({
			name: "IdentityRequired",
			message: "Session is not fresh",
		});

		await expect(
			handlers.onConfirmIdentity?.("password", "not the password"),
		).rejects.toThrow("Invalid password");
		await expect(handlers.onConnect?.("Google")).rejects.toMatchObject({
			name: "IdentityRequired",
		});

		await handlers.onConfirmIdentity?.("password", ada.password);
		await expect(handlers.onConnect?.("Google")).resolves.toBeUndefined();
	});

	/**
	 * An account with no password (made with an emailed code here, as one made
	 * through a provider or with a passkey is) has nothing to type but a code
	 * sent to its address.
	 */
	it("makes the session of an account without a password fresh with a code emailed to its address", async () => {
		const sent: { email: string; otp: string }[] = [];
		const { client, auth } = await getTestInstance(
			{
				session: { freshAge: 600 },
				socialProviders: { google: { clientId: "test", clientSecret: "test" } },
				plugins: [
					emailOTP({
						sendVerificationOTP: async ({ email, otp }) => {
							sent.push({ email, otp });
						},
					}),
				],
			},
			{
				disableTestUser: true,
				clientOptions: { plugins: [emailOTPClient(), cookieJar()] },
			},
		);
		const codeFor = (email: string) =>
			sent.findLast((entry) => entry.email === email)?.otp ?? "";
		await client.emailOtp.sendVerificationOtp({
			email: ada.email,
			type: "sign-in",
		});
		await client.signIn.emailOtp({ email: ada.email, otp: codeFor(ada.email) });
		const { adapter } = await auth.$context;
		await adapter.updateMany({
			model: "session",
			where: [{ field: "token", operator: "ne", value: "" }],
			update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
		});

		const options: AccountSecurityOptions = {
			sections: ["connections"],
			emailCode: true,
		};
		const handlers = accountSecurityHandlers(client, options);
		expect((await loadAccountSecurity(client, options)).identityWays).toEqual([
			"email-code",
		]);
		// Without the option the account has no way to answer, as before.
		expect(
			(await loadAccountSecurity(client, { sections: ["connections"] }))
				.identityWays,
		).toEqual([]);
		await expect(handlers.onConnect?.("Google")).rejects.toMatchObject({
			name: "IdentityRequired",
		});

		const before = sent.length;
		await handlers.onSendIdentityCode?.();
		expect(sent).toHaveLength(before + 1);
		expect(sent.at(-1)?.email).toBe(ada.email);

		const wrong = codeFor(ada.email) === "000000" ? "111111" : "000000";
		await expect(
			handlers.onConfirmIdentity?.("email-code", wrong),
		).rejects.toThrow();
		await expect(handlers.onConnect?.("Google")).rejects.toMatchObject({
			name: "IdentityRequired",
		});

		await handlers.onConfirmIdentity?.("email-code", codeFor(ada.email));
		await expect(handlers.onConnect?.("Google")).resolves.toBeUndefined();
	});

	it("offers the emailed code beside the password, and to no account with two-factor on", async () => {
		const { client } = await setup(["connections"]);
		expect(
			(
				await loadAccountSecurity(client, {
					sections: ["connections"],
					emailCode: true,
				})
			).identityWays,
		).toEqual(["password", "email-code"]);
		expect(
			accountSecurityHandlers(client, { sections: ["connections"] })
				.onSendIdentityCode,
		).toBeUndefined();
	});

	it("names the refusal when a stale session removes a passkey, and removes it once the password is given", async () => {
		const { client, auth, age } = await setup(["passkeys"]);
		const options: AccountSecurityOptions = { sections: ["passkeys"] };
		const handlers = accountSecurityHandlers(client, options);
		const { adapter } = await auth.$context;
		const user = (await client.getSession()).data?.user;
		const held = await adapter.create<{ id: string }>({
			model: "passkey",
			data: {
				userId: user?.id,
				name: "This laptop",
				publicKey: "public-key",
				credentialID: "credential-id",
				counter: 0,
				deviceType: "multiDevice",
				backedUp: true,
				createdAt: new Date(),
			},
		});
		const listed = async () =>
			(await loadAccountSecurity(client, options)).passkeys?.map(
				(entry) => entry.id,
			);
		expect(await listed()).toEqual([held.id]);

		await age();
		await expect(handlers.onRemovePasskey?.(held.id)).rejects.toMatchObject({
			name: "IdentityRequired",
		});
		expect(await listed()).toEqual([held.id]);

		await handlers.onConfirmIdentity?.("password", ada.password);
		await handlers.onRemovePasskey?.(held.id);
		expect(await listed()).toEqual([]);
	});

	it("has an account with two-factor on prove it by its second step, not its password", async () => {
		const {
			client,
			age,
			handlers: setupHandlers,
		} = await setup(["two-factor"]);
		const started = await setupHandlers.onEnableTwoFactor?.(
			ada.password,
			"totp",
		);
		const key = new URL(started?.uri ?? "").searchParams.get("secret") ?? "";
		const otp = createOTP(new TextDecoder().decode(base32.decode(key)));
		// Each TOTP time step verifies only once, so every right code comes from
		// the next step. The previous, current and next steps are accepted, so
		// starting at the current one leaves both codes valid across a step change.
		let step = Math.floor(Date.now() / 30_000);
		const code = () => otp.hotp(step++);
		await setupHandlers.onConfirmTwoFactor?.(await code(), "totp");

		const options: AccountSecurityOptions = { sections: ["connections"] };
		const handlers = accountSecurityHandlers(client, options);
		expect((await loadAccountSecurity(client, options)).identityWays).toEqual([
			"totp",
			"backup-code",
		]);

		await age();
		await expect(handlers.onConnect?.("Google")).rejects.toMatchObject({
			name: "IdentityRequired",
		});
		// The server takes no password for an account with two-factor on.
		await expect(
			handlers.onConfirmIdentity?.("password", ada.password),
		).rejects.toThrow();
		await expect(
			handlers.onConfirmIdentity?.("totp", "000000"),
		).rejects.toThrow();
		await expect(handlers.onConnect?.("Google")).rejects.toMatchObject({
			name: "IdentityRequired",
		});

		await handlers.onConfirmIdentity?.("totp", await code());
		await expect(handlers.onConnect?.("Google")).resolves.toBeUndefined();

		await age();
		await handlers.onConfirmIdentity?.(
			"backup-code",
			started?.backupCodes[0] ?? "",
		);
		await expect(handlers.onConnect?.("Google")).resolves.toBeUndefined();
	});

	it("offers a passkey first to an account with two-factor on that has one, and no way to an account without a password", async () => {
		const calls: string[] = [];
		const account = (input: {
			twoFactorEnabled: boolean;
			passkeys: number;
			providers: string[];
		}) =>
			({
				getSession: async () => ({
					data: {
						user: { id: "u1", twoFactorEnabled: input.twoFactorEnabled },
					},
					error: null,
				}),
				listAccounts: async () => ({
					data: input.providers.map((providerId) => ({
						id: providerId,
						providerId,
					})),
					error: null,
				}),
				passkey: {
					listUserPasskeys: async () => ({
						data: Array.from({ length: input.passkeys }, (_, index) => ({
							id: `pk${index}`,
							createdAt: new Date(),
						})),
						error: null,
					}),
					verifySecondFactor: async () => {
						calls.push("passkey");
						return { data: {}, error: null };
					},
				},
			}) as unknown as AccountSecurityClient;
		const ways = async (
			client: AccountSecurityClient,
			twoFactorMethods?: AccountSecurityOptions["twoFactorMethods"],
		) =>
			(
				await loadAccountSecurity(client, {
					sections: ["connections"],
					...(twoFactorMethods ? { twoFactorMethods } : {}),
				})
			).identityWays;

		const byPasskey = account({
			twoFactorEnabled: true,
			passkeys: 1,
			providers: ["credential"],
		});
		expect(await ways(byPasskey, ["totp", "passkey"])).toEqual([
			"passkey",
			"totp",
			"backup-code",
		]);
		expect(await ways(byPasskey, ["passkey"])).toEqual([
			"passkey",
			"backup-code",
		]);
		// Told that the account set up a passkey and no app, it offers no app.
		const told = (answer: { data: { methods: string[] } | null }) =>
			({
				...byPasskey,
				twoFactor: { listMethods: async () => ({ ...answer, error: null }) },
			}) as unknown as AccountSecurityClient;
		expect(
			await ways(told({ data: { methods: ["passkey"] } }), ["totp", "passkey"]),
		).toEqual(["passkey", "backup-code"]);
		expect(
			await ways(told({ data: { methods: ["totp", "passkey"] } }), [
				"totp",
				"passkey",
			]),
		).toEqual(["passkey", "totp", "backup-code"]);
		// A server that does not have the answer yet: as before.
		expect(await ways(told({ data: null }), ["totp", "passkey"])).toEqual([
			"passkey",
			"totp",
			"backup-code",
		]);
		// Made through a provider: no password, and no second step to take.
		expect(
			await ways(
				account({
					twoFactorEnabled: false,
					passkeys: 0,
					providers: ["google"],
				}),
			),
		).toEqual([]);

		await accountSecurityHandlers(byPasskey, {
			sections: ["connections"],
		}).onConfirmIdentity?.("passkey", "");
		expect(calls).toEqual(["passkey"]);
	});

	it("names the client plugin a section is missing", () => {
		const client = {} as AccountSecurityClient;
		expect(() =>
			accountSecurityHandlers(client, { sections: ["two-factor"] }),
		).toThrow("Add twoFactorClient() to the auth client's plugins.");
		expect(() =>
			accountSecurityHandlers(client, { sections: ["passkeys"] }),
		).toThrow("Add passkeyClient() to the auth client's plugins.");
	});
});

/**
 * Ada again, on a server with organizations, where deleting the account of an
 * organization's only owner is held until it is accepted.
 */
async function setupWithOrganizations(
	server: { confirmByEmail?: boolean } = {},
) {
	const mailed: string[] = [];
	const { client, auth } = await getTestInstance(
		{
			session: { freshAge: 600 },
			user: {
				deleteUser: {
					enabled: true,
					...(server.confirmByEmail
						? {
								async sendDeleteAccountVerification({ url }) {
									mailed.push(url);
								},
							}
						: {}),
				},
			},
			plugins: [organization({ confirmSoleOwnerDeletion: true })],
		},
		{
			disableTestUser: true,
			clientOptions: { plugins: [organizationClient(), cookieJar()] },
		},
	);
	await auth.api.signUpEmail({ body: ada });
	await client.signIn.email({ email: ada.email, password: ada.password });
	const onAccountDeleted = vi.fn();
	const handlers = accountSecurityHandlers(client, {
		sections: ["delete-account"],
		onAccountDeleted,
		deletedCallbackURL: "/goodbye",
	});
	const exists = async () =>
		(await (await auth.$context).internalAdapter.findUserByEmail(ada.email)) !==
		null;
	return { client, auth, handlers, onAccountDeleted, exists, mailed };
}

describe("deleting the account", () => {
	it("deletes it and says so, for an account that owns nothing alone", async () => {
		const { handlers, onAccountDeleted, exists } =
			await setupWithOrganizations();

		expect(await handlers.onDeleteAccount?.()).toBeUndefined();

		expect(onAccountDeleted).toHaveBeenCalledOnce();
		expect(await exists()).toBe(false);
	});

	it("asks first when organizations would be left without an owner, and deletes once they are accepted", async () => {
		const { client, handlers, onAccountDeleted, exists } =
			await setupWithOrganizations();
		const created = await client.organization.create({
			name: "Analytical Engines",
			slug: "analytical-engines",
		});

		const asked = await handlers.onDeleteAccount?.();
		expect(asked).toEqual({
			soleOwnerOf: [{ id: created.data?.id, name: "Analytical Engines" }],
		});
		expect(await exists()).toBe(true);
		expect(onAccountDeleted).not.toHaveBeenCalled();

		expect(
			await handlers.onDeleteAccount?.([created.data?.id ?? ""]),
		).toBeUndefined();
		expect(await exists()).toBe(false);
		expect(onAccountDeleted).toHaveBeenCalledOnce();
	});

	it("answers that a link was sent, where the server confirms a deletion by email", async () => {
		const { handlers, onAccountDeleted, exists, mailed } =
			await setupWithOrganizations({ confirmByEmail: true });

		expect(await handlers.onDeleteAccount?.()).toEqual({
			confirmByEmail: true,
		});

		expect(mailed[0]).toContain(encodeURIComponent("/goodbye"));
		expect(await exists()).toBe(true);
		expect(onAccountDeleted).not.toHaveBeenCalled();
	});

	it("asks who it is when the session signed in too long ago", async () => {
		const { auth, handlers, exists } = await setupWithOrganizations();
		const { adapter } = await auth.$context;
		await adapter.updateMany({
			model: "session",
			where: [{ field: "token", operator: "ne", value: "" }],
			update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
		});

		await expect(handlers.onDeleteAccount?.()).rejects.toMatchObject({
			name: "IdentityRequired",
		});
		expect(await exists()).toBe(true);
	});
});
