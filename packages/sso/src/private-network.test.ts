import { getTestInstance } from "entro-auth/test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sso } from ".";
import type { OIDCConfig, SSOOptions } from "./types";

const { lookupMock, environment } = vi.hoisted(() => ({
	lookupMock: vi.fn(),
	environment: { development: false },
}));
vi.mock("node:dns/promises", () => ({ lookup: lookupMock }));
vi.mock("@entro-auth/core/env", async (importActual) => ({
	...(await importActual<typeof import("@entro-auth/core/env")>()),
	isDevelopment: () => environment.development,
}));

const IDP = "https://idp.example.com";
const PUBLIC_ADDRESS = "93.184.216.34";

/** What each host name resolves to. Any other name is public. */
const dns = new Map<string, string>();
/** Every URL the server requested, in order. */
let requested: string[];
/** The identity provider's answers, by URL. */
let answers: Map<string, () => Response | Promise<Response>>;

const discoveryDocument = (overrides: Record<string, string> = {}) => ({
	issuer: IDP,
	authorization_endpoint: `${IDP}/authorize`,
	token_endpoint: `${IDP}/token`,
	jwks_uri: `${IDP}/jwks`,
	userinfo_endpoint: `${IDP}/userinfo`,
	...overrides,
});

beforeEach(() => {
	environment.development = false;
	dns.clear();
	requested = [];
	answers = new Map([
		[
			`${IDP}/.well-known/openid-configuration`,
			() => Response.json(discoveryDocument()),
		],
	]);
	lookupMock.mockImplementation(async (host: string) => {
		const address = dns.get(host) ?? PUBLIC_ADDRESS;
		return [{ address, family: address.includes(":") ? 6 : 4 }];
	});
	vi.stubGlobal(
		"fetch",
		vi.fn(async (input: RequestInfo | URL) => {
			const url = input instanceof Request ? input.url : String(input);
			requested.push(url);
			const answer = answers.get(url);
			if (!answer) throw new Error(`nothing answers at ${url}`);
			return answer();
		}),
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

async function setup(
	options: SSOOptions = {},
	trustedOrigins: string[] = [IDP],
) {
	const warnings: string[] = [];
	const instance = await getTestInstance({
		trustedOrigins,
		logger: {
			level: "warn",
			log: (level, message, ...args) => {
				if (level === "warn")
					warnings.push(
						[message, ...args.map((a) => JSON.stringify(a))].join(),
					);
			},
		},
		plugins: [sso(options)],
	});
	const { headers, user } = await instance.signInWithTestUser();
	const endpoints = {
		authorizationEndpoint: `${IDP}/authorize`,
		tokenEndpoint: `${IDP}/token`,
		jwksEndpoint: `${IDP}/jwks`,
	};
	return {
		...instance,
		warnings,
		register: (
			oidcConfig: Partial<OIDCConfig> & { skipDiscovery?: boolean },
			issuer = IDP,
		) =>
			instance.auth.api.registerSSOProvider({
				body: {
					issuer,
					domain: "acme.com",
					providerId: "acme",
					oidcConfig: {
						clientId: "client",
						clientSecret: "secret",
						...(oidcConfig.skipDiscovery && endpoints),
						...oidcConfig,
					},
				},
				headers,
			}),
		update: (oidcConfig: Partial<OIDCConfig>) =>
			instance.auth.api.updateSSOProvider({
				body: { providerId: "acme", oidcConfig },
				headers,
			}),
		/** A provider written before the check existed. */
		store: async (oidcConfig: Partial<OIDCConfig>) => {
			const { adapter } = await instance.auth.$context;
			await adapter.create({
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
						discoveryEndpoint: `${IDP}/.well-known/openid-configuration`,
						...endpoints,
						...oidcConfig,
					}),
				},
			});
		},
		signIn: () =>
			instance.auth.api.signInSSO({
				body: { providerId: "acme", callbackURL: "/dashboard" },
			}),
		/** Signs in at the identity provider and returns the callback's redirect. */
		callback: async (beforeCallback: () => void) => {
			const start = await instance.auth.api.signInSSO({
				body: { providerId: "acme", callbackURL: "/dashboard" },
				asResponse: true,
			});
			const { url } = (await start.json()) as { url: string };
			const state = new URL(url).searchParams.get("state");
			const cookie = start.headers
				.getSetCookie()
				.map((value) => value.split(";")[0])
				.join("; ");
			beforeCallback();
			const response = await instance.auth.handler(
				new Request(
					`http://localhost:3000/api/auth/sso/callback/acme?code=code&state=${state}`,
					{ headers: { cookie } },
				),
			);
			return new URL(
				response.headers.get("location") ?? "",
				"http://localhost:3000",
			);
		},
	};
}

