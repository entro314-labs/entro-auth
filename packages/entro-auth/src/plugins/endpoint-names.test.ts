import type {
	EntroAuthPlugin,
	EntroAuthPluginRegistryIdentifier,
} from "@entro-auth/core";
import { describe, expect, it } from "vitest";
import { getEndpoints } from "../api";
import { entroAuth } from "../auth/full";
import * as plugins from ".";

/** Declared by other tests of this package. */
type OfTests = "test-type-plugin" | "test-authorization-plugin";

/**
 * Every plugin of this package. The type asks for each one that declares
 * itself in the registry, so a new plugin has to be added here.
 */
const all: Record<
	Exclude<EntroAuthPluginRegistryIdentifier, OfTests | `$${string}`>,
	EntroAuthPlugin
> = {
	"account-events": plugins.accountEvents({
		url: "https://api.receiver.test/account-events",
		secret: `whsec_${btoa("account-events-signing-key")}`,
	}),
	"additional-emails": plugins.additionalEmails({
		sendVerificationCode: async () => {},
	}),
	admin: plugins.admin(),
	anonymous: plugins.anonymous(),
	"audit-log": plugins.auditLog(),
	bearer: plugins.bearer(),
	captcha: plugins.captcha({
		provider: "cloudflare-turnstile",
		secretKey: "secret",
	}),
	"custom-session": plugins.customSession(async (session) => session),
	"device-authorization": plugins.deviceAuthorization(),
	"email-otp": plugins.emailOTP({ sendVerificationOTP: async () => {} }),
	"generic-oauth": plugins.genericOAuth({ config: [] }),
	"have-i-been-pwned": plugins.haveIBeenPwned(),
	jwt: plugins.jwt(),
	"last-login-method": plugins.lastLoginMethod(),
	"magic-link": plugins.magicLink({ sendMagicLink: async () => {} }),
	"multi-session": plugins.multiSession(),
	"oauth-popup": plugins.oauthPopup(),
	"oauth-proxy": plugins.oAuthProxy(),
	"one-tap": plugins.oneTap(),
	"one-time-token": plugins.oneTimeToken(),
	"open-api": plugins.openAPI(),
	organization: plugins.organization({
		teams: { enabled: true },
		dynamicAccessControl: { enabled: true },
	}),
	outbox: plugins.outbox(),
	"phone-number": plugins.phoneNumber({ sendOTP: () => {} }),
	"session-hint": plugins.sessionHint(),
	siwe: plugins.siwe({
		domain: "localhost:3000",
		getNonce: async () => "A1b2C3d4E5f6G7h8J",
		verifyMessage: async () => true,
	}),
	"test-utils": plugins.testUtils(),
	"two-factor": plugins.twoFactor(),
	username: plugins.username(),
	waitlist: plugins.waitlist({ sendInvitation: async () => {} }),
};

/** What takes the place of an endpoint on purpose. */
const REPLACES = [
	"custom-session getSession",
	"custom-session GET /get-session",
];

/**
 * Endpoints are put together by their key: `auth.api.<key>` on the server, and
 * the route with it. Of two with one key only the last is there, without a
 * word about the other.
 */
describe("the endpoints of all plugins together", () => {
	const names = Object.entries({
		core: getEndpoints(entroAuth({}).$context, {}).api,
		...Object.fromEntries(
			Object.entries(all).map(([id, { endpoints }]) => [id, endpoints ?? {}]),
		),
	}).flatMap(([owner, endpoints]) =>
		Object.entries(endpoints).map(([key, endpoint]) => ({
			owner,
			key,
			path: endpoint.path,
			methods: [endpoint.options?.method ?? "*"].flat(),
		})),
	);

	function clashes(named: { owner: string; name: string }[]) {
		const owners = new Map<string, string[]>();
		for (const { owner, name } of named) {
			if (REPLACES.includes(`${owner} ${name}`)) continue;
			owners.set(name, [...(owners.get(name) ?? []), owner]);
		}
		return Object.fromEntries(
			[...owners].filter(([, { length }]) => length > 1),
		);
	}

	it("have a key each", () => {
		expect(names.length).toBeGreaterThan(150);
		expect(
			clashes(names.map(({ owner, key }) => ({ owner, name: key }))),
		).toEqual({});
	});

	it("have a method and path each", () => {
		expect(
			clashes(
				names.flatMap(({ owner, path, methods }) =>
					path
						? methods.map((method) => ({ owner, name: `${method} ${path}` }))
						: [],
				),
			),
		).toEqual({});
	});
});
