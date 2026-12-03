import { createHash } from "node:crypto";

import type { JWK } from "jose";
import {
	exportJWK,
	exportPKCS8,
	generateKeyPair,
	jwtVerify,
	SignJWT,
	UnsecuredJWT,
} from "jose";
import { assertType, beforeEach, describe, expect, it, vi } from "vitest";
import type { GenericEndpointContext } from "../types";

vi.mock("@entro314labs/entro-auth-fetch", () => ({
	betterFetch: vi.fn(),
}));

import { betterFetch } from "@entro314labs/entro-auth-fetch";

import { verifyProviderIdToken } from "../oauth2";
import type { AppleProfile } from "./apple";
import { apple } from "./apple";

const mockedBetterFetch = vi.mocked(betterFetch);

async function createSignedAppleToken(payloadNonce: string) {
	const { publicKey, privateKey } = await generateKeyPair("RS256", {
		extractable: true,
	});
	const publicJWK = await exportJWK(publicKey);
	publicJWK.kid = "test-apple-key";
	publicJWK.alg = "RS256";
	publicJWK.use = "sig";

	const token = await new SignJWT({
		sub: "apple-user-123",
		email: "user@example.com",
		email_verified: true,
		nonce: payloadNonce,
	})
		.setProtectedHeader({ alg: "RS256", kid: "test-apple-key" })
		.setIssuer("https://appleid.apple.com")
		.setAudience("com.example.app")
		.setIssuedAt()
		.setExpirationTime("1h")
		.sign(privateKey);

	return { publicJWK, token };
}

function mockAppleJwks(publicJWK: JWK) {
	mockedBetterFetch.mockResolvedValueOnce({
		data: { keys: [publicJWK] },
		error: null,
	} as Awaited<ReturnType<typeof betterFetch>>);
}

function codeChallenge(codeVerifier: string) {
	return createHash("sha256").update(codeVerifier).digest("base64url");
}

describe("apple.createAuthorizationURL", () => {
	it("sends a PKCE code challenge when a code verifier is provided", async () => {
		const verifier = "apple-code-verifier";
		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "test-secret",
		});

		const url = await provider.createAuthorizationURL({
			state: "state",
			redirectURI: "https://example.com/api/auth/callback/apple",
			codeVerifier: verifier,
		});

		expect(url.searchParams.get("code_challenge_method")).toBe("S256");
		expect(url.searchParams.get("code_challenge")).toBe(
			codeChallenge(verifier),
		);
		expect(url.searchParams.has("code_verifier")).toBe(false);
	});

	it("omits PKCE parameters when no code verifier is provided", async () => {
		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "test-secret",
		});

		const url = await provider.createAuthorizationURL({
			state: "state",
			redirectURI: "https://example.com/api/auth/callback/apple",
			codeVerifier: "",
		});

		expect(url.searchParams.has("code_challenge_method")).toBe(false);
		expect(url.searchParams.has("code_challenge")).toBe(false);
	});
});

describe("apple client secret signed from the key", () => {
	beforeEach(() => {
		mockedBetterFetch.mockReset();
		mockedBetterFetch.mockResolvedValue({
			data: { access_token: "access", token_type: "bearer" },
			error: null,
		} as Awaited<ReturnType<typeof betterFetch>>);
	});

	/** The `client_secret` each token request so far was sent with. */
	const secretsSent = () =>
		mockedBetterFetch.mock.calls.map(([, request]) =>
			(request?.body as URLSearchParams).get("client_secret"),
		);

	async function providerWithKey() {
		const { publicKey, privateKey } = await generateKeyPair("ES256", {
			extractable: true,
		});
		const provider = apple({
			clientId: "service.example.app",
			signingKey: {
				teamId: "TEAM123456",
				keyId: "KEY1234567",
				// As it arrives from an environment variable, line breaks escaped.
				privateKey: (await exportPKCS8(privateKey)).replace(/\n/g, "\\n"),
			},
		});
		return { provider, publicKey };
	}

	it("signs the secret a token request is sent with", async () => {
		const { provider, publicKey } = await providerWithKey();
		await provider.validateAuthorizationCode({
			code: "code",
			redirectURI: "https://example.com/api/auth/callback/apple",
		});

		const [secret] = secretsSent();
		const { payload, protectedHeader } = await jwtVerify(
			secret ?? "",
			publicKey,
			{
				issuer: "TEAM123456",
				subject: "service.example.app",
				audience: "https://appleid.apple.com",
			},
		);
		expect(protectedHeader).toMatchObject({ alg: "ES256", kid: "KEY1234567" });
		expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(24 * 60 * 60);
	});

	it("reuses the secret while it is good, and signs another when it nears its end", async () => {
		vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
		try {
			const { provider } = await providerWithKey();
			const exchange = () =>
				provider.validateAuthorizationCode({
					code: "code",
					redirectURI: "https://example.com/api/auth/callback/apple",
				});
			await exchange();
			vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
			await exchange();
			// Half an hour before the first one ends.
			vi.setSystemTime(new Date("2026-01-01T23:30:00Z"));
			await provider.refreshAccessToken?.("refresh-token");

			const [first, second, third] = secretsSent();
			expect(second).toBe(first);
			expect(third).not.toBe(first);
		} finally {
			vi.useRealTimers();
		}
	});

	it("starts the flow without a client secret when the key is given", async () => {
		const { provider } = await providerWithKey();
		const url = await provider.createAuthorizationURL({
			state: "state",
			redirectURI: "https://example.com/api/auth/callback/apple",
			codeVerifier: "",
		});
		expect(url.hostname).toBe("appleid.apple.com");
	});

	it("sends a client secret that was passed in as it is", async () => {
		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "signed-elsewhere",
		});
		await provider.validateAuthorizationCode({
			code: "code",
			redirectURI: "https://example.com/api/auth/callback/apple",
		});
		expect(secretsSent()).toEqual(["signed-elsewhere"]);
	});

	it("refuses to start with neither a secret nor the key", async () => {
		const provider = apple({ clientId: "service.example.app" });
		await expect(
			provider.createAuthorizationURL({
				state: "state",
				redirectURI: "https://example.com/api/auth/callback/apple",
				codeVerifier: "",
			}),
		).rejects.toThrow();
	});
});