const refusedForRegistrant = {
	status: "BAD_REQUEST",
	body: {
		code: "discovery_private_host",
		message: expect.stringContaining("allowedPrivateOrigins"),
	},
};
const refusedAtSignIn = {
	status: "BAD_REQUEST",
	body: { code: "SSO_PROVIDER_PRIVATE_ADDRESS" },
};

describe("registering a provider on a private network", () => {
	it.each([
		["IPv4 loopback", "http://127.0.0.1:8080"],
		["localhost", "http://localhost:8080"],
		["a .localhost name", "http://idp.localhost:8080"],
		["RFC 1918 10/8", "https://10.0.0.5"],
		["RFC 1918 172.16/12", "https://172.16.0.5"],
		["RFC 1918 192.168/16", "https://192.168.1.5"],
		["link-local (cloud metadata)", "http://169.254.169.254"],
		["the unspecified address", "http://0.0.0.0:8080"],
		["a cloud metadata name", "http://metadata.google.internal"],
		["IPv6 loopback", "http://[::1]:8080"],
		["IPv6 unique-local", "https://[fd00::5]"],
		["IPv6 link-local", "https://[fe80::5]"],
		["IPv4-mapped private", "https://[::ffff:10.0.0.5]"],
		["IPv4-mapped loopback", "https://[::ffff:127.0.0.1]"],
		["IPv4-mapped link-local", "https://[::ffff:169.254.169.254]"],
	])(
		"is refused for %s, also when trustedOrigins lists it",
		async (_, origin) => {
			const { register } = await setup({}, [IDP, origin]);
			await expect(
				register({ skipDiscovery: true, tokenEndpoint: `${origin}/token` }),
			).rejects.toMatchObject(refusedForRegistrant);
		},
	);

	it.each(["127.0.0.1", "10.0.0.5", "169.254.169.254", "::1", "fd00::5"])(
		"is refused for a name that resolves to %s, without telling the address",
		async (address) => {
			dns.set("sso.acme.com", address);
			const { register } = await setup();
			const refusal = register({
				skipDiscovery: true,
				tokenEndpoint: "https://sso.acme.com/token",
			});
			await expect(refusal).rejects.toMatchObject(refusedForRegistrant);
			await expect(refusal).rejects.toMatchObject({
				body: { message: expect.not.stringContaining(address) },
			});
		},
	);

	it.each([
		"tokenEndpoint",
		"userInfoEndpoint",
		"jwksEndpoint",
		"discoveryEndpoint",
	] as const)("checks what the %s resolves to", async (endpoint) => {
		dns.set("sso.acme.com", "10.0.0.5");
		const { register } = await setup();
		await expect(
			register({
				skipDiscovery: true,
				[endpoint]: "https://sso.acme.com/endpoint",
			}),
		).rejects.toMatchObject({
			body: {
				code: "discovery_private_host",
				message: expect.stringContaining(endpoint),
			},
		});
	});

	it("is refused before the discovery document is requested", async () => {
		dns.set("idp.example.com", "10.0.0.5");
		const { register } = await setup();
		await expect(register({})).rejects.toMatchObject(refusedForRegistrant);
		expect(requested).toEqual([]);
	});

	it("is refused when discovery names a private endpoint", async () => {
		dns.set("inside.example.com", "10.0.0.5");
		answers.set(`${IDP}/.well-known/openid-configuration`, () =>
			Response.json(
				discoveryDocument({
					token_endpoint: "https://inside.example.com/token",
				}),
			),
		);
		const { register } = await setup({}, [IDP, "https://inside.example.com"]);
		await expect(register({})).rejects.toMatchObject({
			body: {
				code: "discovery_private_host",
				message: expect.stringContaining("tokenEndpoint"),
			},
		});
	});

	it("is refused for an issuer that sign-in would have to discover from", async () => {
		dns.set("sso.acme.com", "10.0.0.5");
		const { register } = await setup();
		await expect(
			register(
				{ skipDiscovery: true, tokenEndpoint: undefined },
				"https://sso.acme.com",
			),
		).rejects.toMatchObject(refusedForRegistrant);
	});

	it("leaves the authorization endpoint, which only the browser opens, to trustedOrigins", async () => {
		const authorizationEndpoint = "https://10.0.0.5/authorize";
		const trusted = await setup({}, [IDP, "https://10.0.0.5"]);
		await expect(
			trusted.register({ skipDiscovery: true, authorizationEndpoint }),
		).resolves.toMatchObject({ providerId: "acme" });

		const untrusted = await setup();
		await expect(
			untrusted.register({ skipDiscovery: true, authorizationEndpoint }),
		).rejects.toMatchObject(refusedForRegistrant);
	});

	it("does not touch a provider on public addresses", async () => {
		const { register, signIn, warnings } = await setup();
		await expect(register({})).resolves.toMatchObject({ providerId: "acme" });
		const { url } = await signIn();
		expect(url).toContain(`${IDP}/authorize`);
		expect(warnings).toEqual([]);
	});
});

