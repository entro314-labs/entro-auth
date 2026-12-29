import { getTestInstance } from "entro-auth/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sso } from ".";
import type { SSOOptions } from "./types";

const { lookupMock } = vi.hoisted(() => ({ lookupMock: vi.fn() }));
vi.mock("node:dns/promises", () => ({ lookup: lookupMock }));

const IDP = "https://idp.example.com";
const DISCOVERY = `${IDP}/.well-known/openid-configuration`;

/** Valid from 2026-07-31 to 2036-07-28. */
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

/** What each host name resolves to. Any other name is public. */
const dns = new Map<string, string>();
/** Every URL the server requested, in order. */
let requested: string[];
/** The identity provider's answer to the discovery request. */
let discovery: () => Response;

const discoveryDocument = (issuer = IDP) => ({
	issuer,
	authorization_endpoint: `${IDP}/authorize`,
	token_endpoint: `${IDP}/token`,
	jwks_uri: `${IDP}/jwks`,
});

beforeEach(() => {
	dns.clear();
	requested = [];
	discovery = () => Response.json(discoveryDocument());
	lookupMock.mockImplementation(async (host: string) => {
		const address = dns.get(host) ?? "93.184.216.34";
		return [{ address, family: 4 }];
	});
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: RequestInfo | URL) => {
			const url = input instanceof Request ? input.url : String(input);
			requested.push(url);
			if (url !== DISCOVERY) throw new Error(`nothing answers at ${url}`);
			return discovery();
		}),
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

async function setup(options: SSOOptions = {}) {
	const instance = await getTestInstance({
		trustedOrigins: [IDP],
		plugins: [sso(options)],
	});
	const { headers, user } = await instance.signInWithTestUser();
	const { adapter } = await instance.auth.$context;
	return {
		...instance,
		headers,
		user,
		adapter,
		storeOIDC: (endpoints: Record<string, string | boolean> = {}) =>
			adapter.create({
				model: "ssoProvider",
				data: {
					issuer: IDP,
					domain: "acme.com",
					providerId: "acme",
					userId: user.id,
					oidcConfig: JSON.stringify({
						issuer: IDP,
						clientId: "client",
						clientSecret: "secret",
						pkce: false,
						discoveryEndpoint: DISCOVERY,
						...endpoints,
					}),
				},
			}),
		storeSAML: (entryPoint = `${IDP}/sso`) =>
			adapter.create({
				model: "ssoProvider",
				data: {
					issuer: `${IDP}/saml`,
					domain: "acme.com",
					providerId: "acme",
					userId: user.id,
					samlConfig: JSON.stringify({
						issuer: `${IDP}/saml`,
						entryPoint,
						cert: IDP_CERTIFICATE,
						callbackUrl: "http://localhost:3000/dashboard",
						idpMetadata: { entityID: `${IDP}/saml` },
						spMetadata: {},
					}),
				},
			}),
		test: () =>
			instance.auth.api.testSSOProvider({
				body: { providerId: "acme" },
				headers,
			}),
	};
}