describe("apple id_token verification", () => {
	beforeEach(() => {
		mockedBetterFetch.mockReset();
	});

	it("accepts a matching raw nonce", async () => {
		const rawNonce = "raw-nonce";
		const { publicJWK, token } = await createSignedAppleToken(rawNonce);
		mockAppleJwks(publicJWK);

		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "test-secret",
			appBundleIdentifier: "com.example.app",
		});

		await expect(
			verifyProviderIdToken(provider, token, rawNonce),
		).resolves.toBe(true);
	});

	it("accepts a hashed token nonce when the request provides the raw native iOS nonce", async () => {
		const rawNonce = "raw-native-ios-nonce";
		const hashedNonce = createHash("sha256").update(rawNonce).digest("hex");
		const { publicJWK, token } = await createSignedAppleToken(hashedNonce);
		mockAppleJwks(publicJWK);

		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "test-secret",
			appBundleIdentifier: "com.example.app",
		});

		await expect(
			verifyProviderIdToken(provider, token, rawNonce),
		).resolves.toBe(true);
	});

	it("rejects a mismatched nonce", async () => {
		const rawNonce = "raw-native-ios-nonce";
		const hashedNonce = createHash("sha256").update(rawNonce).digest("hex");
		const { publicJWK, token } = await createSignedAppleToken(hashedNonce);
		mockAppleJwks(publicJWK);

		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "test-secret",
			appBundleIdentifier: "com.example.app",
		});

		await expect(
			verifyProviderIdToken(provider, token, "different-nonce"),
		).resolves.toBe(false);
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/1214
	 */
	it("forwards request ctx to a custom verifyIdToken option", async () => {
		const ctx = {
			headers: new Headers({ "x-platform": "ios" }),
		} as GenericEndpointContext;
		let seenPlatform: string | null = null;

		const provider = apple({
			clientId: "service.example.app",
			clientSecret: "test-secret",
			verifyIdToken: async (_token, _nonce, requestCtx) => {
				seenPlatform = requestCtx?.headers?.get("x-platform") ?? null;
				return seenPlatform === "ios";
			},
		});

		await expect(
			verifyProviderIdToken(provider, "token", "nonce", ctx),
		).resolves.toBe(true);
		expect(seenPlatform).toBe("ios");
	});
});

/**
 * @see https://developer.apple.com/documentation/signinwithapplejs/authorizationi/id_token
 */
it.each([
	[true, true],
	[false, false],
	["true", true],
	["false", false],
] as const)(
	"accepts email_verified=%s without optional claims",
	async (emailVerified, expected) => {
		const profile = {
			sub: "apple-user-123",
			email_verified: emailVerified,
		};
		assertType<AppleProfile>({ ...profile, name: "" });
		assertType<AppleProfile>({
			...profile,
			name: "",
			is_private_email: "true",
		});
		const provider = apple({ clientId: "service.example.app" });

		const result = await provider.getUserInfo({
			idToken: new UnsecuredJWT(profile).encode(),
		});

		expect(result?.user.emailVerified).toBe(expected);
		expect(result?.data.name).toBe("");
	},
);