describe("updating a provider", () => {
	it.each([
		["a private address", "https://10.0.0.5"],
		["a name that resolves to one", "https://sso.acme.com"],
	])("is refused for %s", async (_, origin) => {
		dns.set("sso.acme.com", "10.0.0.5");
		const { register, update } = await setup({}, [IDP, "https://10.0.0.5"]);
		await register({ skipDiscovery: true });
		await expect(
			update({ jwksEndpoint: `${origin}/jwks` }),
		).rejects.toMatchObject(refusedForRegistrant);
	});
});

describe("a stored provider with a private address", () => {
	it.each([
		["an address", "https://10.0.0.5"],
		["a name that resolves to one", "https://sso.acme.com"],
	])("is refused at sign-in for %s, and logged", async (_, origin) => {
		dns.set("sso.acme.com", "10.0.0.5");
		const { store, signIn, warnings } = await setup({}, [IDP, origin]);
		await store({
			tokenEndpoint: `${origin.replace("://", "://user:hunter2@")}/token?key=abc`,
		});

		await expect(signIn()).rejects.toMatchObject(refusedAtSignIn);

		const [warning, ...others] = warnings.filter((line) =>
			line.includes("allowedPrivateOrigins"),
		);
		expect(others).toEqual([]);
		expect(warning).toContain('"acme"');
		expect(warning).toContain("tokenEndpoint");
		expect(warning).toContain(origin);
		expect(warnings.join()).not.toMatch(/hunter2|key=abc/);
	});

	it("tells the visitor neither the address nor the option", async () => {
		dns.set("sso.acme.com", "10.0.0.5");
		const { store, signIn } = await setup();
		await store({ tokenEndpoint: "https://sso.acme.com/token" });
		await expect(signIn()).rejects.toMatchObject({
			body: {
				message: expect.not.stringMatching(
					/10\.0\.0\.5|sso\.acme\.com|allowedPrivateOrigins/,
				),
			},
		});
	});

	it("is refused before a missing endpoint is discovered", async () => {
		dns.set("idp.example.com", "10.0.0.5");
		const { store, signIn } = await setup();
		await store({ tokenEndpoint: undefined });
		await expect(signIn()).rejects.toMatchObject(refusedAtSignIn);
		expect(requested).toEqual([]);
	});
});

describe("a name that starts to resolve to a private address", () => {
	const hosts = {
		tokenEndpoint: "https://token.example.com/token",
		jwksEndpoint: "https://jwks.example.com/jwks",
		userInfoEndpoint: "https://userinfo.example.com/userinfo",
	};
	const refusal = (location: URL) => location.searchParams.get("error");

	it("is refused by the callback before the code is exchanged", async () => {
		const { store, callback, warnings } = await setup();
		await store(hosts);
		const location = await callback(() => dns.set("token.example.com", "::1"));
		expect(refusal(location)).toBe("SSO_PROVIDER_PRIVATE_ADDRESS");
		expect(requested).toEqual([]);
		expect(warnings.join()).toContain("allowedPrivateOrigins");
	});

	it("is refused for the token request itself", async () => {
		const { store, callback } = await setup();
		await store(hosts);
		const location = await callback(() => {
			// Public for the check that starts the callback, private right after.
			let lookups = 0;
			lookupMock.mockImplementation(async () => {
				lookups++;
				return [
					{ address: lookups > 3 ? "10.0.0.5" : PUBLIC_ADDRESS, family: 4 },
				];
			});
		});
		expect(refusal(location)).toBe("SSO_PROVIDER_PRIVATE_ADDRESS");
		expect(requested).toEqual([]);
	});

	it.each(["jwksEndpoint", "userInfoEndpoint"] as const)(
		"is refused for the %s after the code is exchanged",
		async (endpoint) => {
			const { privateKey, publicKey } = await generateKeyPair("RS256");
			const idToken = await new SignJWT({ sub: "user", email: "u@acme.com" })
				.setProtectedHeader({ alg: "RS256", kid: "key" })
				.setIssuer(IDP)
				.setAudience("client")
				.setIssuedAt()
				.setExpirationTime("5m")
				.sign(privateKey);
			const jwk = { ...(await exportJWK(publicKey)), kid: "key", alg: "RS256" };
			answers.set(hosts.jwksEndpoint, () => Response.json({ keys: [jwk] }));
			answers.set(hosts.tokenEndpoint, () => {
				dns.set(new URL(hosts[endpoint]).hostname, "10.0.0.5");
				return Response.json({
					access_token: "access",
					token_type: "Bearer",
					id_token: idToken,
				});
			});
			const { store, callback } = await setup();
			await store(hosts);

			const location = await callback(() => {});

			expect(refusal(location)).toBe("SSO_PROVIDER_PRIVATE_ADDRESS");
			expect(requested).toContain(hosts.tokenEndpoint);
			expect(requested).not.toContain(hosts[endpoint]);
		},
	);
});

