// Phase 3 (amended): independent SP implementations must accept our assertions end to end.
//  - @entro-auth/sso — Entro Auth's own SAML SP (dogfooding)
// The IdP runs on the ADDENDUM-01 host (workerd: withCloudflare + D1/Drizzle; node: node:sqlite).
import { sso } from "@entro-auth/sso";
import { entroAuth } from "entro-auth";
import { memoryAdapter } from "entro-auth/adapters/memory";
import { describe, expect, it } from "vitest";
import { AUTH_BASE, createHost } from "../support/host";
import { Browser, readAutoPost, SSO_URL } from "../support/sp";

// Entro Auth SP
const BA_SP_BASE = "https://sp.test";
const BA_SP_ISSUER = `${BA_SP_BASE}/api/auth/sso/saml2/sp/metadata`;
const BA_SP_ACS = `${BA_SP_BASE}/api/auth/sso/saml2/sp/acs/our-idp`;

// node-saml SP
const NS_ISSUER = "https://node-saml.test/sp";
const NS_ACS = "https://node-saml.test/acs";

async function idp(saml: Record<string, unknown> = {}) {
	const host = await createHost({
		saml: {
			// Password sign-in over TLS; node-saml requests exactly this class by default.
			authnContextClassRef:
				"urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport",
			...saml,
			serviceProviders: [
				{
					id: "entro-auth-sso",
					entityId: BA_SP_ISSUER,
					acsUrls: [BA_SP_ACS],
					attributes: (u) => ({ email: u.email, name: u.name }),
				},
				{
					id: "node-saml",
					entityId: NS_ISSUER,
					acsUrls: [NS_ACS],
					attributes: (u) => ({ email: u.email }),
				},
			],
		},
	});
	const metadata = await (
		await host.auth.handler(new Request(`${AUTH_BASE}/saml2/idp/metadata`))
	).text();
	return { ...host, metadata };
}

describe("interop: @entro-auth/sso as the SP", () => {
	it("a user signs in to a Entro Auth SP through our IdP", async () => {
		const { auth: idpAuth, metadata } = await idp();

		const spAuth = entroAuth({
			baseURL: BA_SP_BASE,
			secret: "sp-secret-that-is-at-least-32-characters-long!!",
			database: memoryAdapter({
				user: [],
				session: [],
				account: [],
				verification: [],
				ssoProvider: [],
			}),
			trustedOrigins: [BA_SP_BASE, "https://auth.test"],
			plugins: [
				sso({
					defaultSSO: [
						{
							domain: "example.com",
							providerId: "our-idp",
							samlConfig: {
								issuer: BA_SP_ISSUER,
								entryPoint: SSO_URL,
								idpMetadata: { metadata },
								callbackUrl: `${BA_SP_BASE}/dashboard`,
								wantAssertionsSigned: true,
							},
						},
					],
				}),
			],
		});

		const spBrowser = new Browser(spAuth);
		const idpBrowser = new Browser(idpAuth);

		// 1. The SP starts SSO and hands back the IdP URL.
		const start = await spBrowser.fetch(`${BA_SP_BASE}/api/auth/sign-in/sso`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: BA_SP_BASE },
			body: JSON.stringify({
				providerId: "our-idp",
				callbackURL: `${BA_SP_BASE}/dashboard`,
			}),
		});
		expect(start.status).toBe(200);
		const { url } = (await start.json()) as { url: string };
		expect(url.startsWith(SSO_URL)).toBe(true);

		// 2. IdP: no session → login → resume → auto-POST form.
		const toLogin = await idpBrowser.fetch(url);
		expect(toLogin.status).toBe(302);
		const resume = new URL(toLogin.headers.get("location")!).searchParams.get(
			"callbackURL",
		)!;
		const user = await idpBrowser.signUp("carol@example.com");
		const form = await readAutoPost(await idpBrowser.fetch(resume));
		expect(form.action).toBe(BA_SP_ACS);

		// 3. The browser posts the form to the SP's ACS.
		const acs = await spBrowser.fetch(form.action, {
			method: "POST",
			headers: {
				"content-type": "application/x-www-form-urlencoded",
				origin: "https://auth.test",
			},
			body: new URLSearchParams({
				SAMLResponse: form.samlResponse,
				...(form.relayState ? { RelayState: form.relayState } : {}),
			}).toString(),
		});
		expect([302, 303]).toContain(acs.status);
		expect(acs.headers.get("location")).toContain("/dashboard");
		expect(acs.headers.get("location")).not.toContain("error");

		// 4. The SP now has a session for the same person.
		const session = await spBrowser.fetch(`${BA_SP_BASE}/api/auth/get-session`);
		const body = (await session.json()) as { user?: { email: string } } | null;
		expect(body?.user?.email).toBe(user.email);
	});
});
