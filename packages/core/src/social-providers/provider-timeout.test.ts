import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OAuthProvider } from "../oauth2";
import { socialProviders } from "./index";

const EMULATOR_ORIGIN = "https://emulator.test";

/**
 * Builds a provider with options that no single factory accepts. Each factory
 * reads the options it knows and ignores the rest.
 */
function createProvider(
	name: keyof typeof socialProviders,
	options: Record<string, unknown>,
) {
	const factory = socialProviders[name] as unknown as (
		options: Record<string, unknown>,
	) => OAuthProvider;
	return factory(options);
}

const options = {
	clientId: "emulator-client",
	clientSecret: "emulator-secret",
	clientKey: "emulator-key",
	domain: "emulator.auth.us-east-1.amazoncognito.com",
	region: "us-east-1",
	userPoolId: "us-east-1_emulator",
	redirectURI: "https://app.example/callback",
	tokenEndpoint: `${EMULATOR_ORIGIN}/token`,
	refreshTokenEndpoint: `${EMULATOR_ORIGIN}/refresh`,
	timeout: 20,
};

/** Why each stalled request was aborted. */
const abortReasons: unknown[] = [];

beforeEach(() => {
	abortReasons.length = 0;
	vi.stubGlobal(
		"fetch",
		vi.fn(
			(_input: RequestInfo | URL, init?: RequestInit) =>
				new Promise<Response>((_resolve, reject) => {
					init?.signal?.addEventListener("abort", () => {
						abortReasons.push(init.signal?.reason);
						reject(init.signal?.reason);
					});
				}),
		),
	);
});
afterEach(() => vi.unstubAllGlobals());

/** Settles `run` either way; a provider may answer `null` instead of throwing. */
async function settle(run: () => Promise<unknown>) {
	await Promise.race([
		run().catch(() => undefined),
		new Promise((_, reject) =>
			setTimeout(() => reject(new Error("request was not aborted")), 1_000),
		),
	]);
}

function expectAbortedByProviderTimeout() {
	expect(abortReasons).toHaveLength(1);
	expect(String(abortReasons[0])).toMatch(/timed out after 20ms/);
}

/**
 * `timeout` must reach the token requests every provider makes, including
 * the refresh, where providers build their own options object.
 */
describe("social provider timeout", () => {
	describe.each(Object.keys(socialProviders))("%s", (name) => {
		const build = () =>
			createProvider(name as keyof typeof socialProviders, options);

		it("aborts a stalled code exchange at its timeout", async () => {
			await settle(() =>
				build().validateAuthorizationCode({
					code: "code",
					codeVerifier: "verifier",
					redirectURI: options.redirectURI,
				}),
			);
			expectAbortedByProviderTimeout();
		});

		it("aborts a stalled profile request at its timeout", async (ctx) => {
			// Providers whose profile comes from the ID token make no request.
			await settle(async () =>
				build().getUserInfo({
					accessToken: "access-token",
					openid: "openid",
				} as Parameters<OAuthProvider["getUserInfo"]>[0]),
			);
			if (abortReasons.length === 0) return ctx.skip();
			expectAbortedByProviderTimeout();
		});

		it("aborts a stalled refresh at its timeout", async (ctx) => {
			const provider = build();
			if (!provider.refreshAccessToken) return ctx.skip();
			await settle(() => provider.refreshAccessToken!("refresh-token"));
			expectAbortedByProviderTimeout();
		});
	});
});
