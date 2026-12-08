import { describe, expect, it } from "vitest";
import * as clientEntry from "../client/plugins";
import {
	adminClient,
	anonymousClient,
	deviceAuthorizationClient,
	emailOTPClient,
	multiSessionClient,
	oauthPopupClient,
	organizationClient,
	phoneNumberClient,
	siweClient,
	twoFactorClient,
	usernameClient,
	waitlistClient,
} from "../client/plugins";
import * as serverEntry from ".";
import {
	admin,
	anonymous,
	captcha,
	deviceAuthorization,
	emailOTP,
	genericOAuth,
	haveIBeenPwned,
	multiSession,
	oauthPopup,
	organization,
	phoneNumber,
	siwe,
	twoFactor,
	username,
	waitlist,
} from ".";

/** The `*_ERROR_CODES` objects an entry point exports, by name. */
function exportedCodes(entry: object): Map<string, unknown> {
	return new Map(
		Object.entries(entry).filter(([name]) => name.endsWith("_ERROR_CODES")),
	);
}

describe("plugin error codes", () => {
	const server = exportedCodes(serverEntry);
	const client = exportedCodes(clientEntry);

	it("are exported under the same names from the server and the client entry", () => {
		expect(server.has("SIWE_ERROR_CODES")).toBe(true);
		expect(server.has("HAVE_I_BEEN_PWNED_ERROR_CODES")).toBe(true);
		expect([...client.keys()].sort()).toEqual([...server.keys()].sort());
		for (const [name, codes] of server) {
			expect(client.get(name), name).toBe(codes);
		}
	});

	it("keep the multi-session plugin's old name as an alias", () => {
		expect(serverEntry.ERROR_CODES).toBe(serverEntry.MULTI_SESSION_ERROR_CODES);
	});

	it("are what each server plugin answers with", () => {
		const plugins = [
			admin(),
			anonymous(),
			captcha({ provider: "cloudflare-turnstile", secretKey: "test" }),
			deviceAuthorization({}),
			emailOTP({ async sendVerificationOTP() {} }),
			genericOAuth({ config: [] }),
			haveIBeenPwned(),
			multiSession(),
			oauthPopup(),
			organization(),
			phoneNumber(),
			siwe({
				domain: "example.com",
				async getNonce() {
					return "abcdefgh";
				},
				async verifyMessage() {
					return true;
				},
			}),
			twoFactor(),
			username(),
			waitlist({ async sendInvitation() {} }),
		];
		const exported = [...server.values()];
		for (const plugin of plugins) {
			expect(exported, plugin.id).toContain(plugin.$ERROR_CODES);
		}
	});

	it("are what each client plugin carries", () => {
		const plugins = [
			adminClient(),
			anonymousClient(),
			deviceAuthorizationClient(),
			emailOTPClient(),
			multiSessionClient(),
			oauthPopupClient(),
			organizationClient(),
			phoneNumberClient(),
			siweClient(),
			twoFactorClient(),
			usernameClient(),
			waitlistClient(),
		];
		const exported = [...client.values()];
		for (const plugin of plugins) {
			expect(exported, plugin.id).toContain(plugin.$ERROR_CODES);
		}
	});
});
