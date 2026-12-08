import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { jwt } from ".";
import { createJwk } from "./utils";

function headerAlg(token: string) {
	return (JSON.parse(atob(token.split(".")[0]!)) as { alg: string }).alg;
}

describe("jwt - ML-DSA-65 by default", () => {
	it("signs with ML-DSA-65 when keyPairConfig is unset and the runtime has ML-DSA", async () => {
		const { auth } = await getTestInstance({
			plugins: [jwt()],
			logger: { level: "error" },
		});
		const signed = await auth.api.signJWT({
			body: { payload: { sub: "123" } },
		});
		expect(headerAlg(signed.token)).toBe("ML-DSA-65");
		const jwks = await auth.api.getJwks();
		expect(jwks.keys.map((key) => key.alg)).toEqual(["ML-DSA-65"]);
	});

	it("keeps signing with a stored EdDSA key after the default changed", async () => {
		const { auth } = await getTestInstance({
			plugins: [jwt()],
			logger: { level: "error" },
		});
		const context = await auth.$context;
		await createJwk({ context } as unknown as GenericEndpointContext, {
			jwks: { keyPairConfig: { alg: "EdDSA" } },
		});
		const signed = await auth.api.signJWT({
			body: { payload: { sub: "123" } },
		});
		expect(headerAlg(signed.token)).toBe("EdDSA");
	});

	it("moves to ML-DSA-65 once the stored EdDSA key expires, and keeps publishing the old key", async () => {
		const { auth } = await getTestInstance({
			plugins: [jwt()],
			logger: { level: "error" },
		});
		const context = await auth.$context;
		const legacy = await createJwk(
			{ context } as unknown as GenericEndpointContext,
			{ jwks: { keyPairConfig: { alg: "EdDSA" } } },
		);
		// What the upgrade guide tells an operator to do: expire the key's row.
		await context.adapter.update({
			model: "jwks",
			where: [{ field: "id", value: legacy.id }],
			update: { expiresAt: new Date(Date.now() - 1000) },
		});
		const signed = await auth.api.signJWT({
			body: { payload: { sub: "123" } },
		});
		expect(headerAlg(signed.token)).toBe("ML-DSA-65");
		const jwks = await auth.api.getJwks();
		expect(jwks.keys.map((key) => key.alg).sort()).toEqual([
			"EdDSA",
			"ML-DSA-65",
		]);
	});
});
