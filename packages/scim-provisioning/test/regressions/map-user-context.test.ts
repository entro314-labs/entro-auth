// `mapUser` may be async and receives the auth context, so an application can compute a value
// from Entro Auth's secrets for the user it sends: the persistent NameID its SAML identity
// provider gives the same service provider, say, so the account provisioned here and the one a
// sign-in names are the same.
import { describe, expect, it } from "vitest";
import { defaultScimUser } from "../../src";
import type { MapUserContext } from "../../src";
import { createHost } from "../support/host";

/** A keyed digest of the user id, as a persistent NameID is (HMAC-SHA256, hex here). */
async function keyed(secret: string, userId: string) {
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const mac = new Uint8Array(
		await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(userId)),
	);
	return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

describe("mapUser", () => {
	it("may be async, and is given the auth context", async () => {
		const seen: MapUserContext[] = [];
		const h = await createHost({
			targets: [
				{
					id: "app",
					mapUser: async (user, ctx) => {
						seen.push(ctx);
						return {
							...defaultScimUser(user),
							externalId: await keyed(ctx.context.secret, user.id),
						};
					},
				},
			],
		});
		const ada = await h.user("Ada Lovelace");
		expect(seen[0]?.context).toBe(h.ctx);
		const expected = await keyed(h.ctx.secret, ada.id);
		expect([...h.app.users.values()]).toEqual([
			expect.objectContaining({
				userName: ada.email,
				externalId: expected,
			}),
		]);
		expect(await h.links()).toEqual([
			expect.objectContaining({ userId: ada.id, externalId: expected }),
		]);
	});
});