describe("allowedPrivateOrigins", () => {
	it.each([
		["an address", "https://10.0.0.5"],
		["a name that resolves to one", "https://sso.acme.com"],
		["loopback with a port", "http://localhost:8080"],
	])("lets %s through", async (_, origin) => {
		dns.set("sso.acme.com", "10.0.0.5");
		const { register, update, signIn, warnings } = await setup({
			allowedPrivateOrigins: [`${origin}/`],
		});
		await register({ skipDiscovery: true, tokenEndpoint: `${origin}/token` });
		await update({ userInfoEndpoint: `${origin}/userinfo` });
		const { url } = await signIn();
		expect(url).toContain(`${IDP}/authorize`);
		expect(warnings).toEqual([]);
	});

	it("lets discovery through for an origin that is also trusted", async () => {
		dns.set("idp.example.com", "10.0.0.5");
		const { register } = await setup({ allowedPrivateOrigins: [IDP] });
		await expect(register({})).resolves.toMatchObject({ providerId: "acme" });
		expect(requested).toEqual([`${IDP}/.well-known/openid-configuration`]);
	});

	it.each(["https://10.0.0.5:8443", "http://10.0.0.5", "https://10.0.0.6"])(
		"does not cover %s when https://10.0.0.5 is allowed",
		async (origin) => {
			const { register } = await setup({
				allowedPrivateOrigins: ["https://10.0.0.5"],
			});
			await expect(
				register({ skipDiscovery: true, tokenEndpoint: `${origin}/token` }),
			).rejects.toMatchObject(refusedForRegistrant);
		},
	);

	it.each([
		"idp.acme.internal",
		"ldap://10.0.0.5",
		"https://10.0.0.5/realms/acme",
		"https://*.acme.internal",
		"https://user:pass@10.0.0.5",
	])("throws at start for %s, which is not an origin", (origin) => {
		expect(() => sso({ allowedPrivateOrigins: [origin] })).toThrow(TypeError);
	});
});

describe("a redirect to a private address", () => {
	const inside = "http://169.254.169.254/latest/meta-data/";
	const redirect = () =>
		new Response(null, { status: 302, headers: { location: inside } });

	it("is refused by discovery", async () => {
		answers.set(`${IDP}/.well-known/openid-configuration`, redirect);
		const { register } = await setup();
		await expect(register({})).rejects.toMatchObject({
			body: { code: "oidc_endpoint_redirect" },
		});
		expect(requested).toEqual([`${IDP}/.well-known/openid-configuration`]);
	});

	it("is refused by the token request", async () => {
		answers.set(`${IDP}/token`, redirect);
		const { store, callback } = await setup();
		await store({});
		const location = await callback(() => {});
		expect(location.searchParams.get("error")).toBe("invalid_provider");
		expect(requested).toEqual([`${IDP}/token`]);
	});
});

describe("loopback in development", () => {
	const local = "http://localhost:8080";

	beforeEach(() => {
		environment.development = true;
	});

	it("is allowed for an origin in trustedOrigins, as before", async () => {
		const { register, signIn } = await setup({}, [IDP, local]);
		await register({ skipDiscovery: true, tokenEndpoint: `${local}/token` });
		await expect(signIn()).resolves.toMatchObject({ redirect: true });
	});

	it("is refused for an origin that is not in trustedOrigins", async () => {
		const { register } = await setup();
		await expect(
			register({ skipDiscovery: true, tokenEndpoint: `${local}/token` }),
		).rejects.toMatchObject(refusedForRegistrant);
	});

	it.each(["https://10.0.0.5", "http://169.254.169.254"])(
		"does not extend to %s",
		async (origin) => {
			const { register } = await setup({}, [IDP, origin]);
			await expect(
				register({ skipDiscovery: true, tokenEndpoint: `${origin}/token` }),
			).rejects.toMatchObject(refusedForRegistrant);
		},
	);
});
