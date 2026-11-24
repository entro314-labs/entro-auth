import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";
import { passkey } from "@entro-auth/passkey";
import { passkeyClient } from "@entro-auth/passkey/client";
import { twoFactorClient } from "entro-auth/client/plugins";
import { twoFactor } from "entro-auth/plugins";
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
async function setup(sections: AccountSecurityOptions["sections"]) {
	const { client, auth } = await getTestInstance(
		{ plugins: [twoFactor(), passkey()] },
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
	const options: AccountSecurityOptions = {
		sections,
		onChange,
		formatDate: () => "today",
	};
	return {
		client,
		auth,
		signIn,
		onChange,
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
			handlers.onEnableTwoFactor?.("not the password"),
		).rejects.toThrow("Invalid password");

		const setupAnswer = await handlers.onEnableTwoFactor?.(ada.password);
		expect(setupAnswer?.backupCodes).not.toHaveLength(0);
		// Not on yet: the first code is what turns it on.
		expect((await load()).twoFactor).toBe(false);
		await expect(handlers.onConfirmTwoFactor?.("000000")).rejects.toThrow();

		const key = new URL(setupAnswer!.uri).searchParams.get("secret") ?? "";
		const secret = new TextDecoder().decode(base32.decode(key));
		await handlers.onConfirmTwoFactor?.(await createOTP(secret).totp());
		expect((await load()).twoFactor).toBe(true);

		await handlers.onDisableTwoFactor?.(ada.password);
		expect((await load()).twoFactor).toBe(false);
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
