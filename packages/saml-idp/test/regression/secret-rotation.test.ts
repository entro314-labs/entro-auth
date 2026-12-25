// A request parked while its user signs in is bound to the browser by a signed cookie. Rotating
// Entro Auth's secret in between must not end that sign-in, for as long as the old one is kept.
import { expect, it } from "vitest";
import { SP_ACS, SP_ENTITY_ID } from "../support/config";
import { createHost, createHostDatabase } from "../support/host";
import {
	authnRequestXml,
	Browser,
	readAutoPost,
	redirectUrl,
} from "../support/sp";

const OLD = { version: 1, value: "old-secret-that-is-at-least-32-characters" };
const NEW = { version: 2, value: "new-secret-that-is-at-least-32-characters" };

it("a sign-in parked before a secret rotation is finished after it", async () => {
	const database = await createHostDatabase();
	const host = async (secrets: (typeof OLD)[]) =>
		(
			await createHost({
				database,
				auth: { secrets },
				saml: {
					serviceProviders: [
						{ id: "test-sp", entityId: SP_ENTITY_ID, acsUrls: [SP_ACS] },
					],
				},
			})
		).auth;
	const before = await host([OLD]);
	const email = "alice@example.com";
	await new Browser(before).signUp(email);
	/** Parks a request under the old secret; signs in and resumes it on `auth`. */
	const finish = async (auth: typeof before) => {
		const browser = new Browser(before);
		const parked = await browser.fetch(
			await redirectUrl(authnRequestXml().xml),
		);
		const login = new URL(parked.headers.get("location")!);
		browser.auth = auth;
		await browser.signIn(email);
		return browser.fetch(login.searchParams.get("callbackURL")!);
	};

	const refused = await finish(await host([NEW]));
	expect(refused.status).toBe(400);
	expect(await refused.text()).not.toContain("SAMLResponse");

	const finished = await finish(await host([NEW, OLD]));
	expect(finished.status).toBe(200);
	expect((await readAutoPost(finished)).xml).toContain(email);
});
