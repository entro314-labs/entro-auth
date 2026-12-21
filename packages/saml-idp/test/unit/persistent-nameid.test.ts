// The persistent NameID derivation is public, so an application that provisions users to a
// service provider (over SCIM, say) can send the same value the SAML assertion carries.
import { describe, expect, it } from "vitest";
import { identifierSecret, persistentNameId } from "../../src/index";

const SECRET = "identifier-secret-that-is-at-least-32-characters";
const SP = "https://sp.example.com/metadata";

describe("persistentNameId", () => {
	it("is pinned: values service providers already hold never change", () => {
		expect(persistentNameId(SECRET, SP, undefined, "user-123")).toBe(
			"aDOyhPRvJXKObK-bOy4abDg1c1q2oAw5m2edRHW3EBk",
		);
		expect(persistentNameId(SECRET, SP, "tenant-1", "user-123")).toBe(
			"cpLswMmPwvw216sag-OIXUegNK7ZMTVF23StcSt0A7c",
		);
	});

	it("takes its key from identifierSecret, which an auth context alone is enough for", () => {
		const context = {
			secret: "newest-secret-that-is-at-least-32-characters",
			secretConfig: {
				keys: new Map([
					[2, "newest-secret-that-is-at-least-32-characters"],
					[1, SECRET],
				]),
				currentVersion: 2,
			},
		};
		expect(identifierSecret({ context }, undefined)).toBe(SECRET);
		expect(identifierSecret({ context }, "configured")).toBe("configured");
	});
});
