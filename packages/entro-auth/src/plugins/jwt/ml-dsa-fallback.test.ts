import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { jwt } from ".";

// A runtime whose Web Crypto API has no ML-DSA, for every test in this file:
// the plugin probes once per process.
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

function headerAlg(token: string) {
	return (JSON.parse(atob(token.split(".")[0]!)) as { alg: string }).alg;
}

describe("jwt - default algorithm on a runtime without ML-DSA", () => {
	it("signs with EdDSA and warns once at start-up", async () => {
		const warnings: string[] = [];
		const { auth } = await getTestInstance({
			plugins: [jwt()],
			logger: {
				level: "warn",
				log: (level, message) => {
					if (level === "warn") warnings.push(message);
				},
			},
		});
		const signed = await auth.api.signJWT({
			body: { payload: { sub: "123" } },
		});
		expect(headerAlg(signed.token)).toBe("EdDSA");
		expect(
			warnings.some((message) => message.includes("signs new keys with EdDSA")),
		).toBe(true);
	});

	it("mints its own EdDSA key instead of using an ML-DSA key another process created", async () => {
		const { auth } = await getTestInstance({
			plugins: [jwt()],
			logger: { level: "error" },
		});
		const context = await auth.$context;
		await context.adapter.create({
			model: "jwks",
			data: {
				alg: "ML-DSA-65",
				publicKey: "{}",
				privateKey: "{}",
				createdAt: new Date(),
			},
		});
		const signed = await auth.api.signJWT({
			body: { payload: { sub: "123" } },
		});
		expect(headerAlg(signed.token)).toBe("EdDSA");
		const rows = await context.adapter.findMany<{ alg: string }>({
			model: "jwks",
		});
		expect(rows.map((row) => row.alg).sort()).toEqual(["EdDSA", "ML-DSA-65"]);
	});
});
