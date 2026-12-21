import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { agentAuth, createTestClient, json } from "./helpers";

// A runtime that generates ML-DSA keys but cannot import one from a JWK, the
// way verification does. Support is judged by the path verification takes.
vi.mock("jose", async (importOriginal) => {
	const actual = await importOriginal<typeof import("jose")>();
	return {
		...actual,
		importJWK: (async (jwk, alg, options) => {
			if (typeof alg === "string" && alg.startsWith("ML-DSA-")) {
				throw new DOMException("Unsupported key format.", "NotSupportedError");
			}
			return actual.importJWK(jwk, alg, options);
		}) satisfies typeof actual.importJWK,
	};
});

describe("ML-DSA support detection", () => {
	it("needs a public key imported from a JWK to verify, not only key generation", async () => {
		const t = await getTestInstance({
			logger: { level: "error" },
			plugins: [agentAuth({ allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"] })],
		});
		const client = createTestClient((req) => t.auth.handler(req));
		const res = await client.api("/agent-configuration", { method: "GET" });
		expect((await json<{ algorithms: string[] }>(res)).algorithms).toEqual([
			"Ed25519",
		]);
	});
});
