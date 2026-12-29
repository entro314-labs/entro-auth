import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { sso } from ".";

const IDP_CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIICxDCCAawCCQCzwtqqB9Kw0DANBgkqhkiG9w0BAQsFADAkMSIwIAYDVQQDDBlC
ZXR0ZXIgQXV0aCBTQU1MIFRlc3QgSWRQMB4XDTI2MDczMTEwNTMxOVoXDTM2MDcy
ODEwNTMxOVowJDEiMCAGA1UEAwwZQmV0dGVyIEF1dGggU0FNTCBUZXN0IElkUDCC
ASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBALRWOQ6qPQ3u71sxOeEA51Yo
bjznwXMRlHhYdjugQLFgejMRMeWuBfy1DPxvrO4RxasYIe53JZQDKNM8nT2nCUS4
u11Tops6kW+bEaRsMyYVK9iJyk2rDagCukTNdqJ5IwZcq6cYnLaxYk88LqrsmGBT
f1fOyXuSCk8GcspWsHrEah9ALXeS2M6noP/Q3kLyLnyx6qq+JB19jR+yDCHujs68
as+9I8R0F6YJDK9H0i58nNxj4sbJcJ5NLHYYa8IDIiCUrfudRWMKlg2hwRP/vBkP
DGPbUS34PfGvAiAUtyObejV9CeIdJn4yH/zbIpueTRJh+6uO5Cmbio98XprME28C
AwEAATANBgkqhkiG9w0BAQsFAAOCAQEAUUPYWz+fzH34xWLhRpNXdk1OfNeVwYb7
pJGcPReh+0bl5WcyudwX3MaUYWtFkYU6XCX6zIfBrbQdm0J/KQdcdtITPQ/XESQo
BSu3NySpcqjyEwLleHI7k4urE03T0LwiaGywyVMYkxD8aQwIkoLOIFX6+5dnYnNv
DYuat3WCusVdr36EzsHdxkjLR9pjH/TOvb+a1V5EeUrvo/o0s3dmV53sYUu9o+uE
F/Aspp/I9A4sWaZ7gZuHLJWqu2JeVLqFSYDik8BINLgBT8WHsjlpxjOZbmF6TK2H
ygOFfRgdqY9FjlD0qkyBH2tqYhoOyIdIZi/4zTd3L3sLx18mib4KVA==
-----END CERTIFICATE-----`;

const IDP_ENTITY_ID = "https://idp.example.com/saml";
const SP_ENTITY_ID = "http://localhost:3000/api/auth/sso/saml2/sp/metadata";
const REDIRECT = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect";
const POST = "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST";
const REFUSED = {
	status: "BAD_REQUEST",
	body: { code: "SSO_PROVIDER_ORIGIN_NOT_ALLOWED" },
};

const metadata = (services: string) =>
	`<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${IDP_ENTITY_ID}"><IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><KeyDescriptor use="signing"><KeyInfo xmlns="http://www.w3.org/2000/09/xmldsig#"><X509Data><X509Certificate>${IDP_CERTIFICATE.replace(
		/-----[A-Z ]+-----|\s/g,
		"",
	)}</X509Certificate></X509Data></KeyInfo></KeyDescriptor>${services}</IDPSSODescriptor></EntityDescriptor>`;

const signOn = (binding: string, location: string) =>
	`<SingleSignOnService Binding="${binding}" Location="${location}"/>`;
const logout = (binding: string, location: string) =>
	`<SingleLogoutService Binding="${binding}" Location="${location}"/>`;

describe("saml.allowedOrigins", () => {
	async function setup(allowedOrigins?: string[]) {
		const instance = await getTestInstance({
			plugins: [sso({ saml: { allowedOrigins } })],
		});
		const { headers } = await instance.signInWithTestUser();
		const register = (
			providerId: string,
			samlConfig: { entryPoint?: string; metadata?: string },
		) =>
			instance.auth.api.registerSSOProvider({
				body: {
					providerId,
					issuer: IDP_ENTITY_ID,
					domain: `${providerId}.example.com`,
					samlConfig: {
						entryPoint: samlConfig.entryPoint ?? "https://idp.example.com/sso",
						...(samlConfig.metadata ? {} : { cert: IDP_CERTIFICATE }),
						callbackUrl: "http://localhost:3000/dashboard",
						idpMetadata: samlConfig.metadata
							? { metadata: samlConfig.metadata }
							: { entityID: IDP_ENTITY_ID },
						spMetadata: { entityID: SP_ENTITY_ID },
					},
				},
				headers,
			});
		const stored = async (providerId: string) =>
			(await instance.auth.$context).adapter.findOne<{ samlConfig: string }>({
				model: "ssoProvider",
				where: [{ field: "providerId", value: providerId }],
			});
		return { ...instance, headers, register, stored };
	}

	it("lets a connection be on any origin when the option is not set", async () => {
		const { register, stored } = await setup();
		await register("anywhere", { entryPoint: "https://elsewhere.test/sso" });
		expect(await stored("anywhere")).not.toBeNull();
	});

	it("registers a connection whose addresses are all on the list", async () => {
		const { register, stored, auth } = await setup(["https://idp.example.com"]);
		await register("by-entry-point", {
			entryPoint: "https://idp.example.com/sso",
		});
		await register("by-metadata", {
			metadata: metadata(
				logout(REDIRECT, "https://idp.example.com/slo") +
					signOn(REDIRECT, "https://idp.example.com/sso") +
					signOn(POST, "https://idp.example.com/sso-post"),
			),
		});
		expect(await stored("by-entry-point")).not.toBeNull();
		expect(await stored("by-metadata")).not.toBeNull();
		await expect(
			auth.api.signInSSO({
				body: {
					providerId: "by-entry-point",
					callbackURL: "http://localhost:3000/dashboard",
				},
			}),
		).resolves.toMatchObject({
			url: expect.stringContaining("https://idp.example.com/sso"),
		});
	});

	it("refuses an entry point on another origin and stores nothing", async () => {
		const { register, stored } = await setup(["https://idp.example.com"]);
		await expect(
			register("other-entry-point", {
				entryPoint: "https://idp.example.com.evil.test/sso",
			}),
		).rejects.toMatchObject(REFUSED);
		expect(await stored("other-entry-point")).toBeNull();
	});

	it("refuses metadata in which any sign-on or logout address is on another origin", async () => {
		const { register, stored } = await setup(["https://idp.example.com"]);
		const allowed = signOn(REDIRECT, "https://idp.example.com/sso");
		const cases = {
			"second-binding": allowed + signOn(POST, "https://evil.test/sso-post"),
			"same-binding-twice": allowed + signOn(REDIRECT, "https://evil.test/sso"),
			"logout-address": allowed + logout(REDIRECT, "https://evil.test/slo"),
			"other-port": signOn(REDIRECT, "https://idp.example.com:8443/sso"),
			"other-scheme": signOn(REDIRECT, "http://idp.example.com/sso"),
		};
		for (const [providerId, services] of Object.entries(cases)) {
			await expect(
				register(providerId, { metadata: metadata(services) }),
				providerId,
			).rejects.toMatchObject(REFUSED);
			expect(await stored(providerId), providerId).toBeNull();
		}
	});

	it("refuses an update that moves an address off the list and keeps what was stored", async () => {
		const { register, stored, auth, headers } = await setup([
			"https://idp.example.com",
		]);
		await register("updated", { entryPoint: "https://idp.example.com/sso" });
		const before = await stored("updated");
		await expect(
			auth.api.updateSSOProvider({
				body: {
					providerId: "updated",
					samlConfig: { entryPoint: "https://evil.test/sso" },
				},
				headers,
			}),
		).rejects.toMatchObject(REFUSED);
		expect((await stored("updated"))?.samlConfig).toBe(before?.samlConfig);
	});

	it("refuses to use a connection that was stored with an address off the list", async () => {
		const { register, auth } = await setup(["https://idp.example.com"]);
		await register("moved", { entryPoint: "https://idp.example.com/sso" });
		const { adapter } = await auth.$context;
		const row = await adapter.findOne<{ samlConfig: string }>({
			model: "ssoProvider",
			where: [{ field: "providerId", value: "moved" }],
		});
		await adapter.update({
			model: "ssoProvider",
			where: [{ field: "providerId", value: "moved" }],
			update: {
				samlConfig: JSON.stringify({
					...JSON.parse(row!.samlConfig),
					entryPoint: "https://evil.test/sso",
				}),
			},
		});
		await expect(
			auth.api.signInSSO({
				body: {
					providerId: "moved",
					callbackURL: "http://localhost:3000/dashboard",
				},
			}),
		).rejects.toMatchObject(REFUSED);
	});

	it("answers for metadata that cannot be read as the submitter's mistake", async () => {
		const { register } = await setup(["https://idp.example.com"]);
		await expect(
			register("unreadable", { metadata: "<EntityDescriptor" }),
		).rejects.toMatchObject({
			status: "BAD_REQUEST",
			body: { code: "SAML_INVALID_CONFIGURATION" },
		});
	});

	it("takes an entry that opens its host with a wildcard for every host under the name", async () => {
		const { register, stored } = await setup(["https://*.example.com"]);
		await register("one-label", { entryPoint: "https://idp.example.com/sso" });
		await register("two-labels", {
			entryPoint: "https://eu.idp.example.com/sso",
		});
		expect(await stored("one-label")).not.toBeNull();
		expect(await stored("two-labels")).not.toBeNull();
		const outside = {
			"the-name-itself": "https://example.com/sso",
			"a-name-that-ends-alike": "https://idp.notexample.com/sso",
			"the-name-as-a-label": "https://idp.example.com.evil.test/sso",
			"another-scheme": "http://idp.example.com/sso",
			"another-port": "https://idp.example.com:8443/sso",
		};
		for (const [providerId, entryPoint] of Object.entries(outside)) {
			await expect(
				register(providerId, {
					entryPoint,
					metadata: metadata(signOn(REDIRECT, entryPoint)),
				}),
				providerId,
			).rejects.toMatchObject(REFUSED);
			expect(await stored(providerId), providerId).toBeNull();
		}
	});

	it("matches nothing that only wraps an allowed address", async () => {
		const { register, stored } = await setup(["https://idp.example.com"]);
		await expect(
			register("wrapped", { entryPoint: "blob:https://idp.example.com/sso" }),
		).rejects.toMatchObject({ status: "BAD_REQUEST" });
		expect(await stored("wrapped")).toBeNull();
	});

	it("still signs out here through a connection that left the list, without sending anybody to it", async () => {
		const instance = await getTestInstance({
			plugins: [
				sso({
					saml: {
						allowedOrigins: ["https://idp.example.com"],
						enableSingleLogout: true,
					},
				}),
			],
		});
		const { headers } = await instance.signInWithTestUser();
		await instance.auth.api.registerSSOProvider({
			body: {
				providerId: "left",
				issuer: IDP_ENTITY_ID,
				domain: "left.example.com",
				samlConfig: {
					entryPoint: "https://idp.example.com/sso",
					callbackUrl: "http://localhost:3000/dashboard",
					idpMetadata: {
						metadata: metadata(
							logout(REDIRECT, "https://idp.example.com/slo") +
								signOn(REDIRECT, "https://idp.example.com/sso"),
						),
					},
					spMetadata: { entityID: SP_ENTITY_ID },
				},
			},
			headers,
		});
		const { adapter } = await instance.auth.$context;
		const row = await adapter.findOne<{ samlConfig: string }>({
			model: "ssoProvider",
			where: [{ field: "providerId", value: "left" }],
		});
		await adapter.update({
			model: "ssoProvider",
			where: [{ field: "providerId", value: "left" }],
			update: {
				samlConfig: row!.samlConfig.replaceAll(
					"https://idp.example.com/s",
					"https://evil.test/s",
				),
			},
		});

		const response = await instance.auth.api.initiateSLO({
			params: { providerId: "left" },
			body: { callbackURL: "/signed-out" },
			headers,
			asResponse: true,
		});
		expect(response.status).toBe(302);
		const location = response.headers.get("location") ?? "";
		expect(location).not.toContain("evil.test");
		expect(location).toContain("/signed-out");
		expect(await instance.auth.api.getSession({ headers })).toBeNull();
	});

	it("takes an entry under a name that is one provider's own", () => {
		for (const entry of [
			"https://*.okta.com",
			"https://*.onelogin.com",
			"https://*.b2clogin.com",
			"https://*.pingone.eu",
			"https://*.idp.corp.internal",
		]) {
			expect(
				() => sso({ saml: { allowedOrigins: [entry] } }),
				entry,
			).not.toThrow();
		}
	});

	it("refuses an entry that is not an origin when the plugin is set up", () => {
		for (const entry of [
			"https://idp.example.com/sso",
			"https://idp.*.example.com",
			"https://*.example.com/sso",
			"https://*",
			// Names anybody can register under, and no name at all.
			"https://*.com",
			"https://*.co.uk",
			"https://*.:8443",
			// Names a host gives every customer's site under.
			"https://*.workers.dev",
			"https://*.vercel.app",
			"https://*.herokuapp.com",
			"https://*.auth.eu-west-1.amazoncognito.com",
			// A single label of a private network.
			"https://*.internal",
			"*.example.com",
			"idp.example.com",
		]) {
			expect(() => sso({ saml: { allowedOrigins: [entry] } }), entry).toThrow(
				"saml.allowedOrigins",
			);
		}
	});
});
