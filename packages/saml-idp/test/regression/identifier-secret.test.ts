// A service provider knows each user by their persistent NameID, so the value must outlive a
// rotation of Entro Auth's secret: it is derived from the oldest secret, or from
// `identifierSecret` when one is set.
import { describe, expect, it } from "vitest";
import { oldestSecret } from "../../src/identifier-secret";
import { NAMEID_FORMAT } from "../../src/types";
import { SP_ACS, SP_ENTITY_ID } from "../support/config";
import { createHost, createHostDatabase } from "../support/host";
import type { HostDatabase, HostOptions } from "../support/host";
import {
	authnRequestXml,
	Browser,
	readAutoPost,
	redirectUrl,
} from "../support/sp";

const ORIGINAL = "test-secret-that-is-at-least-32-characters-long";
const ROTATED = "rotated-secret-that-is-at-least-32-characters-long";
const SP = {
	id: "test-sp",
	entityId: SP_ENTITY_ID,
	acsUrls: [SP_ACS] as [string],
	nameIdFormat: NAMEID_FORMAT.persistent,
};

const nameIdOf = (xml: string) =>
	/<saml:NameID[^>]*>([^<]+)<\/saml:NameID>/.exec(xml)?.[1];

/** One deployment of the same database: sign in as `email` and read the NameID the SP gets. */
async function deployment(
	database: HostDatabase,
	email: string,
	options: { auth?: HostOptions["auth"]; identifierSecret?: string } = {},
) {
	const { auth } = await createHost({
		database,
		auth: options.auth,
		saml: {
			serviceProviders: [SP],
			...(options.identifierSecret
				? { identifierSecret: options.identifierSecret }
				: {}),
		},
	});
	const browser = new Browser(auth);
	const context = await auth.$context;
	if (!(await context.internalAdapter.findUserByEmail(email)))
		await browser.signUp(email);
	else await browser.signIn(email);
	const form = await readAutoPost(
		await browser.fetch(await redirectUrl(authnRequestXml().xml)),
	);
	return { nameId: nameIdOf(form.xml), secret: context.secret };
}

describe("oldestSecret", () => {
	it("is the secret itself without rotation", () => {
		expect(oldestSecret(ORIGINAL, ORIGINAL)).toBe(ORIGINAL);
	});

	it("is the lowest version in `secrets`, whatever their order", () => {
		const keys = new Map([
			[3, "third"],
			[1, "first"],
			[2, "second"],
		]);
		expect(oldestSecret({ keys }, "third")).toBe("first");
	});

	it("is the legacy `secret` when one is kept beside `secrets`", () => {
		const keys = new Map([[1, "first"]]);
		expect(oldestSecret({ keys, legacySecret: ORIGINAL }, "first")).toBe(
			ORIGINAL,
		);
	});
});

describe("persistent NameIDs and a rotated secret", () => {
	it("rotating in a new secret keeps every user's persistent NameID", async () => {
		const database = await createHostDatabase();
		const email = `rotate-${Date.now()}@example.com`;
		const before = await deployment(database, email);
		const after = await deployment(database, email, {
			auth: {
				secrets: [
					{ version: 2, value: ROTATED },
					{ version: 1, value: ORIGINAL },
				],
			},
		});
		// The rotation took effect: new values are made with the new secret.
		expect(before.secret).toBe(ORIGINAL);
		expect(after.secret).toBe(ROTATED);
		expect(before.nameId).toBeTruthy();
		expect(before.nameId).not.toBe(email);
		expect(after.nameId).toBe(before.nameId);
	});

	it("identifierSecret pins the NameID across a replaced secret, and a different one changes it", async () => {
		const database = await createHostDatabase();
		const email = `pinned-${Date.now()}@example.com`;
		const pin = "identifier-secret-that-is-at-least-32-characters";
		const first = await deployment(database, email, { identifierSecret: pin });
		const replaced = await deployment(database, email, {
			auth: { secret: ROTATED },
			identifierSecret: pin,
		});
		const other = await deployment(database, email, {
			identifierSecret: "another-identifier-secret-of-at-least-32-chars",
		});
		expect(replaced.secret).toBe(ROTATED);
		expect(replaced.nameId).toBe(first.nameId);
		expect(other.nameId).not.toBe(first.nameId);
	});
});
