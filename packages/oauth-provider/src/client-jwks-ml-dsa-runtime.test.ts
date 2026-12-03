import { jwt } from "@entro314labs/entro-auth/plugins/jwt";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { validatePublicClientJwks } from "./client-jwks";
import { oauthProvider } from "./oauth";

vi.mock("jose", async (importOriginal) => {
	const actual = await importOriginal<typeof import("jose")>();
	return {
		...actual,
		generateKeyPair: (async (alg, options) => {
			if (alg.startsWith("ML-DSA-")) {
				throw new DOMException("Unrecognized name.", "NotSupportedError");
			}
			return actual.generateKeyPair(alg, options);
		}) satisfies typeof actual.generateKeyPair,
	};
});

/**
 * @see https://www.rfc-editor.org/rfc/rfc8414#section-2
 */
describe("ML-DSA client keys on a runtime without ML-DSA", async () => {
	const { auth } = await getTestInstance({
		plugins: [
			jwt(),
			oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
		],
		logger: { level: "error" },
	});

	it("neither advertises ML-DSA for client assertions nor accepts an ML-DSA client key", async () => {
		const metadata = await auth.api.getOAuthServerConfig();
		expect(metadata.token_endpoint_auth_signing_alg_values_supported).toContain(
			"ES256",
		);
		expect(
			metadata.token_endpoint_auth_signing_alg_values_supported,
		).not.toContain("ML-DSA-65");
		expect(
			validatePublicClientJwks({
				keys: [{ kty: "AKP", alg: "ML-DSA-65", pub: "public" }],
			}),
		).toMatchObject({ valid: false });
	});
});
