import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertOIDCAuthorizedParty, validateOIDCIdToken } from "./discovery";

describe("OIDC authorized party validation", () => {
	it("accepts the configured client as azp for a multi-audience token", () => {
		expect(() =>
			assertOIDCAuthorizedParty(
				{ aud: ["workforce-client", "api"], azp: "workforce-client" },
				"workforce-client",
			),
		).not.toThrow();
	});

	it.each([
		[{ aud: ["workforce-client", "api"] }, "missing azp"],
		[
			{ aud: ["workforce-client", "api"], azp: "another-client" },
			"incorrect azp",
		],
		[{ aud: "workforce-client", azp: "another-client" }, "incorrect azp"],
	])(
		"rejects %s (%s)",
		(
			payload: {
				aud: string | string[];
				azp?: string;
			},
			_label,
		) => {
			expect(() =>
				assertOIDCAuthorizedParty(payload, "workforce-client"),
			).toThrow("OIDC ID token authorized party does not match the client");
		},
	);
});

/**
 * @see https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation
 */
describe("OIDC ID token claim validation", async () => {
	const jwksEndpoint = "https://idp.example.com/jwks";
	const issuer = "https://idp.example.com";
	const clientId = "workforce-client";
	const { publicKey, privateKey } = await generateKeyPair("RS256");
	const jwks = { keys: [{ ...(await exportJWK(publicKey)), alg: "RS256" }] };

	const signIdToken = (claims: { exp?: string; iat?: boolean }) => {
		const jwt = new SignJWT({})
			.setProtectedHeader({ alg: "RS256" })
			.setIssuer(issuer)
			.setAudience(clientId)
			.setSubject("user-1");
		if (claims.exp) jwt.setExpirationTime(claims.exp);
		if (claims.iat) jwt.setIssuedAt();
		return jwt.sign(privateKey);
	};
	const validate = (token: string, audience = clientId) =>
		validateOIDCIdToken(
			token,
			jwksEndpoint,
			{
				audience,
				issuer,
			},
			() => true,
		);

	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json(jwks)),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("accepts an ID token with exp and iat", async () => {
		const token = await signIdToken({ exp: "5m", iat: true });

		await expect(validate(token)).resolves.toMatchObject({
			payload: { sub: "user-1" },
		});
	});

	it.each([
		{ claim: "exp", claims: { iat: true } },
		{ claim: "iat", claims: { exp: "5m" } },
	])("rejects an ID token without $claim", async ({ claim, claims }) => {
		const token = await signIdToken(claims);

		await expect(validate(token)).rejects.toThrow(`"${claim}" claim`);
	});

	it("rejects an ID token when the provider has no client ID", async () => {
		const token = await signIdToken({ exp: "5m", iat: true });

		await expect(validate(token, "")).rejects.toThrow(
			"ID token audience is not configured",
		);
	});
});

/**
 * @see https://www.rfc-editor.org/rfc/rfc8725#section-3.1
 * @see https://www.rfc-editor.org/rfc/rfc9864
 */
describe("OIDC ID token algorithms", async () => {
	const jwksEndpoint = "https://idp.example.com/jwks";
	const issuer = "https://idp.example.com";
	const clientId = "workforce-client";
	const ed25519 = await generateKeyPair("Ed25519");
	const es256 = await generateKeyPair("ES256");
	const jwks = {
		keys: [
			{ ...(await exportJWK(ed25519.publicKey)), kid: "ed", alg: "Ed25519" },
			{ ...(await exportJWK(es256.publicKey)), kid: "es", alg: "ES256" },
		],
	};
	const signers = {
		Ed25519: { key: ed25519.privateKey, kid: "ed" },
		ES256: { key: es256.privateKey, kid: "es" },
		// A token a holder of the client secret could forge.
		HS256: { key: new TextEncoder().encode("client-secret"), kid: undefined },
	};
	const signIdToken = (alg: keyof typeof signers) =>
		new SignJWT({})
			.setProtectedHeader({ alg, kid: signers[alg].kid })
			.setIssuer(issuer)
			.setAudience(clientId)
			.setSubject(`user-${alg}`)
			.setIssuedAt()
			.setExpirationTime("5m")
			.sign(signers[alg].key);
	const validate = (token: string) =>
		validateOIDCIdToken(
			token,
			jwksEndpoint,
			{ audience: clientId, issuer },
			() => true,
		);

	beforeEach(() => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json(jwks)),
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("refuses an algorithm outside the allow-list before looking up a key", async () => {
		// Without the allow-list, the key-set lookup refuses HS256 later, with
		// ERR_JOSE_NOT_SUPPORTED; this code shows the allow-list refused it.
		await expect(validate(await signIdToken("HS256"))).rejects.toMatchObject({
			code: "ERR_JOSE_ALG_NOT_ALLOWED",
		});
	});

	it.for(["ES256", "Ed25519"] as const)(
		"accepts %s, which is on the allow-list",
		async (alg) => {
			await expect(validate(await signIdToken(alg))).resolves.toMatchObject({
				payload: { sub: `user-${alg}` },
			});
		},
	);
});
