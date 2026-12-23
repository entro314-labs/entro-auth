import type { GenericEndpointContext } from "@entro-auth/core";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { jwt } from ".";
import { getJwksAdapter } from "./adapter";
import type { Jwk } from "./types";

/**
 * A deployment that rotates its signing key adds a row each time. A plain
 * `findMany` returns `defaultFindManyLimit` rows (100 by default) in no
 * particular order, so past that many keys the newest one can be missing from
 * what was read. The limit is 2 here.
 */
describe("signing keys past the default findMany limit", () => {
	async function setup() {
		const { auth } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [jwt()],
		});
		const context = await auth.$context;
		const store = getJwksAdapter(
			context.adapter as unknown as Parameters<typeof getJwksAdapter>[0],
			{},
		);
		const endpoint = { context } as unknown as GenericEndpointContext;
		const first = Date.now() - 60_000;
		const ids: string[] = [];
		for (let i = 0; i < 5; i++) {
			const key = await context.adapter.create<Omit<Jwk, "id">, Jwk>({
				model: "jwks",
				data: {
					publicKey: JSON.stringify({ kty: "OKP", crv: "Ed25519", x: `k${i}` }),
					privateKey: `private-${i}`,
					alg: "EdDSA",
					createdAt: new Date(first + i * 1000),
				},
			});
			ids.push(key.id);
		}
		return { store, endpoint, newest: ids.at(-1)!, ids };
	}

	it("signs with the newest key", async () => {
		const { store, endpoint, newest } = await setup();

		expect((await store.getLatestKey(endpoint))?.id).toBe(newest);
		expect((await store.getLatestKeyByAlg(endpoint, "EdDSA"))?.id).toBe(newest);
	});

	it("publishes every key", async () => {
		const { store, endpoint, ids } = await setup();

		const published = (await store.getAllKeys(endpoint))?.map((key) => key.id);

		expect(published?.toSorted()).toEqual(ids.toSorted());
	});
});
