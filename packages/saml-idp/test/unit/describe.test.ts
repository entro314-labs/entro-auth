import { describe, expect, inject, it } from "vitest";
import { samlIdp } from "../../src/index";
import { describeSamlIdp } from "../../src/tools";
import { createHost } from "../support/host";

const keys = inject("keys");

const options = () => ({
	entityId: "https://auth.test/api/auth/saml2/idp",
	loginPage: "/sign-in",
	identifierSecret: "identifier-secret-of-at-least-32-characters",
	signing: keys.idp,
	serviceProviders: [
		{
			id: "app",
			entityId: "https://sp.test",
			acsUrls: ["https://sp.test/acs"] as [string],
			attributes: { plan: { value: "fixed-value" } },
		},
	],
});

describe("describeSamlIdp", () => {
	it("describes the plugin without its keys and secrets", () => {
		const description = describeSamlIdp(samlIdp(options()));
		expect(description).toMatchObject({
			entityId: "https://auth.test/api/auth/saml2/idp",
			signing: { certificates: [keys.idp.certificate] },
			serviceProviders: [{ id: "app", attributes: { plan: "a fixed value" } }],
		});
		const json = JSON.stringify(description);
		expect(json).not.toContain("PRIVATE KEY");
		expect(json).not.toContain("identifier-secret");
		expect(json).not.toContain("fixed-value");
	});

	it("leaves nothing to list on the plugin object, and knows no other plugin", () => {
		const plugin = samlIdp(options());
		expect(Object.getOwnPropertySymbols({ ...plugin })).toEqual([]);
		expect(describeSamlIdp({ id: "saml-idp" })).toBeUndefined();
		expect(describeSamlIdp(undefined)).toBeUndefined();
	});

	it("includes what the plugin warned of when Entro Auth started", async () => {
		const { auth } = await createHost({
			saml: { assertionLifetimeSeconds: 600, baseURL: "https://other.test" },
		});
		const { plugins } = (await auth.$context).options;
		const description = describeSamlIdp(
			plugins?.find((plugin) => plugin.id === "saml-idp"),
		);
		expect(description?.baseURL).toBe("https://other.test/api/auth");
		expect(description?.warnings.join("\n")).toMatch(
			/assertionLifetimeSeconds is 600/,
		);
		expect(description?.warnings.join("\n")).toMatch(
			/samlIdp baseURL resolves to https:\/\/other\.test/,
		);
	});
});
