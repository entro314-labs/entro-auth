import { describe, expect, it, vi } from "vitest";
import { generateKeypair } from "../crypto";
import { AgentAuthSDKError } from "../types";

// A runtime whose Web Crypto API has no ML-DSA.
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

describe("ML-DSA agent keys on a runtime without ML-DSA", () => {
	it("are refused with an error that names the runtimes that have it", async () => {
		const error = await generateKeypair({ algorithm: "ML-DSA-65" }).catch(
			(e: unknown) => e,
		);
		expect(error).toBeInstanceOf(AgentAuthSDKError);
		expect(error).toMatchObject({ code: "unsupported_algorithm" });
		expect((error as Error).message).toContain("Node.js 24.7.0");
	});

	it("leave the default unchanged", async () => {
		const { publicKey } = await generateKeypair();
		expect(publicKey).toMatchObject({ kty: "OKP", crv: "Ed25519" });
	});
});
