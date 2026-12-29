import type { Server } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { sso } from "@entro-auth/sso";
import { ssoClient } from "@entro-auth/sso/client";
import { organizationClient } from "entro-auth/client/plugins";
import { organization } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cookieJar } from "./cookie-jar";
import type { SsoConnectionsClient } from "./sso-connections";
import { loadSsoConnections, ssoConnectionsHandlers } from "./sso-connections";

const dns = vi.hoisted(() => ({ resolveTxt: vi.fn() }));
vi.mock("node:dns/promises", () => ({ ...dns, default: dns }));

const ada = {
	name: "Ada Lovelace",
	email: "ada@analytical.example",
	password: "correct horse battery",
};
const BASE = "http://localhost:3000/api/auth";
const CERTIFICATE =
	"MIIFOjCCAyICCQCqP5DN+xQZDjANBgkqhkiG9w0BAQsFADBfMQswCQYDVQQGEwJVUzEQMA4GA1UECAwHRmxvcmlkYTEQMA4GA1UEBwwHT3JsYW5kbzENMAsGA1UECgwEVGVzdDEdMBsGCSqGSIb3DQEJARYOdGVzdEBnbWFpbC5jb20wHhcNMjMxMTE5MTIzNzE3WhcNMzMxMTE2MTIzNzE3WjBfMQswCQYDVQQGEwJVUzEQMA4GA1UECAwHRmxvcmlkYTEQMA4GA1UEBwwHT3JsYW5kbzENMAsGA1UECgwEVGVzdDEdMBsGCSqGSIb3DQEJARYOdGVzdEBnbWFpbC5jb20wggIiMA0GCSqGSIb3DQEBAQUAA4ICDwAwggIKAoICAQD5giLoLyED41IHt0RxB/k6x4K0vzAKiGecPyedRNR1oyiv3OYkuG5jgTE2wcPZc7kD1Eg5d6th0BWHy/ovaNS5mkgnOV6jKkMaWW4sCMSnLnaWy0seftPK3O4mNeZpM5e9amj2gXnZvKrK8cqnJ/bsUUQvXxttXNVVmOHWg/t3c2vJ4XuUfph6wIKbrj297ILzuAFRNvAVxeS0tElwepvZ5Wbf7Hc1MORAqTpw/mp8cRjHRzYCA9y6OM4hgVs1gvTJS8WGoMmsdAZHaOnv9vLJvW3jDLQQecOheYIJncWgcESzJFIkmXadorYCEfWhwwBdVphknmeLr4BMpJBclAYaFjYDLIKpMcXYO5k/2r3BgSPlw4oqbxbR5geD05myKYtZ/wNUtku118NjhIfJFulU/kfDcp1rYYkvzgBfqr80wgNps4oQzVr1mnpgHsSTAhXMuZbaTByJRmPqecyvyQqRQcRIN0oTLJNGyzoUf0RkH6DKJ4+7qDhlq4Zhlfso9OFMv9xeONfIrJo5HtTfFZfidkXZqir2ZqwqNlNOMfK5DsYq37x2Gkgqig4nqLpITXyxfnQpL2HsaoFrlctt/OL+Zqba7NT4heYk9GX8qlAS+Ipsv6T2HSANbah55oSS3uvcrDOug2Zq7+GYMLKS1IKUKhwX+wLMxmMwSJQ9ZgFwfQIDAQABMA0GCSqGSIb3DQEBCwUAA4ICAQCkGPZdflocTSXIe5bbehsBn/IPdyb38eH2HaAvWqO2XNcDcq+6/uLc8BVK4JMa3AFS9xtBza7MOXN/lw/Ccb8uJGVNUE31+rTvsJaDtMCQkp+9aG04I1BonEHfSB0ANcTy/Gp+4hKyFCd6x35uyPO7CWX5Z8I87q9LF6Dte3/v1j7VZgDjAi9yHpBJv9Xje33AK1vF+WmEfDUOi8y2B8htVeoyS3owln3ZUbnmJdCmMp2BMRq63ymINwklEaYaNrp1L201bSqNdKZF2sNwROWyDX+WFYgufrnzPYb6HS8gYb4oEZmaG5cBM7Hs730/3BlbHKhxNTy1Io2TVCYcMQD+ieiVg5e5eGTwaPYGuVvY3NVhO8FaYBG7K2NT2hqutdCMaQpGyHEzbbbTY1afhbeMmWWqivRnVJNDv4kgBc2SE8JO82qHikIW9Om0cghC5xwTT+1JTtxxD1KeC1M1IwLzzuuMmwJSKAsv4duDqN+YRIP78J2SlrssqlsmoF8+48e7Vzr7JRT/Ya274P8RpUPNtxTR7WDmZ4tunqXjiBpz6l0uTtVXnj5UBo4HCyRjWJOGf15OCuQX03qz8tKn1IbZUf723qrmSF+cxBwHqpAywqhTSsaLjIXKnQ0UlMov7QWb0a5N07JZMdMSerbHvbXd/z9S1Ssea2+EGuTYuQur3A==";