describe("testing a stored OIDC connection", () => {
	it("fetches the discovery document and nothing else", async () => {
		const { storeOIDC, test } = await setup();
		await storeOIDC();
		expect(await test()).toEqual({
			providerId: "acme",
			ok: true,
			checks: [
				{ name: "discovery", ok: true },
				{ name: "credentials", ok: true },
			],
		});
		expect(requested).toEqual([DISCOVERY]);
	});

	it("answers with a code, never with what the identity provider said", async () => {
		const { storeOIDC, test } = await setup();
		await storeOIDC();
		const outcomes: Record<string, () => Response> = {
			discovery_not_found: () =>
				new Response("internal host db-7.corp says no", { status: 404 }),
			issuer_mismatch: () =>
				Response.json(discoveryDocument("https://other.example.net")),
			discovery_incomplete: () => Response.json({ issuer: IDP }),
		};
		for (const [code, answer] of Object.entries(outcomes)) {
			discovery = answer;
			const result = await test();
			expect(result, code).toEqual({
				providerId: "acme",
				ok: false,
				checks: [
					{ name: "discovery", ok: false, code },
					{ name: "credentials", ok: true },
				],
			});
			expect(JSON.stringify(result), code).not.toContain("db-7.corp");
		}
	});

	it("requests nothing at an address that is not public", async () => {
		const { storeOIDC, test } = await setup();
		await storeOIDC();
		dns.set("idp.example.com", "10.0.0.8");
		expect(await test()).toEqual({
			providerId: "acme",
			ok: false,
			checks: [
				{ name: "discovery", ok: false, code: "discovery_private_host" },
				{ name: "credentials", ok: true },
			],
		});
		expect(requested).toEqual([]);
	});

	it("passes a connection that holds its endpoints and has no discovery document", async () => {
		const { storeOIDC, test } = await setup();
		await storeOIDC({
			authorizationEndpoint: `${IDP}/authorize`,
			tokenEndpoint: `${IDP}/token`,
			jwksEndpoint: `${IDP}/jwks`,
		});
		discovery = () => new Response(null, { status: 404 });
		// A sign-in through it reads no discovery document either.
		expect(await test()).toEqual({
			providerId: "acme",
			ok: true,
			checks: [
				{ name: "configuration", ok: true },
				{
					name: "discovery",
					ok: false,
					code: "discovery_not_found",
					optional: true,
				},
				{ name: "credentials", ok: true },
			],
		});
	});

	it("fails a connection whose stored endpoint is not at a public address", async () => {
		const { storeOIDC, test } = await setup();
		await storeOIDC({
			authorizationEndpoint: `${IDP}/authorize`,
			tokenEndpoint: "https://internal.example.com/token",
			jwksEndpoint: `${IDP}/jwks`,
		});
		dns.set("internal.example.com", "10.0.0.8");
		expect(await test()).toMatchObject({
			ok: false,
			checks: [
				{ name: "configuration", ok: false, code: "discovery_private_host" },
				{ name: "discovery", ok: false, optional: true },
				{ name: "credentials", ok: true },
			],
		});
		expect(requested).not.toContain("https://internal.example.com/token");
	});

	it("fails a connection whose client secret is missing or can no longer be read", async () => {
		const missing = await setup();
		await missing.storeOIDC({ clientSecret: "" });
		expect(await missing.test()).toEqual({
			providerId: "acme",
			ok: false,
			checks: [
				{ name: "discovery", ok: true },
				{ name: "credentials", ok: false, code: "oidc_client_secret_missing" },
			],
		});

		// With PKCE the connection may be a public client: said, not failed.
		const open = await setup();
		await open.storeOIDC({ clientSecret: "", pkce: true });
		expect(await open.test()).toEqual({
			providerId: "acme",
			ok: true,
			checks: [
				{ name: "discovery", ok: true },
				{
					name: "credentials",
					ok: false,
					code: "oidc_client_secret_missing",
					optional: true,
				},
			],
		});

		// Stored encrypted, under a secret this server does not have.
		const unreadable = await setup();
		await unreadable.adapter.create({
			model: "ssoProvider",
			data: {
				issuer: IDP,
				domain: "acme.com",
				providerId: "acme",
				userId: unreadable.user.id,
				oidcConfig: JSON.stringify({
					issuer: IDP,
					clientId: "client",
					clientSecret: {
						v: 1,
						codec: "entro-auth",
						value: "not-a-ciphertext",
					},
					pkce: false,
					discoveryEndpoint: DISCOVERY,
				}),
			},
		});
		const result = await unreadable.test();
		expect(result).toEqual({
			providerId: "acme",
			ok: false,
			checks: [
				{ name: "discovery", ok: true },
				{
					name: "credentials",
					ok: false,
					code: "oidc_client_secret_unreadable",
				},
			],
		});
		expect(JSON.stringify(result)).not.toContain("not-a-ciphertext");
	});

	it("fails a private_key_jwt connection that has no key to sign with", async () => {
		const stored = { tokenEndpointAuthentication: "private_key_jwt" };
		const none = await setup();
		await none.storeOIDC(stored);
		expect((await none.test()).checks).toContainEqual({
			name: "credentials",
			ok: false,
			code: "oidc_private_key_unavailable",
		});

		// A resolver that gives a key passes, and is asked for this connection.
		const asked: unknown[] = [];
		const resolved = await setup({
			resolvePrivateKey: async (params) => {
				asked.push(params);
				return { privateKeyPem: "a-key" };
			},
		});
		await resolved.storeOIDC(stored);
		expect(await resolved.test()).toMatchObject({ ok: true });
		expect(asked).toEqual([{ providerId: "acme", issuer: IDP }]);

		// One that fails does not, and what it threw is not passed on.
		const failing = await setup({
			resolvePrivateKey: async () => {
				throw new Error("vault token hvs.secret expired");
			},
		});
		await failing.storeOIDC(stored);
		const result = await failing.test();
		expect(result).toMatchObject({ ok: false });
		expect(JSON.stringify(result)).not.toContain("hvs.secret");
	});

	it("is for the people who may manage the connection", async () => {
		const { auth, client, storeOIDC, signInWithUser } = await setup();
		await storeOIDC();
		await client.signUp.email({
			email: "stranger@example.com",
			password: "stranger-password",
			name: "Stranger",
		});
		const stranger = await signInWithUser(
			"stranger@example.com",
			"stranger-password",
		);
		await expect(
			auth.api.testSSOProvider({
				body: { providerId: "acme" },
				headers: stranger.headers,
			}),
		).rejects.toMatchObject({
			status: "FORBIDDEN",
			body: { code: "SSO_PROVIDER_ACCESS_DENIED" },
		});
		await expect(
			auth.api.testSSOProvider({ body: { providerId: "acme" } }),
		).rejects.toMatchObject({ status: "UNAUTHORIZED" });
		expect(requested).toEqual([]);
	});
});

