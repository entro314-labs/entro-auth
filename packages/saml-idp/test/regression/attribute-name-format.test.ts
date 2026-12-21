// An SP that wants its attribute names declared as URIs gets them so; the default stays "basic".
import { describe, expect, it } from "vitest";
import { SP_ACS, SP_ENTITY_ID } from "../support/config";
import { createHost } from "../support/host";
import {
	authnRequestXml,
	Browser,
	readAutoPost,
	redirectUrl,
} from "../support/sp";

const MAIL = "urn:oid:0.9.2342.19200300.100.1.3";

async function attributeElement(
	attributeNameFormat?: "basic" | "uri" | "unspecified",
) {
	const { auth } = await createHost({
		saml: {
			serviceProviders: [
				{
					id: "test-sp",
					entityId: SP_ENTITY_ID,
					acsUrls: [SP_ACS],
					attributes: { [MAIL]: "email" },
					...(attributeNameFormat ? { attributeNameFormat } : {}),
				},
			],
		},
	});
	const browser = new Browser(auth);
	await browser.signUp();
	const form = await readAutoPost(
		await browser.fetch(await redirectUrl(authnRequestXml().xml)),
	);
	return /<saml:Attribute [^>]*>/.exec(form.xml)?.[0];
}

describe("attributeNameFormat", () => {
	it("defaults to basic", async () => {
		expect(await attributeElement()).toBe(
			`<saml:Attribute Name="${MAIL}" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:basic">`,
		);
	});

	it.each(["uri", "unspecified"] as const)(
		"declares %s when the SP asks for it",
		async (format) => {
			expect(await attributeElement(format)).toBe(
				`<saml:Attribute Name="${MAIL}" NameFormat="urn:oasis:names:tc:SAML:2.0:attrname-format:${format}">`,
			);
		},
	);

	it("refuses a format SAML does not define", async () => {
		await expect(
			// @ts-expect-error not one of the three formats
			attributeElement("oid"),
		).rejects.toThrow(/attributeNameFormat/);
	});
});
