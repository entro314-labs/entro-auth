import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import { parseCookies } from "@entro314labs/entro-auth/cookies";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { createLocalJWKSet, jwtVerify } from "jose";
import { describe, expect, it, vi } from "vitest";
import { jwt } from ".";
import { signJWT } from "./sign";

const jose = vi.hoisted(() => ({ refuseMlDsa: false }));

vi.mock("jose", async (importOriginal) => {
	const actual = await importOriginal<typeof import("jose")>();
	return {
		...actual,
		generateKeyPair: (async (alg, options) => {
			if (jose.refuseMlDsa && alg.startsWith("ML-DSA-")) {
				throw new DOMException("Unrecognized name.", "NotSupportedError");
			}
			return actual.generateKeyPair(alg, options);
		}) satisfies typeof actual.generateKeyPair,
	};
});

describe("jwt - ML-DSA", () => {
	it("refuses to start when keyPairConfigs names ML-DSA the runtime cannot sign with", async () => {
		jose.refuseMlDsa = true;
		await expect(
			getTestInstance({
				plugins: [
					jwt({
						jwks: {
							keyPairConfig: { alg: "EdDSA" },
							keyPairConfigs: [{ alg: "ML-DSA-65" }],
						},
					}),
				],
				logger: { level: "error" },
			}),
		).rejects.toThrow(
			/"ML-DSA-65", which this runtime's Web Crypto API does not support/,
		);
	});

	it("starts and signs with ML-DSA where the runtime has it", async () => {
		jose.refuseMlDsa = false;
		const { auth } = await getTestInstance({
			plugins: [jwt({ jwks: { keyPairConfig: { alg: "ML-DSA-65" } } })],
			logger: { level: "error" },
		});
		const signed = await auth.api.signJWT({
			body: { payload: { sub: "123" } },
		});
		const [header] = signed.token.split(".");
		expect(JSON.parse(atob(header!))).toMatchObject({ alg: "ML-DSA-65" });
	});

	it("keeps a cookie-cache JWT signed with ML-DSA across several cookies and reads it back", async () => {
		jose.refuseMlDsa = false;
		const { client, testUser, cookieSetter, db } = await getTestInstance({
			session: { cookieCache: { enabled: true, strategy: "jwt" } },
			plugins: [
				jwt({
					sessionCookieCache: true,
					jwks: { keyPairConfig: { alg: "ML-DSA-65" } },
				}),
			],
			logger: { level: "error" },
		});
		const headers = new Headers();
		await client.signIn.email(
			{ email: testUser.email, password: testUser.password },
			{ onSuccess: cookieSetter(headers) },
		);
		const cookies = parseCookies(headers.get("cookie") || "");
		const chunks = [...cookies.keys()].filter((name) =>
			name.startsWith("entro-auth.session_data."),
		);
		expect(chunks.length).toBeGreaterThan(1);
		const token = chunks
			.sort()
			.map((name) => cookies.get(name))
			.join("");
		const [header] = token.split(".");
		expect(JSON.parse(atob(header!))).toMatchObject({ alg: "ML-DSA-65" });

		// With the session row gone, only the cookie cache can answer.
		await db.deleteMany({ model: "session", where: [] });
		const session = await client.getSession({ fetchOptions: { headers } });
		expect(session.data?.user.email).toBe(testUser.email);
	});

	it("publishes an ML-DSA key from keyPairConfigs beside the primary key and signs pinned tokens with it", async () => {
		jose.refuseMlDsa = false;
		const options = {
			jwks: {
				keyPairConfig: { alg: "EdDSA", crv: "Ed25519" },
				keyPairConfigs: [{ alg: "ML-DSA-65" }],
			},
		} as const;
		const { auth } = await getTestInstance({
			plugins: [jwt(options)],
			logger: { level: "error" },
		});
		const ctx = { context: await auth.$context } as GenericEndpointContext;
		const payload = {
			sub: "u1",
			iss: "https://example.com",
			aud: "https://example.com",
		};
		await signJWT(ctx, { options, payload });
		const pinned = await signJWT(ctx, {
			options,
			payload,
			signingAlgorithm: "ML-DSA-65",
		});

		const jwks = await auth.api.getJwks();
		expect(jwks.keys.map((key) => key.alg).sort()).toEqual([
			"EdDSA",
			"ML-DSA-65",
		]);
		const mlDsaKey = jwks.keys.find((key) => key.alg === "ML-DSA-65");
		expect(mlDsaKey).toMatchObject({ kty: "AKP" });
		expect(mlDsaKey).not.toHaveProperty("crv");
		const { protectedHeader } = await jwtVerify(
			pinned,
			createLocalJWKSet(jwks),
		);
		expect(protectedHeader.alg).toBe("ML-DSA-65");
	});
});