describe("testing a stored SAML connection", () => {
	it("fails a connection that has no configuration at all", async () => {
		const { auth, headers } = await setup();
		const { adapter } = await auth.$context;
		const session = await auth.api.getSession({ headers });
		await adapter.create({
			model: "ssoProvider",
			data: {
				issuer: IDP,
				domain: "acme.com",
				providerId: "acme",
				userId: session!.user.id,
			},
		});
		expect(
			await auth.api.testSSOProvider({ body: { providerId: "acme" }, headers }),
		).toEqual({ providerId: "acme", ok: false, checks: [] });
	});

	it("fails metadata that gives a sign-in no single address to redirect to", async () => {
		const { auth, headers } = await setup();
		const { adapter } = await auth.$context;
		const session = await auth.api.getSession({ headers });
		const certificate = IDP_CERTIFICATE.replace(/-----[A-Z ]+-----|\s/g, "");
		const service = (binding: string, location: string) =>
			`<SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:${binding}" Location="${location}"/>`;
		const cases = {
			"post-only": service("HTTP-POST", `${IDP}/sso-post`),
			"two-redirects":
				service("HTTP-Redirect", `${IDP}/sso`) +
				service("HTTP-Redirect", `${IDP}/sso2`),
		};
		for (const [providerId, services] of Object.entries(cases)) {
			await adapter.create({
				model: "ssoProvider",
				data: {
					issuer: `${IDP}/saml`,
					domain: `${providerId}.com`,
					providerId,
					userId: session!.user.id,
					samlConfig: JSON.stringify({
						issuer: `${IDP}/saml`,
						entryPoint: `${IDP}/sso`,
						callbackUrl: "http://localhost:3000/dashboard",
						idpMetadata: {
							metadata: `<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" entityID="${IDP}/saml"><IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><KeyDescriptor use="signing"><KeyInfo xmlns="http://www.w3.org/2000/09/xmldsig#"><X509Data><X509Certificate>${certificate}</X509Certificate></X509Data></KeyInfo></KeyDescriptor>${services}</IDPSSODescriptor></EntityDescriptor>`,
						},
						spMetadata: {},
					}),
				},
			});
			expect(
				await auth.api.testSSOProvider({ body: { providerId }, headers }),
				providerId,
			).toMatchObject({
				ok: false,
				checks: [
					{
						name: "configuration",
						ok: false,
						code: "saml_no_redirect_sign_on_address",
					},
					{ name: "certificate", ok: true },
				],
			});
		}
	});

	it("reads the configuration and the certificate's dates without a request", async () => {
		const { storeSAML, test } = await setup();
		await storeSAML();
		expect(await test()).toEqual({
			providerId: "acme",
			ok: true,
			checks: [
				{ name: "configuration", ok: true },
				{
					name: "certificate",
					ok: true,
					expiresAt: "2036-07-28T10:53:19.000Z",
				},
			],
		});
		expect(requested).toEqual([]);
	});

	it("says when the signing certificate has expired or is not valid yet", async () => {
		for (const [today, code] of [
			["2040-01-01T00:00:00Z", "certificate_expired"],
			["2020-01-01T00:00:00Z", "certificate_not_yet_valid"],
		] as const) {
			vi.useFakeTimers({ toFake: ["Date"], now: new Date(today) });
			const { storeSAML, test } = await setup();
			await storeSAML();
			expect(await test(), code).toEqual({
				providerId: "acme",
				ok: false,
				checks: [
					{ name: "configuration", ok: true },
					{ name: "certificate", ok: false, code },
				],
			});
			vi.useRealTimers();
		}
	});

	it("fails a connection whose address is off the allowed list", async () => {
		const { storeSAML, test } = await setup({
			saml: { allowedOrigins: [IDP] },
		});
		await storeSAML("https://evil.test/sso");
		expect(await test()).toMatchObject({
			ok: false,
			checks: [
				{ name: "configuration", ok: false, code: "saml_origin_not_allowed" },
				{ name: "certificate", ok: true },
			],
		});
	});
});
