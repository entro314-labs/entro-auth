import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { passkey } from "@entro314labs/entro-auth-passkey";
import { passkeyClient } from "@entro314labs/entro-auth-passkey/client";
import { twoFactorClient } from "@entro314labs/entro-auth/client/plugins";
import { twoFactor } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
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

	it("loads and returns only the sections named", async () => {
		const { handlers, load } = await setup(["password"]);
		expect(await load()).toEqual({});
		expect(Object.keys(handlers)).toEqual(["onChangePassword"]);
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