const IDP_METADATA = `<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="https://idp.analytical.example/metadata">
<md:IDPSSODescriptor WantAuthnRequestsSigned="false" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
<md:KeyDescriptor use="signing"><ds:KeyInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:X509Data><ds:X509Certificate>${CERTIFICATE}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>
<md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="https://idp.analytical.example/sso/post"/>
<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://idp.analytical.example/sso/redirect"/>
</md:IDPSSODescriptor>
</md:EntityDescriptor>`;

/** A stand-in OpenID Connect issuer on this machine: its discovery document only. */
let issuer = "";
let server: Server;
/** Whether the stand-in still serves its discovery document. */
let discoverable = true;
beforeAll(async () => {
	server = createServer((request, response) => {
		if (!discoverable || request.url !== "/.well-known/openid-configuration") {
			response.writeHead(404).end();
			return;
		}
		response.writeHead(200, { "content-type": "application/json" }).end(
			JSON.stringify({
				issuer,
				authorization_endpoint: `${issuer}/authorize`,
				token_endpoint: `${issuer}/token`,
				userinfo_endpoint: `${issuer}/userinfo`,
				jwks_uri: `${issuer}/jwks`,
				response_types_supported: ["code"],
				subject_types_supported: ["public"],
				id_token_signing_alg_values_supported: ["RS256"],
				token_endpoint_auth_methods_supported: ["client_secret_basic"],
			}),
		);
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	issuer = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
	await new Promise((resolve) => server.close(resolve));
});

/** Ada, signed in, owns the Analytical organization. */
async function setup(domainVerification = true) {
	const { client, auth } = await getTestInstance(
		{
			trustedOrigins: [issuer],
			plugins: [
				organization(),
				sso({
					allowedPrivateOrigins: [issuer],
					domainVerification: { enabled: domainVerification },
				}),
			],
		},
		{
			clientOptions: {
				plugins: [
					organizationClient(),
					// The client's types only: the server decides what it answers.
					ssoClient({ domainVerification: { enabled: true } }),
					cookieJar(),
				],
			},
		},
	);
	await client.signUp.email(ada);
	const created = await client.organization.create({
		name: "Analytical",
		slug: "analytical",
	});
	const organizationId = created.data!.id;
	const onChange = vi.fn();
	const options = {
		organizationId,
		baseURL: BASE,
		domainVerification,
		onChange,
	};
	return {
		client,
		auth,
		organizationId,
		onChange,
		handlers: ssoConnectionsHandlers(client, options),
		load: () => loadSsoConnections(client, options),
	};
}

describe("SSO connections", () => {
	it("names the app's own addresses for a connection before it exists", async () => {
		const { handlers } = await setup();
		expect(handlers.appValues("k1x9", "oidc")).toEqual({
			redirectUrl: `${BASE}/sso/callback/sso-k1x9`,
		});
		expect(handlers.appValues("k1x9", "saml")).toEqual({
			acsUrl: `${BASE}/sso/saml2/sp/acs/sso-k1x9`,
			entityId: `${BASE}/sso/saml2/sp/metadata?providerId=sso-k1x9`,
			metadataUrl: `${BASE}/sso/saml2/sp/metadata?providerId=sso-k1x9`,
		});
	});

	it("adds an OpenID Connect connection, keeps its secret out of what it loads, proves the domain and removes it", async () => {
		const { handlers, load, onChange } = await setup();
		expect((await load()).connections).toEqual([]);

		const added = await handlers.onAdd({
			key: "oidc1",
			type: "oidc",
			domain: "analytical.example",
			issuer,
			clientId: "analytical-client-4f2a",
			clientSecret: "never-shown-again",
		});
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(added).toEqual({
			id: "sso-oidc1",
			dnsRecords: [
				{
					type: "TXT",
					name: "_entro-auth-token-sso-oidc1.analytical.example",
					value: expect.any(String),
				},
			],
		});
		const token = added?.dnsRecords?.[0]?.value;

		const loaded = await load();
		expect(loaded.connections).toEqual([
			{
				id: "sso-oidc1",
				domain: "analytical.example",
				type: "oidc",
				provider: issuer,
				domainVerified: false,
				detail: "Client ID ending 4f2a",
			},
		]);
		expect(JSON.stringify(loaded)).not.toContain("never-shown-again");
		expect(JSON.stringify(added)).not.toContain("never-shown-again");

		// The same record again, while its token is valid.
		expect(await handlers.onRequestDomainVerification?.("sso-oidc1")).toEqual(
			added?.dnsRecords,
		);

		// No record yet: the server's refusal, in its words.
		dns.resolveTxt.mockResolvedValueOnce([]);
		await expect(handlers.onVerifyDomain?.("sso-oidc1")).rejects.toThrow(
			"Unable to verify domain ownership for analytical.example",
		);
		dns.resolveTxt.mockResolvedValueOnce([[token]]);
		await handlers.onVerifyDomain?.("sso-oidc1");
		expect(dns.resolveTxt).toHaveBeenLastCalledWith(
			"_entro-auth-token-sso-oidc1.analytical.example",
		);
		expect((await load()).connections[0]?.domainVerified).toBe(true);

		await handlers.onRemove("sso-oidc1");
		expect((await load()).connections).toEqual([]);
	});

	it("tests a connection, and says in words why one fails", async () => {
		const { handlers, auth } = await setup(false);
		await handlers.onAdd({
			key: "oidc1",
			type: "oidc",
			domain: "analytical.example",
			issuer,
			clientId: "client-4f2a",
			clientSecret: "never-shown-again",
		});
		await handlers.onAdd({
			key: "saml1",
			type: "saml",
			domain: "engine.example",
			source: "metadata",
			metadata: IDP_METADATA,
		});
		const { onTest } = handlers;
		if (!onTest) throw new Error("No test action");
		await expect(onTest("sso-oidc1")).resolves.toBeUndefined();
		await expect(onTest("sso-saml1")).resolves.toBeUndefined();

		discoverable = false;
		try {
			// The connection holds the endpoints it read when it was made, and a
			// sign-in reads the document no more: its absence fails nothing.
			await expect(onTest("sso-oidc1")).resolves.toBeUndefined();
			// Without its token endpoint a sign-in has to read the document.
			const { adapter } = await auth.$context;
			const stored = await adapter.findOne<{ oidcConfig: string }>({
				model: "ssoProvider",
				where: [{ field: "providerId", value: "sso-oidc1" }],
			});
			const { tokenEndpoint: _, ...rest } = JSON.parse(
				stored!.oidcConfig,
			) as Record<string, unknown>;
			await adapter.update({
				model: "ssoProvider",
				where: [{ field: "providerId", value: "sso-oidc1" }],
				update: { oidcConfig: JSON.stringify(rest) },
			});
			await expect(onTest("sso-oidc1")).rejects.toMatchObject({
				message: "The provider has no discovery document at its issuer",
				code: "discovery_not_found",
			});
		} finally {
			discoverable = true;
		}
		await expect(onTest("sso-unknown")).rejects.toThrow("Provider not found");
	});

	it("adds SAML connections from metadata and by hand", async () => {
		const { handlers, load } = await setup(false);
		const fromMetadata = await handlers.onAdd({
			key: "saml1",
			type: "saml",
			domain: "analytical.example",
			source: "metadata",
			metadata: IDP_METADATA,
		});
		// Without domain verification there is no record to publish, and
		// nothing to verify.
		expect(fromMetadata).toEqual({ id: "sso-saml1" });
		expect(handlers).not.toHaveProperty("onVerifyDomain");
		await handlers.onAdd({
			key: "saml2",
			type: "saml",
			domain: "engine.example",
			source: "manual",
			signInUrl: "https://idp.engine.example/sso",
			idpEntityId: "https://idp.engine.example",
			certificate: `-----BEGIN CERTIFICATE-----\n${CERTIFICATE}\n-----END CERTIFICATE-----`,
		});
		const { connections } = await load();
		expect(connections).toEqual(
			expect.arrayContaining([
				{
					id: "sso-saml1",
					domain: "analytical.example",
					type: "saml",
					provider: "https://idp.analytical.example/sso/redirect",
				},
				{
					id: "sso-saml2",
					domain: "engine.example",
					type: "saml",
					provider: "https://idp.engine.example/sso",
				},
			]),
		);
	});

	it("puts the server's refusals under the field they are about", async () => {
		const { handlers } = await setup();
		const untrusted = handlers.onAdd({
			key: "oidc2",
			type: "oidc",
			domain: "analytical.example",
			issuer: "https://login.untrusted.example",
			clientId: "id",
			clientSecret: "secret",
		});
		await expect(untrusted).rejects.toMatchObject({
			name: "FieldError",
			field: "issuer",
			message: expect.stringContaining("not trusted"),
		});

		const noSignIn = handlers.onAdd({
			key: "saml3",
			type: "saml",
			domain: "analytical.example",
			source: "metadata",
			metadata: IDP_METADATA.replace(/<md:SingleSignOnService[^>]*>/g, ""),
		});
		await expect(noSignIn).rejects.toMatchObject({
			name: "FieldError",
			field: "metadata",
		});

		const noCertificate = handlers.onAdd({
			key: "saml4",
			type: "saml",
			domain: "analytical.example",
			source: "manual",
			signInUrl: "https://idp.analytical.example/sso",
			idpEntityId: "https://idp.analytical.example",
			certificate: "",
		});
		await expect(noCertificate).rejects.toMatchObject({
			name: "FieldError",
			field: "certificate",
		});

		// A key the block did not make never reaches the server.
		await expect(
			handlers.onAdd({
				key: "../other",
				type: "oidc",
				domain: "analytical.example",
				issuer,
				clientId: "id",
				clientSecret: "secret",
			}),
		).rejects.toThrow("Not a connection key: ../other");
	});

	it("names the client plugin it is missing", async () => {
		const client = {} as SsoConnectionsClient;
		const options = { baseURL: BASE };
		expect(() => ssoConnectionsHandlers(client, options)).toThrow(
			"Add ssoClient() to the auth client's plugins.",
		);
		await expect(loadSsoConnections(client, options)).rejects.toThrow(
			"Add ssoClient() to the auth client's plugins.",
		);
	});
});
