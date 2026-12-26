import type {
	AuthContext,
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro-auth/core";
import { APIError } from "entro-auth/api";
import { generateRandomString } from "entro-auth/crypto";
import { createAuthorizationURL } from "entro-auth/oauth2";
import type { JwtOptions } from "entro-auth/plugins";
import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import type { JWTPayload } from "jose";
import {
	CompactSign,
	decodeJwt,
	decodeProtectedHeader,
	exportJWK,
	generateKeyPair,
	SignJWT,
} from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { extendOAuthProvider } from "./extensions";
import type {
	OAuthIdJagAudience,
	OAuthIdJagIssuanceOptions,
	OAuthIdJagIssuanceRequest,
} from "./id-jag";
import {
	ID_JAG_GRANT_PROFILE,
	ID_JAG_JWT_TYPE,
	ID_JAG_TOKEN_TYPE,
	ID_TOKEN_TYPE,
	JWT_BEARER_GRANT_TYPE,
	JWT_DPOP_GRANT_TYPE,
} from "./id-jag";
import type {
	OAuthIdentityAssertionGrantOptions,
	OAuthTrustedIdJagIssuer,
} from "./id-jag-grant";
import { oauthIdentityAssertionGrant } from "./id-jag-grant";
import { oauthProvider } from "./oauth";
import { createDpopKey, createDpopProof } from "./test-utils/dpop";
import {
	ACCESS_TOKEN_TYPE,
	oauthTokenExchange,
	TOKEN_EXCHANGE_GRANT_TYPE,
} from "./token-exchange";
import type { OAuthAuthorizationDetail, OAuthOptions, Scope } from "./types";

// Plain HTTP: the test instance reads its session cookie by its unprefixed name.
const idpIssuer = "http://idp.example.com";
const rasIssuer = "http://ras.example.com";
const otherIssuer = "https://other-ras.example.com";
const mcp = "https://mcp.example.com";
const REFRESH_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:refresh_token";
const idpTokenUrl = `${idpIssuer}/api/auth/oauth2/token`;
const rasTokenUrl = `${rasIssuer}/api/auth/oauth2/token`;
const redirectUri = "https://agent.example.com/callback";
const relyingPartyRedirectUri = "https://ras.example.com/api/auth/callback/idp";
const providerId = "acme-idp";

type TokenResponse = {
	access_token: string;
	token_type: string;
	issued_token_type?: string;
	refresh_token?: string;
	id_token?: string;
	expires_in: number;
	scope: string;
};
type OAuthError = { error?: string; error_description?: string } | null;

// The draft's own example of a location, a path under an API (§4.3.4.2).
const channels = `${mcp}/channels`;
const chatRead = z.strictObject({
	type: z.literal("chat_read"),
	actions: z.array(z.enum(["read", "write"])).optional(),
	locations: z.array(z.string()).optional(),
});
const chatDetail = {
	type: "chat_read",
	actions: ["read"],
	locations: [channels],
};
/** Declares the type `chat_read` for either side. */
const chatTypes = {
	authorizationDetailsTypes: {
		chat_read: {
			validate: (detail: OAuthAuthorizationDetail) =>
				chatRead.safeParse(detail).data,
		},
	},
};
const invalidDetails = {
	error: "invalid_authorization_details",
	error_description:
		"authorization_details is malformed, has an unsupported type, or is invalid for its type",
};

/** SHA-256 thumbprints two client certificates would have. */
const certificate = "A4DtL2JmUMhAsvJj5tKyn64SqzmuXbMrJa0n761y5v0";
const otherCertificate = "bwcK0esc3ACC3DB2Y5_lESsXE8o9ltc05O89jdN-dg2";

/** A SHA-256 thumbprint as many proxies give it, which `x5t#S256` is not. */
const hexThumbprint = "ab".repeat(32);

/** Reads the certificate thumbprint a TLS-terminating proxy would set. */
const fromProxy = {
	getClientCertificateThumbprint: (ctx: GenericEndpointContext) =>
		ctx.headers?.get("x-client-cert-s256"),
};
const overTls = (thumbprint: string) => ({ "x-client-cert-s256": thumbprint });

const assertionMethod = "test_certificate_jwt";
const assertionType = "urn:entro-auth:test:client-assertion-type:certificate";
/** The parameters a client of {@link certificateStrategy} authenticates with. */
const certificateAssertion = {
	client_assertion_type: assertionType,
	client_assertion: "signed",
};

/** Client authentication that proves a certificate along with the client. */
const certificateStrategy = (thumbprint: string) =>
	({
		id: "test-certificate-strategy",
		init(ctx) {
			extendOAuthProvider(ctx, {
				clientAuthentication: {
					[assertionMethod]: {
						assertionTypes: [assertionType],
						authenticate: async ({ clientId }) => ({
							clientId: clientId!,
							confirmation: { "x5t#S256": thumbprint },
						}),
					},
				},
			});
		},
	}) satisfies EntroAuthPlugin;

/** Posts a form to an instance's endpoint through its own handler. */
function formPoster(client: {
	$fetch: <T>(
		path: string,
		init: {
			method: string;
			body: URLSearchParams;
			headers: Record<string, string>;
		},
	) => Promise<{ data: T | null; error: unknown }>;
}) {
	return async <T>(
		path: string,
		body: Record<string, string | string[]>,
		headers: Record<string, string> = {},
	) => {
		const form = new URLSearchParams();
		for (const [key, value] of Object.entries(body)) {
			for (const v of [value].flat()) form.append(key, v);
		}
		const result = await client.$fetch<T>(path, {
			method: "POST",
			body: form,
			headers: {
				"content-type": "application/x-www-form-urlencoded",
				...headers,
			},
		});
		return { data: result.data, error: result.error as OAuthError };
	};
}

/** Routes the authorization server's outbound requests to the given handlers. */
function routeFetch(routes: Record<string, () => Promise<Response>>) {
	const realFetch = globalThis.fetch;
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async (input, init) => {
			const url =
				typeof input === "string"
					? input
					: input instanceof URL
						? input.href
						: input.url;
			const route = routes[url];
			return route ? route() : realFetch(input, init);
		});
}

afterEach(() => {
	vi.restoreAllMocks();
});

/**
 * An identity provider issues ID-JAGs for the resource authorization server
 * (RAS). Each boot serves the IdP's keys at its own URL, since key sets are
 * cached by URL across tests.
 */
async function boot({
	idJag = {},
	trusted = {},
	linkUser = true,
	idpKeys = { keyPairConfig: { alg: "ES256" } },
	agentClient = {},
	pairwise = false,
	rasGrantTypes = [JWT_BEARER_GRANT_TYPE],
	rasProvider = {},
	rasGrant = {},
	rasPlugins = [],
	otherIssuers = [],
	rasClientResources = [mcp],
	idpAudience = {},
	idpPlugins = [],
	agentCredentials,
}: {
	idJag?: Partial<OAuthIdJagIssuanceOptions>;
	trusted?: Partial<OAuthTrustedIdJagIssuer>;
	linkUser?: boolean;
	/** `null` leaves the JWT plugin's default algorithm. */
	idpKeys?: JwtOptions["jwks"] | null;
	/** Extra registration fields for the agent's client at the IdP. */
	agentClient?: Record<string, unknown>;
	/** Gives the IdP a pairwise secret, for clients that ask for pairwise subjects. */
	pairwise?: boolean;
	/** The grants the RAS's clients are registered for. */
	rasGrantTypes?: string[];
	/** Extra OAuth provider options at the RAS. */
	rasProvider?: Partial<OAuthOptions<Scope[]>>;
	/** Extra ID-JAG grant options at the RAS. */
	rasGrant?: Partial<OAuthIdentityAssertionGrantOptions>;
	rasPlugins?: EntroAuthPlugin[];
	/** The resources the RAS's clients are linked to. */
	rasClientResources?: string[];
	/** Issuers the RAS trusts besides the IdP. */
	otherIssuers?: OAuthTrustedIdJagIssuer[];
	/** Extra settings of the RAS as an audience of the IdP. */
	idpAudience?: Partial<OAuthIdJagAudience>;
	idpPlugins?: EntroAuthPlugin[];
	/** What the agent authenticates with at the IdP instead of its secret. */
	agentCredentials?: Record<string, string>;
} = {}) {
	const clientIds: Record<string, string> = {};
	const idpOptions = {
		loginPage: "/login",
		consentPage: "/consent",
		scopes: ["openid", "profile", "email", "offline_access"],
		...(pairwise
			? { pairwiseSecret: "a-pairwise-secret-of-at-least-32-chars" }
			: {}),
	} as OAuthOptions<Scope[]>;
	const idp = await getTestInstance({
		baseURL: idpIssuer,
		plugins: [
			jwt({
				jwt: { issuer: idpIssuer },
				jwks: idpKeys ?? undefined,
			}),
			oauthProvider(idpOptions),
			oauthTokenExchange({
				idJag: {
					audiences: [
						{
							issuer: rasIssuer,
							resources: [mcp],
							clientIds,
							...idpAudience,
						},
						{ issuer: otherIssuer },
					],
					...idJag,
				},
			}),
			...idpPlugins,
		],
	});
	const jwksUri = `${idpIssuer}/keys/${generateRandomString(12)}`;
	const rasOptions = {
		loginPage: "/login",
		consentPage: "/consent",
		scopes: ["openid", "profile", "email", "offline_access", "read", "write"],
		resources: [mcp],
		clientPrivileges: () => true,
		...rasProvider,
	} as OAuthOptions<Scope[]>;
	const ras = await getTestInstance({
		baseURL: rasIssuer,
		plugins: [
			jwt({ jwt: { issuer: rasIssuer } }),
			oauthProvider(rasOptions),
			oauthIdentityAssertionGrant({
				trustedIssuers: [
					{ issuer: idpIssuer, jwksUri, providerId, ...trusted },
					...otherIssuers,
				],
				...rasGrant,
			}),
			...rasPlugins,
		],
	});
	const fetchSpy = routeFetch({
		[jwksUri]: () =>
			idp.auth.handler(new Request(`${idpIssuer}/api/auth/jwks`)),
	});

	const idpHeaders = (await idp.signInWithTestUser()).headers;
	const agent = await idp.auth.api.adminCreateOAuthClient({
		headers: idpHeaders,
		body: {
			token_endpoint_auth_method: "client_secret_post",
			redirect_uris: [redirectUri],
			grant_types: [
				"authorization_code",
				"refresh_token",
				TOKEN_EXCHANGE_GRANT_TYPE,
			],
			scope: "openid profile email offline_access",
			skip_consent: true,
			...agentClient,
		},
	});
	const agentAuthentication = agentCredentials ?? {
		client_secret: agent.client_secret!,
	};
	/** Registers the RAS as a relying party that signs its users in at the IdP. */
	const createRelyingParty = (extra: Record<string, unknown> = {}) =>
		idp.auth.api.adminCreateOAuthClient({
			headers: idpHeaders,
			body: {
				token_endpoint_auth_method: "client_secret_post",
				redirect_uris: [relyingPartyRedirectUri],
				grant_types: ["authorization_code"],
				scope: "openid",
				skip_consent: true,
				...extra,
			},
		});
	const rasHeaders = (await ras.signInWithTestUser()).headers;
	const createRasClient = (extra: Record<string, unknown> = {}) =>
		ras.auth.api.adminCreateOAuthClient({
			headers: rasHeaders,
			body: {
				token_endpoint_auth_method: "client_secret_post",
				grant_types: rasGrantTypes,
				scope: "read write",
				resources: rasClientResources,
				...extra,
			},
		});
	const rasAgent = await createRasClient();
	clientIds[agent.client_id] = rasAgent.client_id;

	const idpContext = (await idp.auth.$context) as unknown as AuthContext;
	const rasContext = (await ras.auth.$context) as unknown as AuthContext;
	const idpUser = (await idpContext.internalAdapter.findUserByEmail(
		idp.testUser.email,
	))!.user;
	const rasUser = (await rasContext.internalAdapter.findUserByEmail(
		ras.testUser.email,
	))!.user;
	if (linkUser) {
		await rasContext.internalAdapter.linkAccount({
			userId: rasUser.id,
			providerId,
			accountId: idpUser.id,
		});
	}

	const postIdp = formPoster(idp.client);
	const postRas = formPoster(ras.client);

	/** Signs the IdP user in to a client, the agent by default, and returns its tokens. */
	const idToken = async (
		scopes: string[] = ["openid"],
		client: { client_id: string; client_secret?: string } = agent,
		redirectURI: string = redirectUri,
		headers: Record<string, string> = {},
	) => {
		const codeVerifier = generateRandomString(32);
		const url = await createAuthorizationURL({
			id: "agent",
			options: {
				clientId: client.client_id,
				clientSecret: client.client_secret,
				redirectURI,
			},
			redirectURI: "",
			authorizationEndpoint: `${idpIssuer}/api/auth/oauth2/authorize`,
			state: "state",
			scopes,
			codeVerifier,
		});
		let location = "";
		await idp.client.$fetch(url.toString(), {
			headers: idpHeaders,
			onError(context) {
				location = context.response.headers.get("Location") ?? "";
			},
		});
		const code = new URL(location).searchParams.get("code")!;
		const { data } = await postIdp<TokenResponse>(
			"/oauth2/token",
			{
				grant_type: "authorization_code",
				code,
				code_verifier: codeVerifier,
				redirect_uri: redirectURI,
				client_id: client.client_id,
				...(client === agent
					? agentAuthentication
					: { client_secret: client.client_secret! }),
			},
			headers,
		);
		return data!;
	};

	/** The agent trades an ID token for an ID-JAG at the IdP. */
	const requestIdJag = async (
		extra: Record<string, string | string[]> = {},
		headers: Record<string, string> = {},
	) =>
		postIdp<TokenResponse>(
			"/oauth2/token",
			{
				grant_type: TOKEN_EXCHANGE_GRANT_TYPE,
				requested_token_type: ID_JAG_TOKEN_TYPE,
				client_id: agent.client_id,
				...agentAuthentication,
				subject_token: (await idToken()).id_token!,
				subject_token_type: ID_TOKEN_TYPE,
				audience: rasIssuer,
				resource: mcp,
				scope: "read",
				...extra,
			},
			headers,
		);

	/** A client of the RAS presents an ID-JAG there. */
	const redeem = (
		assertion: string,
		client: { client_id: string; client_secret?: string } = rasAgent,
		extra: Record<string, string> = {},
		headers: Record<string, string> = {},
	) =>
		postRas<TokenResponse>(
			"/oauth2/token",
			{
				grant_type: JWT_BEARER_GRANT_TYPE,
				assertion,
				client_id: client.client_id,
				client_secret: client.client_secret!,
				...extra,
			},
			headers,
		);

	/** Presents an ID-JAG with the grant for DPoP-bound ones, and a proof. */
	const redeemBound = (assertion: string, proof?: string) =>
		redeem(
			assertion,
			rasAgent,
			{ grant_type: JWT_DPOP_GRANT_TYPE },
			proof ? { DPoP: proof } : {},
		);

	return {
		idp,
		ras,
		agent,
		clientIds,
		rasAgent,
		idpUser,
		rasUser,
		idpContext,
		rasContext,
		createRasClient,
		createRelyingParty,
		fetchSpy,
		jwksUri,
		postIdp,
		idToken,
		requestIdJag,
		redeem,
		redeemBound,
	};
}

/** A key pair this test signs its own ID-JAGs with, served at a fresh URL. */
async function craftingIssuer(issuer = "https://crafted-idp.example.com") {
	const jwksUri = `${issuer}/keys/${generateRandomString(12)}`;
	const { publicKey, privateKey } = await generateKeyPair("ES256");
	const jwk = { ...(await exportJWK(publicKey)), kid: "crafted", alg: "ES256" };
	const sign = (
		claims: JWTPayload,
		header: { typ?: string } = { typ: ID_JAG_JWT_TYPE },
	) =>
		new SignJWT(claims)
			.setProtectedHeader({ alg: "ES256", kid: "crafted", ...header })
			.sign(privateKey);
	/** Signs claims given as JSON text, which {@link SignJWT} would copy. */
	const signText = (claims: string) =>
		new CompactSign(new TextEncoder().encode(claims))
			.setProtectedHeader({
				alg: "ES256",
				kid: "crafted",
				typ: ID_JAG_JWT_TYPE,
			})
			.sign(privateKey);
	return {
		issuer,
		jwksUri,
		route: { [jwksUri]: async () => Response.json({ keys: [jwk] }) },
		sign,
		signText,
	};
}

/**
 * @see https://datatracker.ietf.org/doc/draft-ietf-oauth-identity-assertion-authz-grant/
 */
describe("ID-JAG", () => {
	it("issues an ID-JAG at the IdP and redeems it for an access token at the RAS", async () => {
		const { requestIdJag, redeem, idpUser, rasUser, rasAgent } = await boot();
		const { data: issued, error: issueError } = await requestIdJag();
		expect(issueError).toBeNull();
		expect(issued).toMatchObject({
			issued_token_type: ID_JAG_TOKEN_TYPE,
			token_type: "N_A",
			expires_in: 300,
			scope: "read",
		});
		expect(issued?.refresh_token).toBeUndefined();
		expect(decodeProtectedHeader(issued!.access_token)).toMatchObject({
			typ: ID_JAG_JWT_TYPE,
			alg: "ES256",
		});
		const idJag = decodeJwt(issued!.access_token);
		expect(idJag).toMatchObject({
			iss: idpIssuer,
			sub: idpUser.id,
			aud: rasIssuer,
			client_id: rasAgent.client_id,
			resource: mcp,
			scope: "read",
		});
		expect(idJag.jti).toEqual(expect.any(String));
		expect(idJag.exp! - idJag.iat!).toBe(300);
		// The IdP asserts only a verified address.
		expect(idJag.email).toBeUndefined();

		const { data: token, error } = await redeem(issued!.access_token);
		expect(error).toBeNull();
		expect(token).toMatchObject({ token_type: "Bearer", scope: "read" });
		expect(token?.refresh_token).toBeUndefined();
		expect(token?.id_token).toBeUndefined();
		expect(decodeJwt(token!.access_token)).toMatchObject({
			iss: rasIssuer,
			sub: rasUser.id,
			aud: mcp,
			client_id: rasAgent.client_id,
			scope: "read",
		});
	});

	it("signs with the JWT plugin's default algorithm, which the RAS accepts", async () => {
		const { requestIdJag, redeem } = await boot({ idpKeys: null });
		const { data } = await requestIdJag();
		const { alg } = decodeProtectedHeader(data!.access_token);
		expect(["ML-DSA-65", "EdDSA"]).toContain(alg);
		expect((await redeem(data!.access_token)).error).toBeNull();
	});

	it("signs with RS256 when configured, as the draft requires servers to accept", async () => {
		const { requestIdJag, redeem } = await boot({
			idpKeys: { keyPairConfigs: [{ alg: "RS256" }] },
			idJag: { signingAlgorithm: "RS256" },
		});
		const { data, error } = await requestIdJag();
		expect(error).toBeNull();
		expect(decodeProtectedHeader(data!.access_token).alg).toBe("RS256");
		expect((await redeem(data!.access_token)).error).toBeNull();
	});

	describe("id_jag_signing_alg_values_supported", () => {
		/**
		 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-7.1
		 */
		it("lists RS256 when ID-JAGs are signed with it", async () => {
			const { idp, requestIdJag } = await boot({
				idpKeys: { keyPairConfigs: [{ alg: "RS256" }] },
				idJag: { signingAlgorithm: "RS256" },
			});
			const metadata = await idp.auth.api.getOAuthServerConfig();
			expect(metadata).toMatchObject({
				id_jag_signing_alg_values_supported: ["RS256"],
			});
			const { data } = await requestIdJag();
			expect(decodeProtectedHeader(data!.access_token).alg).toBe("RS256");
		});

		it("lists RS256 when the JWT plugin's own algorithm is RS256", async () => {
			const { idp } = await boot({
				idpKeys: { keyPairConfig: { alg: "RS256" } },
			});
			expect(await idp.auth.api.getOAuthServerConfig()).toMatchObject({
				id_jag_signing_alg_values_supported: ["RS256"],
			});
		});

		it("is left out when ID-JAGs are signed with another algorithm", async () => {
			const { idp, requestIdJag } = await boot();
			const metadata = await idp.auth.api.getOAuthServerConfig();
			expect(metadata).not.toHaveProperty(
				"id_jag_signing_alg_values_supported",
			);
			const { data } = await requestIdJag();
			expect(decodeProtectedHeader(data!.access_token).alg).toBe("ES256");
		});

		it("warns at start-up when the JWT plugin does not provision the algorithm", async () => {
			const warn = vi.fn();
			await getTestInstance({
				baseURL: idpIssuer,
				logger: {
					level: "warn",
					log: (level, message) => level === "warn" && warn(message),
				},
				plugins: [
					jwt({
						jwt: { issuer: idpIssuer },
						jwks: { keyPairConfig: { alg: "ES256" } },
					}),
					oauthProvider({
						loginPage: "/login",
						consentPage: "/consent",
					} as OAuthOptions<Scope[]>),
					oauthTokenExchange({
						idJag: {
							audiences: [{ issuer: rasIssuer }],
							signingAlgorithm: "RS256",
						},
					}),
				],
			});
			expect(warn).toHaveBeenCalledWith(
				expect.stringContaining('idJag.signingAlgorithm "RS256" is neither'),
			);
		});
	});

	it("advertises each side only where it is configured", async () => {
		const { idp, ras } = await boot();
		const idpMetadata = await idp.auth.api.getOAuthServerConfig();
		const rasMetadata = await ras.auth.api.getOAuthServerConfig();
		expect(idpMetadata).toMatchObject({
			identity_chaining_requested_token_types_supported: [ID_JAG_TOKEN_TYPE],
		});
		expect(idpMetadata).not.toHaveProperty(
			"authorization_grant_profiles_supported",
		);
		expect(idpMetadata.grant_types_supported).not.toContain(
			JWT_BEARER_GRANT_TYPE,
		);
		expect(rasMetadata).toMatchObject({
			authorization_grant_profiles_supported: [ID_JAG_GRANT_PROFILE],
		});
		expect(rasMetadata.grant_types_supported).toEqual(
			expect.arrayContaining([JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE]),
		);
		expect(idpMetadata.grant_types_supported).not.toContain(
			JWT_DPOP_GRANT_TYPE,
		);
		expect(rasMetadata).not.toHaveProperty(
			"identity_chaining_requested_token_types_supported",
		);
	});

	it("keeps refusing ID-JAG requests when idJag is not configured", async () => {
		const idp = await getTestInstance({
			baseURL: idpIssuer,
			plugins: [
				jwt({ jwt: { issuer: idpIssuer } }),
				oauthProvider({
					loginPage: "/login",
					consentPage: "/consent",
				} as OAuthOptions<Scope[]>),
				oauthTokenExchange(),
			],
		});
		const headers = (await idp.signInWithTestUser()).headers;
		const agent = await idp.auth.api.adminCreateOAuthClient({
			headers,
			body: {
				token_endpoint_auth_method: "client_secret_post",
				grant_types: [TOKEN_EXCHANGE_GRANT_TYPE],
			},
		});
		const { error } = await formPoster(idp.client)<TokenResponse>(
			"/oauth2/token",
			{
				grant_type: TOKEN_EXCHANGE_GRANT_TYPE,
				requested_token_type: ID_JAG_TOKEN_TYPE,
				client_id: agent.client_id,
				client_secret: agent.client_secret!,
				subject_token: "an-access-token",
				subject_token_type: ACCESS_TOKEN_TYPE,
				audience: rasIssuer,
			},
		);
		expect(error).toMatchObject({
			error: "invalid_request",
			error_description: "requested_token_type is not supported",
		});
		const metadata = await idp.auth.api.getOAuthServerConfig();
		expect(metadata).not.toHaveProperty(
			"identity_chaining_requested_token_types_supported",
		);
	});

	describe("issuing", () => {
		it("rejects an audience it has no trust relationship with", async () => {
			const { requestIdJag } = await boot();
			const { error } = await requestIdJag({
				audience: "https://unknown.example.com",
			});
			expect(error).toMatchObject({ error: "invalid_target" });
		});

		/**
		 * An ID-JAG is an assertion for another authorization server. One that
		 * names its own issuer as the audience is an assertion the server could
		 * be handed back as if a trusted issuer had made it.
		 *
		 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant
		 */
		it("refuses its own issuer as the audience, though the configuration lists it", async () => {
			const { requestIdJag } = await boot({
				idJag: { audiences: [{ issuer: idpIssuer }] },
			});
			const { data, error } = await requestIdJag({ audience: idpIssuer });
			expect(data).toBeNull();
			expect(error).toMatchObject({
				error: "invalid_target",
				error_description: "audience is this authorization server",
			});
		});

		it("rejects more than one audience", async () => {
			const { requestIdJag } = await boot();
			const { error } = await requestIdJag({
				audience: [rasIssuer, otherIssuer],
			});
			expect(error).toMatchObject({
				error: "invalid_request",
				error_description: "exactly one audience is allowed",
			});
		});

		it("rejects a resource the audience does not govern", async () => {
			const { requestIdJag } = await boot();
			const { error } = await requestIdJag({
				resource: "https://api.elsewhere.example.com",
			});
			expect(error).toMatchObject({
				error: "invalid_target",
				error_description:
					"resource https://api.elsewhere.example.com is not governed by the audience",
			});
		});

		it("refuses authorization_details rather than leave them out of the ID-JAG", async () => {
			const { requestIdJag } = await boot();
			const { error } = await requestIdJag({
				authorization_details: JSON.stringify([{ type: "chat_read" }]),
			});
			expect(error).toMatchObject({
				error: "invalid_request",
				error_description:
					"authorization_details is not supported for an ID-JAG",
			});
		});

		it("refuses with access_denied when the policy denies", async () => {
			const allowIssuance = vi.fn(() => false);
			const { requestIdJag, rasAgent } = await boot({
				idJag: { allowIssuance },
			});
			const { error } = await requestIdJag();
			expect(error).toMatchObject({
				error: "access_denied",
				error_description: "ID-JAG issuance denied by policy",
			});
			expect(allowIssuance).toHaveBeenCalledWith(
				expect.objectContaining({
					audience: rasIssuer,
					clientId: rasAgent.client_id,
					resources: [mcp],
					scopes: ["read"],
				}),
			);
		});

		it("names the client's ID at the audience, or its own without a map", async () => {
			const { requestIdJag, agent, clientIds } = await boot();
			const { data } = await requestIdJag({
				audience: otherIssuer,
				resource: [],
			});
			expect(decodeJwt(data!.access_token)).toMatchObject({
				aud: otherIssuer,
				client_id: agent.client_id,
			});
			delete clientIds[agent.client_id];
			const { error } = await requestIdJag();
			expect(error).toMatchObject({
				error: "access_denied",
				error_description: "client is not registered with the audience",
			});
		});

		it("refuses an access token as the subject token", async () => {
			const { postIdp, agent, idToken } = await boot();
			const { access_token } = await idToken();
			const { error } = await postIdp<TokenResponse>("/oauth2/token", {
				grant_type: TOKEN_EXCHANGE_GRANT_TYPE,
				requested_token_type: ID_JAG_TOKEN_TYPE,
				client_id: agent.client_id,
				client_secret: agent.client_secret!,
				subject_token: access_token,
				subject_token_type: ID_TOKEN_TYPE,
				audience: rasIssuer,
			});
			expect(error).toMatchObject({ error: "invalid_request" });
		});

		it("refuses another client's ID token", async () => {
			const { postIdp, idp, idToken } = await boot();
			const headers = (await idp.signInWithTestUser()).headers;
			const stranger = await idp.auth.api.adminCreateOAuthClient({
				headers,
				body: {
					token_endpoint_auth_method: "client_secret_post",
					grant_types: [TOKEN_EXCHANGE_GRANT_TYPE],
				},
			});
			const { error } = await postIdp<TokenResponse>("/oauth2/token", {
				grant_type: TOKEN_EXCHANGE_GRANT_TYPE,
				requested_token_type: ID_JAG_TOKEN_TYPE,
				client_id: stranger.client_id,
				client_secret: stranger.client_secret!,
				subject_token: (await idToken()).id_token!,
				subject_token_type: ID_TOKEN_TYPE,
				audience: otherIssuer,
			});
			expect(error).toMatchObject({
				error: "invalid_request",
				error_description: "subject_token is invalid",
			});
		});
	});

	/**
	 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-4.3.3
	 * @see https://www.rfc-editor.org/rfc/rfc9396.html#section-5
	 */
	describe("issuing with authorization_details", () => {
		const request = (details: unknown, extra: Record<string, string> = {}) => ({
			authorization_details: JSON.stringify(details),
			...extra,
		});
		const detailsOf = (idJag: string) => decodeJwt(idJag).authorization_details;

		it("puts the granted details in the ID-JAG, the response and the policy request", async () => {
			const allowIssuance = vi.fn((_: OAuthIdJagIssuanceRequest) => true);
			const { requestIdJag } = await boot({
				idpAudience: chatTypes,
				idJag: { allowIssuance },
			});
			const { data, error } = await requestIdJag(request([chatDetail]));
			expect(error).toBeNull();
			expect(data).toMatchObject({
				scope: "read",
				authorization_details: [chatDetail],
			});
			expect(decodeJwt(data!.access_token)).toMatchObject({
				resource: mcp,
				scope: "read",
				authorization_details: [chatDetail],
			});
			expect(allowIssuance.mock.calls[0]?.[0].authorizationDetails).toEqual([
				chatDetail,
			]);
		});

		it("adds none to a request without them", async () => {
			const { requestIdJag } = await boot({ idpAudience: chatTypes });
			const { data } = await requestIdJag();
			expect(data).not.toHaveProperty("authorization_details");
			expect(detailsOf(data!.access_token)).toBeUndefined();
		});

		it.each([
			[
				"an undeclared type beside a declared one",
				[chatDetail, { type: "chat_admin" }],
			],
			["a type named like an object member", [{ type: "constructor" }]],
			["a field the type does not know", [{ ...chatDetail, admin: true }]],
			[
				"a value the type does not allow",
				[{ ...chatDetail, actions: ["delete"] }],
			],
			[
				"a common field of the wrong type",
				[{ ...chatDetail, actions: "read" }],
			],
			["a detail without a type", [{ actions: ["read"] }]],
			["a detail that is no object", ["chat_read"]],
			["an object instead of an array", chatDetail],
			["an empty array", []],
			["an empty list of locations", [{ ...chatDetail, locations: [] }]],
			[
				"more than 64 details",
				Array.from({ length: 65 }, () => ({ type: "chat_read" })),
			],
			[
				"more than 4096 characters once URL-encoded",
				[{ ...chatDetail, locations: [`${channels}/${"a".repeat(4096)}`] }],
			],
		])("refuses %s", async (_, details) => {
			const { requestIdJag } = await boot({ idpAudience: chatTypes });
			const { data, error } = await requestIdJag(request(details));
			expect(data).toBeNull();
			expect(error).toMatchObject(invalidDetails);
		});

		it("accepts 64 details", async () => {
			const { requestIdJag } = await boot({ idpAudience: chatTypes });
			const details = Array.from({ length: 64 }, () => ({ type: "chat_read" }));
			const { data } = await requestIdJag(request(details));
			expect(detailsOf(data!.access_token)).toEqual(details);
		});

		it("refuses a value that is not one JSON string", async () => {
			const { requestIdJag, idp, agent, idToken } = await boot({
				idpAudience: chatTypes,
			});
			expect(
				(await requestIdJag({ authorization_details: "[{" })).error,
			).toMatchObject(invalidDetails);
			// The limit is on what was sent, not on what is left after parsing.
			const padded = `[${" ".repeat(4096)}${JSON.stringify(chatDetail)}]`;
			expect(
				(await requestIdJag({ authorization_details: padded })).error,
			).toMatchObject(invalidDetails);
			const nested = `[{"type":"chat_read","x":${"[".repeat(50_000)}${"]".repeat(50_000)}}]`;
			expect(
				(await requestIdJag({ authorization_details: nested })).error,
			).toMatchObject(invalidDetails);
			const text = JSON.stringify([chatDetail]);
			expect(
				(await requestIdJag({ authorization_details: [text, text] })).error,
			).toMatchObject({ error: "invalid_request" });
			// A server call can pass any value in the body.
			await expect(
				idp.auth.api.oauth2Token({
					body: {
						grant_type: TOKEN_EXCHANGE_GRANT_TYPE,
						requested_token_type: ID_JAG_TOKEN_TYPE,
						client_id: agent.client_id,
						client_secret: agent.client_secret!,
						subject_token: (await idToken()).id_token!,
						subject_token_type: ID_TOKEN_TYPE,
						audience: rasIssuer,
						authorization_details: [chatDetail],
					},
				}),
			).rejects.toMatchObject({ body: invalidDetails });
		});

		it("declares types for one audience only", async () => {
			const { requestIdJag } = await boot({ idpAudience: chatTypes });
			const { error } = await requestIdJag({
				...request([{ type: "chat_read" }]),
				audience: otherIssuer,
				resource: [],
			});
			expect(error).toMatchObject(invalidDetails);
		});

		it.each([
			[
				"outside every resource of the audience",
				["https://api.elsewhere.example.com"],
				undefined,
			],
			[
				"that only starts like a resource",
				[`${mcp}.evil.test/channels`],
				undefined,
			],
			[
				"with one of several outside",
				[channels, "https://api.elsewhere.example.com"],
				undefined,
			],
			[
				"outside the resource the request names",
				[channels],
				"https://files.example.com",
			],
		])("refuses a location %s", async (_, locations, resource) => {
			const { requestIdJag } = await boot({
				idpAudience: {
					...chatTypes,
					resources: [mcp, "https://files.example.com"],
				},
			});
			const { error } = await requestIdJag(
				request([{ ...chatDetail, locations }], resource ? { resource } : {}),
			);
			expect(error).toMatchObject({
				error: "invalid_authorization_details",
				error_description: expect.stringContaining(
					"is not under a resource of the audience",
				),
			});
		});

		it("holds a location to the most specific resource of the audience", async () => {
			const admin = `${mcp}/admin`;
			const { requestIdJag } = await boot({
				idpAudience: { ...chatTypes, resources: [mcp, admin] },
			});
			const ask = (location: string, resource: string | string[]) =>
				requestIdJag({
					...request([{ ...chatDetail, locations: [location] }]),
					resource,
				});
			expect((await ask(`${admin}/x`, mcp)).error).toMatchObject({
				error: "invalid_authorization_details",
			});
			expect((await ask(`${mcp}/%61dmin/x`, mcp)).error).toMatchObject({
				error: "invalid_authorization_details",
			});
			expect((await ask(`${admin}/x`, admin)).error).toBeNull();
			expect((await ask(`${admin}/x`, [mcp, admin])).error).toBeNull();
			expect((await ask(channels, mcp)).error).toBeNull();
		});

		/** A type whose validator is given as is. */
		const typeOf = (
			validate: (detail: OAuthAuthorizationDetail) => unknown,
		) => ({
			authorizationDetailsTypes: {
				payment: {
					validate: (detail: OAuthAuthorizationDetail) =>
						validate(detail) as OAuthAuthorizationDetail,
				},
			},
		});
		const payment = {
			type: "payment",
			amount: { currency: "EUR", max: "10" },
			to: [
				{ iban: "A", max: 1 },
				{ iban: "B", max: 2 },
			],
			tags: ["x", "y"],
		};

		it.each([
			["strips a nested field", { ...payment, amount: { currency: "EUR" } }],
			["replaces an object by a value", { ...payment, amount: "EUR 10" }],
			[
				"sets a nested field to null",
				{ ...payment, amount: { currency: "EUR", max: null } },
			],
			[
				"strips a field inside a list",
				{ ...payment, to: [{ iban: "A" }, { iban: "B", max: 2 }] },
			],
			[
				"merges the objects of a list",
				{ ...payment, to: [{ iban: "A", max: 1 }] },
			],
			["drops a value of a list", { ...payment, tags: ["x"] }],
			["changes a value of a list", { ...payment, tags: ["x", "z"] }],
			["empties a list", { ...payment, tags: [] }],
		])("refuses the request when validate %s", async (_, granted) => {
			const { requestIdJag } = await boot({
				idpAudience: typeOf(() => granted),
			});
			expect((await requestIdJag(request([payment]))).error).toMatchObject(
				invalidDetails,
			);
		});

		it("lets validate add fields and normalize values", async () => {
			const granted = {
				...payment,
				amount: { currency: "eur", max: "10.00", checked: true },
				tags: ["y", "x", "added"],
				to: [...payment.to, { iban: "C", max: 3 }],
			};
			const { requestIdJag } = await boot({
				idpAudience: typeOf(() => granted),
			});
			const { data } = await requestIdJag(
				request([{ ...payment, tags: ["x", "y", "x"] }]),
			);
			expect(detailsOf(data!.access_token)).toEqual([granted]);
		});

		it.each([
			["a number too large for a double", '{"type":"payment","max":1e999}'],
			["one nested in a list", '{"type":"payment","a":[{"max":-1e999}]}'],
			[
				"an integer that loses digits",
				'{"type":"payment","max":12345678901234567890}',
			],
			["negative zero", '{"type":"payment","max":-0}'],
			["a __proto__ field", '{"type":"payment","__proto__":{"max":"10"}}'],
			[
				"a nested __proto__ field",
				'{"type":"payment","a":{"__proto__":{"max":"10"}}}',
			],
			["a constructor field", '{"type":"payment","constructor":{"max":"10"}}'],
			["a prototype field", '{"type":"payment","prototype":{"max":"10"}}'],
		])("refuses %s before validate sees it", async (_, detail) => {
			const validate = vi.fn((value: OAuthAuthorizationDetail) => value);
			const { requestIdJag } = await boot({ idpAudience: typeOf(validate) });
			expect(
				(await requestIdJag({ authorization_details: `[${detail}]` })).error,
			).toMatchObject(invalidDetails);
			expect(validate).not.toHaveBeenCalled();
		});

		it("refuses a number validate returns that JSON would write as null", async () => {
			const { requestIdJag } = await boot({
				idpAudience: typeOf((detail) => ({
					...detail,
					limit: Number.POSITIVE_INFINITY,
				})),
			});
			expect((await requestIdJag(request([payment]))).error).toMatchObject(
				invalidDetails,
			);
		});

		it("issues no details the accepting side would refuse as too long", async () => {
			const { requestIdJag } = await boot({
				idpAudience: typeOf((detail) => ({
					...detail,
					note: "a".repeat(4096),
				})),
			});
			expect((await requestIdJag(request([payment]))).error).toMatchObject(
				invalidDetails,
			);
		});

		/**
		 * The types belong to the audience. A client's registration here lists the
		 * types this server's own grants issue.
		 */
		it("does not hold a client to the types registered here", async () => {
			const { requestIdJag, idpContext, agent } = await boot({
				idpAudience: chatTypes,
			});
			await idpContext.adapter.update({
				model: "oauthClient",
				where: [{ field: "clientId", value: agent.client_id }],
				update: {
					metadata: JSON.stringify({ authorization_details_types: ["other"] }),
				},
			});
			expect((await requestIdJag(request([chatDetail]))).error).toBeNull();
		});

		it.each([
			["warns", chatTypes, 1],
			["is silent without declared types", {}, 0],
		])(
			"%s at start-up about resources of an audience that can be confused",
			async (_, types, count) => {
				const warn = vi.fn();
				await getTestInstance({
					baseURL: idpIssuer,
					logger: {
						level: "warn",
						log: (level, message) => level === "warn" && warn(message),
					},
					plugins: [
						jwt({ jwt: { issuer: idpIssuer } }),
						oauthProvider({
							loginPage: "/login",
							consentPage: "/consent",
						} as OAuthOptions<Scope[]>),
						oauthTokenExchange({
							idJag: {
								audiences: [
									{
										issuer: rasIssuer,
										resources: [mcp, `${mcp}?tenant=a`],
										...types,
									},
								],
							},
						}),
					],
				});
				const messages = warn.mock.calls
					.map(([message]) => String(message))
					.filter((message) => message.includes("differ only by"));
				expect(messages).toHaveLength(count);
				for (const message of messages) {
					expect(message).toContain(`"${mcp}" and "${mcp}?tenant=a"`);
				}
			},
		);

		it("refuses locations for an audience without registered resources", async () => {
			const { requestIdJag } = await boot({
				idpAudience: { ...chatTypes, resources: undefined },
			});
			expect((await requestIdJag(request([chatDetail]))).error).toMatchObject({
				error: "invalid_authorization_details",
			});
			const { data } = await requestIdJag(request([{ type: "chat_read" }]));
			expect(detailsOf(data!.access_token)).toEqual([{ type: "chat_read" }]);
		});

		it("grants what validate returns, never what the client sent", async () => {
			const validate = vi.fn((detail: OAuthAuthorizationDetail) => {
				// What a validator does to its argument changes nothing.
				detail.actions = ["write"];
				detail.type = "chat_admin";
				return { ...chatDetail, checked: true };
			});
			const { requestIdJag, idpUser, agent } = await boot({
				idpAudience: { authorizationDetailsTypes: { chat_read: { validate } } },
			});
			const { data } = await requestIdJag(
				request([{ ...chatDetail, actions: ["read", "read"] }]),
			);
			const granted = [{ ...chatDetail, checked: true }];
			expect(data).toMatchObject({ authorization_details: granted });
			expect(detailsOf(data!.access_token)).toEqual(granted);
			expect(validate).toHaveBeenCalledWith(
				expect.anything(),
				{
					client: expect.objectContaining({ clientId: agent.client_id }),
					user: expect.objectContaining({ id: idpUser.id }),
				},
				expect.anything(),
			);
		});

		it.each([
			["leaves a requested field out", () => ({ type: "chat_read" })],
			["returns another type", () => ({ ...chatDetail, type: "chat_admin" })],
			["returns nothing", () => undefined],
			["returns false", () => false as const],
		])("refuses the request when validate %s", async (_, validate) => {
			const { requestIdJag } = await boot({
				idpAudience: { authorizationDetailsTypes: { chat_read: { validate } } },
			});
			expect((await requestIdJag(request([chatDetail]))).error).toMatchObject(
				invalidDetails,
			);
		});

		it("checks the locations validate returns", async () => {
			const { requestIdJag } = await boot({
				idpAudience: {
					authorizationDetailsTypes: {
						chat_read: {
							validate: () => ({
								...chatDetail,
								locations: ["https://api.elsewhere.example.com"],
							}),
						},
					},
				},
			});
			expect((await requestIdJag(request([chatDetail]))).error).toMatchObject({
				error: "invalid_authorization_details",
			});
		});

		it("leaves the decision to allowIssuance", async () => {
			const { requestIdJag } = await boot({
				idpAudience: chatTypes,
				idJag: {
					allowIssuance: ({ authorizationDetails }) => !authorizationDetails,
				},
			});
			expect((await requestIdJag(request([chatDetail]))).error).toMatchObject({
				error: "access_denied",
			});
			expect((await requestIdJag()).error).toBeNull();
		});
	});

	/**
	 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-9.11.1.1
	 */
	describe("issuing for a request with a DPoP proof", () => {
		const bothGrants = {
			rasGrantTypes: [JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
		};

		it("binds the ID-JAG to the proof's key, which the RAS then requires", async () => {
			const allowIssuance = vi.fn((_: OAuthIdJagIssuanceRequest) => true);
			const { requestIdJag, redeem, redeemBound } = await boot({
				...bothGrants,
				idJag: { allowIssuance },
			});
			const key = await createDpopKey();
			const { data, error } = await requestIdJag(
				{},
				{ DPoP: await createDpopProof(key, { url: idpTokenUrl }) },
			);
			expect(error).toBeNull();
			// Bound or not, an ID-JAG is no access token.
			expect(data).toMatchObject({ token_type: "N_A" });
			expect(decodeJwt(data!.access_token).cnf).toEqual({ jkt: key.jkt });
			expect(allowIssuance.mock.calls[0]?.[0].confirmation).toEqual({
				jkt: key.jkt,
			});

			expect((await redeem(data!.access_token)).error).toMatchObject({
				error: "invalid_grant",
				error_description:
					"the ID-JAG requires a DPoP proof of the key it is bound to",
			});
			const redeemed = await redeemBound(
				data!.access_token,
				await createDpopProof(key, { url: rasTokenUrl }),
			);
			expect(redeemed.error).toBeNull();
			expect(redeemed.data).toMatchObject({ token_type: "DPoP" });
			expect(decodeJwt(redeemed.data!.access_token).cnf).toEqual({
				jkt: key.jkt,
			});
		});

		it("adds no cnf without a proof", async () => {
			const allowIssuance = vi.fn((_: OAuthIdJagIssuanceRequest) => true);
			const { requestIdJag, redeem } = await boot({ idJag: { allowIssuance } });
			const { data } = await requestIdJag();
			expect(decodeJwt(data!.access_token)).not.toHaveProperty("cnf");
			expect(allowIssuance.mock.calls[0]?.[0]).not.toHaveProperty(
				"confirmation",
			);
			const { data: token } = await redeem(data!.access_token);
			expect(token).toMatchObject({ token_type: "Bearer" });
		});

		it("refuses an invalid or replayed proof instead of ignoring it, and logs why", async () => {
			const { requestIdJag, idpContext, agent } = await boot();
			const warn = vi.spyOn(idpContext.logger, "warn");
			const key = await createDpopKey();
			const elsewhere = await createDpopProof(key, { url: rasTokenUrl });
			expect((await requestIdJag({}, { DPoP: elsewhere })).error).toMatchObject(
				{ error: "invalid_dpop_proof" },
			);
			expect(warn).toHaveBeenCalledWith(
				expect.stringContaining(
					`refused an ID-JAG for client ${agent.client_id}: its DPoP proof`,
				),
			);
			const proof = await createDpopProof(key, { url: idpTokenUrl });
			expect((await requestIdJag({}, { DPoP: proof })).error).toBeNull();
			expect((await requestIdJag({}, { DPoP: proof })).error).toMatchObject({
				error: "invalid_dpop_proof",
			});
		});

		it("binds the ID-JAG of a DPoP-bound refresh token to the refresh token's key", async () => {
			const { idToken, requestIdJag, redeemBound } = await boot({
				...bothGrants,
				idJag: { subjectTokenTypes: ["refresh_token"] },
			});
			const key = await createDpopKey();
			const tokens = await idToken(
				["openid", "offline_access"],
				undefined,
				undefined,
				{ DPoP: await createDpopProof(key, { url: idpTokenUrl }) },
			);
			const subject = {
				subject_token: tokens.refresh_token!,
				subject_token_type: REFRESH_TOKEN_TYPE,
			};
			// As before: such a refresh token is exchanged only with its key.
			expect((await requestIdJag(subject)).error).toMatchObject({
				error: "invalid_dpop_proof",
			});
			const { data, error } = await requestIdJag(subject, {
				DPoP: await createDpopProof(key, { url: idpTokenUrl }),
			});
			expect(error).toBeNull();
			expect(decodeJwt(data!.access_token).cnf).toEqual({ jkt: key.jkt });
			const redeemed = await redeemBound(
				data!.access_token,
				await createDpopProof(key, { url: rasTokenUrl }),
			);
			expect(redeemed.data).toMatchObject({ token_type: "DPoP" });
		});

		it("binds the ID-JAG of an unbound refresh token to the proof's key", async () => {
			const { idToken, requestIdJag } = await boot({
				idJag: { subjectTokenTypes: ["refresh_token"] },
			});
			const { refresh_token } = await idToken(["openid", "offline_access"]);
			const key = await createDpopKey();
			const { data, error } = await requestIdJag(
				{
					subject_token: refresh_token!,
					subject_token_type: REFRESH_TOKEN_TYPE,
				},
				{ DPoP: await createDpopProof(key, { url: idpTokenUrl }) },
			);
			expect(error).toBeNull();
			expect(decodeJwt(data!.access_token).cnf).toEqual({ jkt: key.jkt });
		});
	});

	/**
	 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-9.11.2.1
	 */
	describe("issuing for a request with a client certificate", () => {
		const binding = {
			idpAudience: { bindClientCertificate: true },
			idJag: fromProxy,
			rasGrant: fromProxy,
		};
		const cnfOf = (idJag: string) => decodeJwt(idJag).cnf;

		it("binds the ID-JAG to the certificate, which the RAS then requires", async () => {
			const allowIssuance = vi.fn((_: OAuthIdJagIssuanceRequest) => true);
			const { requestIdJag, redeem, rasAgent } = await boot({
				...binding,
				idJag: { ...fromProxy, allowIssuance },
			});
			const { data, error } = await requestIdJag({}, overTls(certificate));
			expect(error).toBeNull();
			expect(data).toMatchObject({ token_type: "N_A" });
			expect(cnfOf(data!.access_token)).toEqual({ "x5t#S256": certificate });
			expect(allowIssuance.mock.calls[0]?.[0].confirmation).toEqual({
				"x5t#S256": certificate,
			});

			expect((await redeem(data!.access_token)).error).toMatchObject({
				error: "invalid_grant",
				error_description:
					"the ID-JAG requires the client certificate it is bound to",
			});
			const redeemed = await redeem(
				data!.access_token,
				rasAgent,
				{},
				overTls(certificate),
			);
			expect(redeemed.error).toBeNull();
			expect(cnfOf(redeemed.data!.access_token)).toEqual({
				"x5t#S256": certificate,
			});
		});

		it("binds only for an audience that asks for it", async () => {
			const { requestIdJag, redeem } = await boot(binding);
			const other = await requestIdJag(
				{ audience: otherIssuer, resource: [] },
				overTls(certificate),
			);
			expect(decodeJwt(other.data!.access_token)).toMatchObject({
				aud: otherIssuer,
			});
			expect(cnfOf(other.data!.access_token)).toBeUndefined();
			// No certificate on the request: the ID-JAG is unbound, as before.
			const { data } = await requestIdJag();
			expect(cnfOf(data!.access_token)).toBeUndefined();
			expect((await redeem(data!.access_token)).error).toBeNull();
		});

		it("trusts no header unless the application reads one", async () => {
			const { requestIdJag } = await boot({ idpAudience: binding.idpAudience });
			const { data } = await requestIdJag({}, overTls(certificate));
			expect(cnfOf(data!.access_token)).toBeUndefined();
		});

		it("binds to the DPoP key alone when the request proves both", async () => {
			const { requestIdJag } = await boot(binding);
			const key = await createDpopKey();
			const { data } = await requestIdJag(
				{},
				{
					...overTls(certificate),
					DPoP: await createDpopProof(key, { url: idpTokenUrl }),
				},
			);
			expect(cnfOf(data!.access_token)).toEqual({ jkt: key.jkt });
		});

		it.each([
			["binds", true, { "x5t#S256": certificate }],
			["as before does not bind", false, undefined],
		])(
			"%s to the certificate client authentication proved when bindClientCertificate is %s",
			async (_, bindClientCertificate, cnf) => {
				const { requestIdJag } = await boot({
					idpAudience: { bindClientCertificate },
					idpPlugins: [certificateStrategy(certificate)],
					agentClient: { token_endpoint_auth_method: assertionMethod },
					agentCredentials: certificateAssertion,
				});
				const { data, error } = await requestIdJag();
				expect(error).toBeNull();
				expect(cnfOf(data!.access_token)).toEqual(cnf);
			},
		);

		it("answers server_error for a strategy's thumbprint in another encoding", async () => {
			const { requestIdJag, idpContext } = await boot({
				idpAudience: binding.idpAudience,
				idpPlugins: [certificateStrategy(hexThumbprint)],
				agentClient: { token_endpoint_auth_method: assertionMethod },
				agentCredentials: certificateAssertion,
			});
			const logged = vi.spyOn(idpContext.logger, "error");
			const { data, error } = await requestIdJag();
			expect(data).toBeNull();
			expect(error).toMatchObject({ error: "server_error" });
			expect(logged).toHaveBeenCalledWith(
				expect.stringContaining("clientAuthentication strategy"),
			);
		});

		it("lets allowIssuance require a binding", async () => {
			const { requestIdJag } = await boot({
				...binding,
				idJag: {
					...fromProxy,
					allowIssuance: ({ audience, confirmation }) =>
						audience !== rasIssuer || confirmation !== undefined,
				},
			});
			expect((await requestIdJag()).error).toMatchObject({
				error: "access_denied",
			});
			expect((await requestIdJag({}, overTls(certificate))).error).toBeNull();
		});

		it("refuses getClientCertificateThumbprint that no audience uses at start-up", () => {
			expect(() =>
				oauthTokenExchange({
					idJag: { audiences: [{ issuer: rasIssuer }], ...fromProxy },
				}),
			).toThrow(
				"idJag.getClientCertificateThumbprint is used only for audiences with bindClientCertificate",
			);
		});
	});

	describe("redeeming", () => {
		it("accepts each ID-JAG once", async () => {
			const { requestIdJag, redeem } = await boot();
			const { data } = await requestIdJag();
			expect((await redeem(data!.access_token)).error).toBeNull();
			const { error } = await redeem(data!.access_token);
			expect(error).toMatchObject({
				error: "invalid_grant",
				error_description: "the ID-JAG has already been used",
			});
		});

		it("rejects an ID-JAG issued for another authorization server", async () => {
			const { requestIdJag, redeem } = await boot();
			const { data } = await requestIdJag({
				audience: otherIssuer,
				resource: [],
			});
			const { error } = await redeem(data!.access_token);
			expect(error).toMatchObject({
				error: "invalid_grant",
				error_description: "the ID-JAG is invalid",
			});
		});

		it("rejects an ID-JAG presented by another client", async () => {
			const { requestIdJag, redeem, createRasClient } = await boot();
			const { data } = await requestIdJag();
			const other = await createRasClient();
			const { error } = await redeem(data!.access_token, other);
			expect(error).toMatchObject({
				error: "invalid_grant",
				error_description: "the ID-JAG was issued for another client",
			});
		});

		it("refuses a subject that is not linked to a user", async () => {
			const { requestIdJag, redeem } = await boot({ linkUser: false });
			const { data } = await requestIdJag();
			const { error } = await redeem(data!.access_token);
			expect(error).toMatchObject({
				error: "access_denied",
				error_description: "the ID-JAG subject is not linked to a user",
			});
		});

		it("links a user by verified email only when the issuer is trusted for it", async () => {
			for (const trustEmail of [false, true]) {
				const {
					requestIdJag,
					redeem,
					idpContext,
					idpUser,
					rasContext,
					rasUser,
				} = await boot({ linkUser: false, trusted: { trustEmail } });
				await idpContext.internalAdapter.updateUser(idpUser.id, {
					emailVerified: true,
				});
				const { data } = await requestIdJag();
				expect(decodeJwt(data!.access_token)).toMatchObject({
					email: idpUser.email,
					email_verified: true,
				});
				const { data: token, error } = await redeem(data!.access_token);
				if (!trustEmail) {
					expect(error).toMatchObject({ error: "access_denied" });
					continue;
				}
				expect(error).toBeNull();
				expect(decodeJwt(token!.access_token).sub).toBe(rasUser.id);
				const accounts = await rasContext.internalAdapter.findAccounts(
					rasUser.id,
				);
				expect(accounts).toContainEqual(
					expect.objectContaining({ providerId, accountId: idpUser.id }),
				);
			}
		});

		it("finds the issuer's keys through its metadata", async () => {
			const { idp, requestIdJag, ras, rasAgent } = await boot({
				trusted: { jwksUri: undefined },
			});
			vi.restoreAllMocks();
			const metadata = await idp.auth.api.getOAuthServerConfig();
			const fetchSpy = routeFetch({
				[`${idpIssuer}/.well-known/oauth-authorization-server`]: async () =>
					Response.json(metadata),
				[metadata.jwks_uri!]: () =>
					idp.auth.handler(new Request(metadata.jwks_uri!)),
			});
			const { data } = await requestIdJag();
			const { error } = await formPoster(ras.client)<TokenResponse>(
				"/oauth2/token",
				{
					grant_type: JWT_BEARER_GRANT_TYPE,
					assertion: data!.access_token,
					client_id: rasAgent.client_id,
					client_secret: rasAgent.client_secret!,
				},
			);
			expect(error).toBeNull();
			expect(fetchSpy).toHaveBeenCalledWith(
				`${idpIssuer}/.well-known/oauth-authorization-server`,
				expect.anything(),
			);
		});

		describe("checks on the ID-JAG itself", () => {
			async function bootCrafted(
				options: NonNullable<Parameters<typeof boot>[0]> = {},
			) {
				const crafted = await craftingIssuer();
				const booted = await boot({
					...options,
					trusted: {
						...options.trusted,
						issuer: crafted.issuer,
						jwksUri: crafted.jwksUri,
					},
				});
				vi.restoreAllMocks();
				const fetchSpy = routeFetch(crafted.route);
				await booted.rasContext.internalAdapter.linkAccount({
					userId: booted.rasUser.id,
					providerId,
					accountId: "crafted-user",
				});
				const now = Math.floor(Date.now() / 1000);
				const claims = {
					iss: crafted.issuer,
					sub: "crafted-user",
					aud: rasIssuer,
					client_id: booted.rasAgent.client_id,
					jti: generateRandomString(16),
					iat: now,
					exp: now + 120,
					resource: mcp,
					scope: "read",
				};
				return { ...booted, crafted, claims, fetchSpy };
			}

			it("accepts a well-formed ID-JAG", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { error } = await redeem(await crafted.sign(claims));
				expect(error).toBeNull();
			});

			it("rejects an expired ID-JAG", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { error } = await redeem(
					await crafted.sign({
						...claims,
						iat: claims.iat - 600,
						exp: claims.iat - 400,
					}),
				);
				expect(error).toMatchObject({
					error: "invalid_grant",
					error_description: "the ID-JAG has expired",
				});
			});

			it("rejects a lifetime longer than maxLifetime", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { error } = await redeem(
					await crafted.sign({ ...claims, exp: claims.iat + 3600 }),
				);
				expect(error).toMatchObject({
					error: "invalid_grant",
					error_description: "the ID-JAG lifetime exceeds 300 seconds",
				});
			});

			it("rejects a JWT that is not typed as an ID-JAG", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { error } = await redeem(
					await crafted.sign(claims, { typ: "JWT" }),
				);
				expect(error).toMatchObject({
					error: "invalid_grant",
					error_description: "assertion is not an ID-JAG",
				});
			});

			it("rejects an untrusted issuer without fetching anything", async () => {
				const { crafted, claims, redeem, fetchSpy } = await bootCrafted();
				const { error } = await redeem(
					await crafted.sign({ ...claims, iss: "https://evil.example.com" }),
				);
				expect(error).toMatchObject({
					error: "invalid_grant",
					error_description: "the ID-JAG issuer is not trusted",
				});
				expect(fetchSpy).not.toHaveBeenCalled();
			});

			it("rejects an audience list naming another server too", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { error } = await redeem(
					await crafted.sign({ ...claims, aud: [rasIssuer, otherIssuer] }),
				);
				expect(error).toMatchObject({
					error: "invalid_grant",
					error_description:
						"the ID-JAG must name only this server as its audience",
				});
			});

			it.each([
				["authorization_details", [{ type: "chat_read" }]],
				["act", { sub: "an-actor" }],
			])(
				"rejects an ID-JAG with %s, which it would otherwise ignore",
				async (claim, value) => {
					const { crafted, claims, redeem } = await bootCrafted();
					const { error } = await redeem(
						await crafted.sign({ ...claims, [claim]: value }),
					);
					expect(error).toMatchObject({
						error: "invalid_grant",
						error_description: `the ID-JAG ${claim} claim is not supported`,
					});
				},
			);

			it.each([
				["an empty certificate thumbprint", { "x5t#S256": "" }],
				["another confirmation method", { "x5t#S512": "thumbprint" }],
				[
					"two confirmation methods",
					{ jkt: "thumbprint", "x5t#S256": "thumbprint" },
				],
				["a jkt that is not a string", { jkt: 1 }],
				["an empty jkt", { jkt: "" }],
				["no confirmation method", {}],
				["a cnf that is not an object", "thumbprint"],
				["a null cnf", null],
			])(
				"rejects %s, which it cannot verify, with either grant",
				async (_, cnf) => {
					const { crafted, claims, redeem, redeemBound } = await bootCrafted({
						rasGrantTypes: [JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
					});
					const idJag = await crafted.sign({ ...claims, cnf });
					const key = await createDpopKey();
					const unsupported = {
						error: "invalid_grant",
						error_description: "the ID-JAG cnf claim is not supported",
					};
					expect((await redeem(idJag)).error).toMatchObject(unsupported);
					const proof = await createDpopProof(key, { url: rasTokenUrl });
					expect((await redeemBound(idJag, proof)).error).toMatchObject(
						unsupported,
					);
				},
			);

			it("ignores authorization_details on the request without declared types", async () => {
				const { crafted, claims, rasAgent, redeem } = await bootCrafted();
				const { data, error } = await redeem(
					await crafted.sign(claims),
					rasAgent,
					{ authorization_details: JSON.stringify([chatDetail]) },
				);
				expect(error).toBeNull();
				expect(data).not.toHaveProperty("authorization_details");
				expect(decodeJwt(data!.access_token)).not.toHaveProperty(
					"authorization_details",
				);
			});

			/**
			 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-4.4.1
			 * @see https://www.rfc-editor.org/rfc/rfc9396.html#section-5
			 */
			describe("with authorization_details", () => {
				const files = "https://files.example.com";
				const invalidClaim = {
					error: "invalid_grant",
					error_description:
						"the ID-JAG authorization_details claim is malformed, has an unsupported type, or is invalid for its type",
				};

				async function bootDetails(
					options: NonNullable<Parameters<typeof boot>[0]> = {},
				) {
					const booted = await bootCrafted({
						rasGrant: chatTypes,
						...options,
						rasProvider: { resources: [mcp, files], ...options.rasProvider },
					});
					/** Redeems an ID-JAG with these details as the RAS's client. */
					const present = async (
						details: unknown,
						claims: JWTPayload = {},
						extra: Record<string, string> = {},
						client: {
							client_id: string;
							client_secret?: string;
						} = booted.rasAgent,
					) =>
						booted.redeem(
							await booted.crafted.sign({
								...booted.claims,
								jti: generateRandomString(16),
								client_id: client.client_id,
								authorization_details: details,
								...claims,
							}),
							client,
							extra,
						);
					return { ...booted, present };
				}

				it("puts the granted details in the token and the response", async () => {
					const { present } = await bootDetails();
					const { data, error } = await present([chatDetail]);
					expect(error).toBeNull();
					expect(data).toMatchObject({
						scope: "read",
						authorization_details: [chatDetail],
					});
					expect(data?.refresh_token).toBeUndefined();
					expect(decodeJwt(data!.access_token)).toMatchObject({
						aud: mcp,
						scope: "read",
						authorization_details: [chatDetail],
					});
				});

				it("returns them at introspection of an opaque token", async () => {
					const { present, ras, rasAgent } = await bootDetails();
					const detail = { type: "chat_read", actions: ["read"] };
					const { data, error } = await present([detail], {
						resource: undefined,
					});
					expect(error).toBeNull();
					expect(() => decodeJwt(data!.access_token)).toThrow();
					const { data: introspection } = await formPoster(ras.client)<
						Record<string, unknown>
					>("/oauth2/introspect", {
						token: data!.access_token,
						client_id: rasAgent.client_id,
						client_secret: rasAgent.client_secret!,
					});
					expect(introspection).toMatchObject({
						active: true,
						authorization_details: [detail],
					});
				});

				it("carries details from the IdP to the access token, with the binding", async () => {
					const { requestIdJag, redeemBound } = await boot({
						idpAudience: chatTypes,
						rasGrant: chatTypes,
						rasGrantTypes: [JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
					});
					const key = await createDpopKey();
					const { data: issued } = await requestIdJag(
						{ authorization_details: JSON.stringify([chatDetail]) },
						{ DPoP: await createDpopProof(key, { url: idpTokenUrl }) },
					);
					const { data, error } = await redeemBound(
						issued!.access_token,
						await createDpopProof(key, { url: rasTokenUrl }),
					);
					expect(error).toBeNull();
					expect(decodeJwt(data!.access_token)).toMatchObject({
						authorization_details: [chatDetail],
						cnf: { jkt: key.jkt },
					});
				});

				it.each([
					["a type only the issuer declares", [{ type: "chat_admin" }]],
					[
						"a declared type beside another",
						[chatDetail, { type: "chat_admin" }],
					],
					["a field the type does not know", [{ ...chatDetail, admin: true }]],
					[
						"a common field of the wrong type",
						[{ ...chatDetail, actions: "read" }],
					],
					["an object instead of an array", chatDetail],
					["JSON text instead of an array", JSON.stringify([chatDetail])],
					["an empty array", []],
					["null", null],
					["an empty list of locations", [{ ...chatDetail, locations: [] }]],
					[
						"more than 64 details",
						Array.from({ length: 65 }, () => ({ type: "chat_read" })),
					],
					[
						"more than 4096 characters once URL-encoded",
						[{ ...chatDetail, locations: [`${channels}/${"a".repeat(4096)}`] }],
					],
				])("refuses %s", async (_, details) => {
					const { present } = await bootDetails();
					expect((await present(details)).error).toMatchObject(invalidClaim);
				});

				it("refuses a field nested as deep as an ID-JAG has room for", async () => {
					const { crafted, claims, redeem } = await bootDetails();
					const nested = `${"[".repeat(5500)}${"]".repeat(5500)}`;
					const payload = JSON.stringify({
						...claims,
						authorization_details: [{ type: "chat_read", x: "nested" }],
					}).replace('"nested"', nested);
					expect(
						(await redeem(await crafted.signText(payload))).error,
					).toMatchObject(invalidClaim);
				});

				it.each([
					["a number JSON cannot carry", '{"type":"payment","max":1e999}'],
					["a __proto__ field", '{"type":"payment","__proto__":{"max":"10"}}'],
					[
						"a field its validate strips",
						'{"type":"payment","amount":{"max":"10"}}',
					],
				])("refuses %s, as when issuing", async (_, detail) => {
					const { crafted, claims, redeem } = await bootDetails({
						rasGrant: {
							authorizationDetailsTypes: {
								payment: { validate: () => ({ type: "payment", amount: {} }) },
							},
						},
					});
					const payload = JSON.stringify({
						...claims,
						authorization_details: "details",
					}).replace('"details"', `[${detail}]`);
					expect(
						(await redeem(await crafted.signText(payload))).error,
					).toMatchObject(invalidClaim);
				});

				it("does not spend a refused ID-JAG", async () => {
					const validate = vi
						.fn((detail: OAuthAuthorizationDetail) => detail)
						.mockImplementationOnce(() => ({ type: "chat_admin" }));
					const { crafted, claims, redeem } = await bootDetails({
						rasGrant: {
							authorizationDetailsTypes: { chat_read: { validate } },
						},
					});
					const idJag = await crafted.sign({
						...claims,
						authorization_details: [chatDetail],
					});
					expect((await redeem(idJag)).error).toMatchObject(invalidClaim);
					expect((await redeem(idJag)).error).toBeNull();
				});

				it("grants what validate returns, and tells it the client", async () => {
					const validate = vi.fn((detail: OAuthAuthorizationDetail) => {
						detail.actions = ["write"];
						return { ...chatDetail, checked: true };
					});
					const { present, rasAgent } = await bootDetails({
						rasGrant: {
							authorizationDetailsTypes: { chat_read: { validate } },
						},
					});
					const { data } = await present([chatDetail]);
					expect(decodeJwt(data!.access_token).authorization_details).toEqual([
						{ ...chatDetail, checked: true },
					]);
					expect(validate).toHaveBeenCalledWith(
						expect.anything(),
						{
							client: expect.objectContaining({ clientId: rasAgent.client_id }),
						},
						expect.anything(),
					);
				});

				it("refuses the parameter on the request, which cannot narrow or add details", async () => {
					const { present } = await bootDetails();
					const extra = {
						authorization_details: JSON.stringify([{ type: "chat_read" }]),
					};
					const refused = {
						error: "invalid_authorization_details",
						error_description:
							"authorization_details is not accepted with an ID-JAG; ask the identity provider for an ID-JAG with fewer",
					};
					expect((await present([chatDetail], {}, extra)).error).toMatchObject(
						refused,
					);
					expect((await present(undefined, {}, extra)).error).toMatchObject(
						refused,
					);
				});

				it("lets beforeTokenIssuance refuse the details without spending the ID-JAG", async () => {
					const beforeTokenIssuance = vi
						.fn()
						.mockRejectedValueOnce(
							new APIError("BAD_REQUEST", { error: "access_denied" }),
						);
					const { crafted, claims, redeem } = await bootDetails({
						rasProvider: { beforeTokenIssuance },
					});
					const idJag = await crafted.sign({
						...claims,
						authorization_details: [chatDetail],
					});
					expect((await redeem(idJag)).error).toMatchObject({
						error: "access_denied",
					});
					expect(beforeTokenIssuance).toHaveBeenCalledWith(
						expect.objectContaining({ authorizationDetails: [chatDetail] }),
					);
					expect((await redeem(idJag)).data).toMatchObject({
						authorization_details: [chatDetail],
					});
				});

				it("lets no other source set the claim", async () => {
					const forged = [{ type: "chat_admin" }];
					const { present } = await bootDetails({
						rasProvider: {
							customAccessTokenClaims: () => ({
								authorization_details: forged,
							}),
						},
					});
					const { data } = await present([chatDetail]);
					expect(decodeJwt(data!.access_token).authorization_details).toEqual([
						chatDetail,
					]);
				});

				it("grants no scope because of a detail", async () => {
					const { present, createRasClient } = await bootDetails();
					const reader = await createRasClient({ scope: "read" });
					const { data } = await present(
						[{ ...chatDetail, actions: ["write"] }],
						{ scope: "read write openid offline_access" },
						{},
						reader,
					);
					expect(data).toMatchObject({ scope: "read" });
					expect(data?.refresh_token).toBeUndefined();
				});

				describe("locations", () => {
					const at = (...locations: string[]) => [{ ...chatDetail, locations }];

					it.each([
						["outside the resource claim", at(`${files}/a`), { resource: mcp }],
						[
							"with one of several outside",
							at(channels, `${files}/a`),
							{ resource: mcp },
						],
						[
							"that only starts like the resource",
							at(`${mcp}.evil.test/channels`),
							{ resource: mcp },
						],
						[
							"that no resource covers, without a resource claim",
							at("https://unregistered.example.com"),
							{ resource: undefined },
						],
					])("refuses a location %s", async (_, details, claims) => {
						const { present } = await bootDetails();
						expect((await present(details, claims)).error).toMatchObject({
							error: "invalid_grant",
							error_description: expect.stringMatching(
								/^the ID-JAG authorization_details location .* is not under a resource/,
							),
						});
					});

					it("makes the covering resource the audience when the ID-JAG names none", async () => {
						const { present } = await bootDetails();
						const { data, error } = await present([chatDetail], {
							resource: undefined,
						});
						expect(error).toBeNull();
						expect(decodeJwt(data!.access_token)).toMatchObject({
							aud: mcp,
							authorization_details: [chatDetail],
						});
					});

					it("takes only resources the client is linked to", async () => {
						const { present, createRasClient } = await bootDetails();
						const both = await createRasClient({ resources: [mcp, files] });
						const allowed = await present(
							at(channels, `${files}/a`),
							{ resource: undefined },
							{},
							both,
						);
						expect(decodeJwt(allowed.data!.access_token).aud).toEqual([
							mcp,
							files,
						]);
						// The RAS's own agent is linked to the first resource only.
						const refused = await present(at(`${files}/a`), {
							resource: undefined,
						});
						expect(refused.error).toMatchObject({
							error: "invalid_grant",
							error_description: `the ID-JAG authorization_details location ${files}/a is not under a resource of the client`,
						});
					});

					it("finds any served resource when clients are not linked to resources", async () => {
						const { present } = await bootDetails({
							rasProvider: { enforcePerClientResources: false },
						});
						const { data } = await present(at(`${files}/a`), {
							resource: undefined,
						});
						expect(decodeJwt(data!.access_token).aud).toBe(files);
					});

					it.each([true, false])(
						"refuses a disabled resource rather than fall back to a wider one, with enforcePerClientResources %s",
						async (enforcePerClientResources) => {
							const { present, createRasClient, rasContext } =
								await bootDetails({
									rasProvider: {
										resources: [mcp, channels],
										enforcePerClientResources,
									},
								});
							const client = await createRasClient({
								resources: [mcp, channels],
							});
							await rasContext.adapter.update({
								model: "oauthResource",
								where: [{ field: "identifier", value: channels }],
								update: { disabled: true },
							});
							expect(
								(
									await present(
										at(`${channels}/7`),
										{ resource: undefined },
										{},
										client,
									)
								).error,
							).toMatchObject({
								error: "invalid_grant",
								error_description: `the ID-JAG resource ${channels} is not served here`,
							});
						},
					);

					describe("under a nested resource", () => {
						const admin = `${mcp}/admin`;
						const nested = {
							rasProvider: { resources: [mcp, admin] },
						};
						const inAdmin = at(`${admin}/x`);

						it.each([true, false])(
							"refuses one the client is not linked to, disabled: %s",
							async (disabled) => {
								const { present, rasContext } = await bootDetails(nested);
								await rasContext.adapter.update({
									model: "oauthResource",
									where: [{ field: "identifier", value: admin }],
									update: { disabled },
								});
								// The agent is linked to the parent only.
								for (const resource of [undefined, mcp]) {
									expect(
										(await present(inAdmin, { resource })).error,
									).toMatchObject({
										error: "invalid_grant",
										error_description: expect.stringContaining(
											`location ${admin}/x is not under a resource`,
										),
									});
								}
								expect(
									(await present(at(channels), { resource: mcp })).error,
								).toBeNull();
							},
						);

						it("knows a configured one whose seed failed at start-up", async () => {
							let isReady = false;
							const { present, rasContext } = await bootDetails({
								rasClientResources: [],
								rasProvider: {
									resources: [mcp, admin],
									enforcePerClientResources: false,
									// Fails the start-up seed after the parent's row is made.
									identifierValidator: (identifier) => {
										if (identifier === admin && !isReady) {
											throw new Error("the database is not ready");
										}
										return true;
									},
								},
							});
							const rows = () =>
								rasContext.adapter.findMany<{ identifier: string }>({
									model: "oauthResource",
								});
							expect((await rows()).map((row) => row.identifier)).toEqual([
								mcp,
							]);
							isReady = true;
							expect(
								(await present(inAdmin, { resource: mcp })).error,
							).toMatchObject({
								error: "invalid_grant",
								error_description: expect.stringContaining(
									`location ${admin}/x is not under a resource`,
								),
							});
							expect(await rows()).toHaveLength(2);
						});

						it("logs once which registered resources can be confused", async () => {
							const { present, rasContext } = await bootDetails({
								rasProvider: { resources: [mcp, `${mcp}/`] },
							});
							const warn = vi.spyOn(rasContext.logger, "warn");
							for (let i = 0; i < 2; i++) {
								expect((await present(at(channels))).error).toMatchObject({
									error: "invalid_grant",
								});
							}
							const messages = warn.mock.calls
								.map(([message]) => message)
								.filter((message) => message.includes("differ only by"));
							expect(messages).toHaveLength(1);
							expect(messages[0]).toContain(`"${mcp}" and "${mcp}/"`);
						});

						it("refuses to narrow the token to the parent", async () => {
							const { present, createRasClient } = await bootDetails(nested);
							const client = await createRasClient({
								resources: [mcp, admin],
							});
							const claims = { resource: [mcp, admin] };
							expect(
								(await present(inAdmin, claims, { resource: mcp }, client))
									.error,
							).toMatchObject({ error: "invalid_target" });
							const { data } = await present(
								inAdmin,
								claims,
								{ resource: admin },
								client,
							);
							expect(decodeJwt(data!.access_token).aud).toBe(admin);
						});

						it("issues the token for the nested resource, under its rules", async () => {
							const { present, createRasClient, rasContext } =
								await bootDetails(nested);
							const client = await createRasClient({
								resources: [mcp, admin],
							});
							const claims = { resource: undefined };
							const { data } = await present(inAdmin, claims, {}, client);
							expect(decodeJwt(data!.access_token).aud).toBe(admin);
							await rasContext.adapter.update({
								model: "oauthResource",
								where: [{ field: "identifier", value: admin }],
								update: { dpopBoundAccessTokensRequired: true },
							});
							expect(
								(await present(inAdmin, claims, {}, client)).error,
							).toMatchObject({ error: "invalid_dpop_proof" });
						});

						it.each([
							`${mcp}/%61dmin/x`,
							`${mcp}/admin%2Fx`,
							`${mcp}//admin/x`,
							`${mcp}/admin;p=1/x`,
							`${mcp}/admin%c0%afx`,
						])("refuses the spelling %s", async (location) => {
							const { present, createRasClient } = await bootDetails(nested);
							const client = await createRasClient({
								resources: [mcp, admin],
							});
							for (const resource of [undefined, mcp]) {
								expect(
									(await present(at(location), { resource }, {}, client)).error,
								).toMatchObject({ error: "invalid_grant" });
							}
						});
					});

					it("refuses to narrow the token away from a detail", async () => {
						const { present, createRasClient } = await bootDetails();
						const client = await createRasClient({ resources: [mcp, files] });
						const claims = { resource: [mcp, files] };
						const kept = await present(
							[chatDetail],
							claims,
							{ resource: mcp },
							client,
						);
						expect(decodeJwt(kept.data!.access_token)).toMatchObject({
							aud: mcp,
							authorization_details: [chatDetail],
						});
						const lost = await present(
							[chatDetail],
							claims,
							{ resource: files },
							client,
						);
						expect(lost.error).toMatchObject({ error: "invalid_target" });
					});
				});

				describe("registered types", () => {
					/** Another plugin that issues details of its own type. */
					const payments = {
						id: "payments",
						init(ctx) {
							extendOAuthProvider(ctx, {
								authorizationDetailsTypes: ["payment"],
								metadata: () => ({
									authorization_details_types_supported: ["payment"],
								}),
							});
						},
					} satisfies EntroAuthPlugin;
					const register = (types: string[]) => ({
						metadata: { authorization_details_types: types },
					});

					it("holds a client to the types it registered", async () => {
						const { present, createRasClient, ras } = await bootDetails({
							rasPlugins: [payments],
						});
						expect(await ras.auth.api.getOAuthServerConfig()).toMatchObject({
							authorization_details_types_supported: ["chat_read", "payment"],
						});
						const chat = await createRasClient(register(["chat_read"]));
						expect(
							(await present([chatDetail], {}, {}, chat)).error,
						).toBeNull();
						const payer = await createRasClient(register(["payment"]));
						expect(
							(await present([chatDetail], {}, {}, payer)).error,
						).toMatchObject(invalidClaim);
					});

					it("refuses to register a type no plugin declares", async () => {
						const { createRasClient } = await bootDetails();
						await expect(
							createRasClient(register(["payment"])),
						).rejects.toMatchObject({
							body: { error: "invalid_client_metadata" },
						});
					});
				});
			});

			/**
			 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-9.1
			 */
			describe('with publicClients: "dpop-bound" on the issuer', () => {
				/** Boots a RAS with a public client whose ID-JAG is DPoP-bound. */
				async function bootPublic({
					trusted = { publicClients: "dpop-bound" },
					client: registration = {},
					otherIssuers,
				}: {
					trusted?: Partial<OAuthTrustedIdJagIssuer>;
					client?: Record<string, unknown>;
					otherIssuers?: OAuthTrustedIdJagIssuer[];
				} = {}) {
					const booted = await bootCrafted({ trusted, otherIssuers });
					const app = await booted.createRasClient({
						token_endpoint_auth_method: "none",
						grant_types: [JWT_DPOP_GRANT_TYPE],
						...registration,
					});
					const key = await createDpopKey();
					const sign = (claims: JWTPayload = {}) =>
						booted.crafted.sign({
							...booted.claims,
							jti: generateRandomString(16),
							client_id: app.client_id,
							cnf: { jkt: key.jkt },
							...claims,
						});
					const postRas = formPoster(booted.ras.client);
					/** Presents an ID-JAG without client authentication. */
					const present = async (
						assertion: string,
						extra: Record<string, string> = {},
						proofKey: typeof key | null = key,
					) =>
						postRas<TokenResponse>(
							"/oauth2/token",
							{ grant_type: JWT_DPOP_GRANT_TYPE, assertion, ...extra },
							proofKey
								? {
										DPoP: await createDpopProof(proofKey, {
											url: rasTokenUrl,
										}),
									}
								: {},
						);
					return { ...booted, app, key, sign, present };
				}

				it("identifies the client by the ID-JAG's client_id", async () => {
					const { app, key, sign, present, rasUser } = await bootPublic();
					const idJag = await sign();
					const { data, error } = await present(idJag);
					expect(error).toBeNull();
					expect(data).toMatchObject({ token_type: "DPoP", scope: "read" });
					expect(data?.refresh_token).toBeUndefined();
					expect(decodeJwt(data!.access_token)).toMatchObject({
						sub: rasUser.id,
						client_id: app.client_id,
						aud: mcp,
						cnf: { jkt: key.jkt },
					});
					expect((await present(idJag)).error).toMatchObject({
						error_description: "the ID-JAG has already been used",
					});
					// Naming itself is not authentication, and is allowed.
					const named = await present(await sign(), {
						client_id: app.client_id,
					});
					expect(named.error).toBeNull();
				});

				it("is off by default", async () => {
					const { app, sign, present } = await bootPublic({ trusted: {} });
					expect((await present(await sign())).error).toMatchObject({
						error: "invalid_request",
						error_description: "Missing required client_id",
					});
					expect(
						(await present(await sign(), { client_id: app.client_id })).error,
					).toMatchObject({
						error: "invalid_client",
						error_description: "Missing required client credentials",
					});
				});

				it("requires a proof of the bound key", async () => {
					const { sign, present } = await bootPublic();
					const idJag = await sign();
					expect((await present(idJag, {}, null)).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires a DPoP proof of the key it is bound to",
					});
					expect(
						(await present(idJag, {}, await createDpopKey())).error,
					).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG is bound to another DPoP key",
					});
					expect((await present(idJag)).error).toBeNull();
				});

				it.each([
					["no key", undefined],
					["a certificate", { "x5t#S256": certificate }],
				])(
					"requires client authentication for an ID-JAG bound to %s",
					async (_, cnf) => {
						const { sign, present } = await bootPublic();
						expect((await present(await sign({ cnf }))).error).toMatchObject({
							error: "invalid_client",
							error_description: "Missing required client credentials",
						});
					},
				);

				/**
				 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-9.7
				 */
				it("does not tell a caller without credentials which other issuers are trusted, or fetch anything", async () => {
					const known = await craftingIssuer("https://known-idp.example.com");
					const discovered = "https://discovered-idp.example.com";
					const { app, key, sign, present, claims, crafted, createRasClient } =
						await bootPublic({
							otherIssuers: [
								{ issuer: known.issuer, jwksUri: known.jwksUri, providerId },
								{ issuer: discovered, providerId },
							],
						});
					vi.restoreAllMocks();
					const fetchSpy = routeFetch({ ...crafted.route, ...known.route });
					const from = (iss: string) => ({
						...claims,
						iss,
						client_id: app.client_id,
						cnf: { jkt: key.jkt },
					});
					const forger = await craftingIssuer();
					const requests = {
						"an unknown issuer": await forger.sign(
							from("https://unknown-idp.example.com"),
						),
						"a trusted issuer without the option": await known.sign(
							from(known.issuer),
						),
						"a forged ID-JAG of that issuer": await forger.sign(
							from(known.issuer),
						),
						"a trusted issuer whose keys are discovered": await forger.sign(
							from(discovered),
						),
						"an ID-JAG without iss": await forger.sign({ sub: "someone" }),
						"a token of another type": await forger.sign(from(known.issuer), {
							typ: "JWT",
						}),
						"no JWT at all": "not-a-jwt",
					};
					const identified: Record<string, string>[] = [
						{},
						{ client_id: app.client_id },
					];
					for (const [name, assertion] of Object.entries(requests)) {
						for (const extra of identified) {
							expect((await present(assertion, extra)).error, name).toEqual({
								error: "invalid_client",
								error_description: "Missing required client credentials",
								status: 400,
								statusText: "BAD_REQUEST",
							});
						}
					}
					expect(fetchSpy).not.toHaveBeenCalled();

					// The issuer with the option still works for the same client.
					expect((await present(await sign())).error).toBeNull();
					// An authenticated client keeps the specific answers.
					const confidential = await createRasClient({
						grant_types: [JWT_DPOP_GRANT_TYPE],
					});
					const credentials = {
						client_id: confidential.client_id,
						client_secret: confidential.client_secret!,
					};
					for (const [name, error_description] of [
						["an unknown issuer", "the ID-JAG issuer is not trusted"],
						["a forged ID-JAG of that issuer", "the ID-JAG is invalid"],
						["no JWT at all", "assertion is not a JWT"],
					] as const) {
						expect(
							(await present(requests[name], credentials)).error,
							name,
						).toMatchObject({ error: "invalid_grant", error_description });
					}
				});

				it("refuses another issuer's ID-JAG that would pass every other check", async () => {
					const other = await craftingIssuer("https://other-idp.example.com");
					const trusted = {
						issuer: other.issuer,
						jwksUri: other.jwksUri,
						providerId,
					};
					for (const publicClients of ["dpop-bound", false] as const) {
						const { app, key, present, claims, rasUser } = await bootPublic({
							otherIssuers: [{ ...trusted, publicClients }],
						});
						vi.restoreAllMocks();
						routeFetch(other.route);
						const { data, error } = await present(
							await other.sign({
								...claims,
								iss: other.issuer,
								client_id: app.client_id,
								cnf: { jkt: key.jkt },
							}),
						);
						if (publicClients) {
							expect(error).toBeNull();
							expect(decodeJwt(data!.access_token).sub).toBe(rasUser.id);
						} else {
							expect(error).toMatchObject({
								error: "invalid_client",
								error_description: "Missing required client credentials",
							});
						}
					}
				});

				it("never applies to the JWT bearer grant, even for a bound ID-JAG", async () => {
					const { app, sign, present } = await bootPublic({
						client: {
							grant_types: [JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
						},
					});
					const { error } = await present(await sign(), {
						grant_type: JWT_BEARER_GRANT_TYPE,
						client_id: app.client_id,
					});
					expect(error).toMatchObject({
						error: "invalid_client",
						error_description: "Missing required client credentials",
					});
				});

				it("keeps confidential clients to their credentials", async () => {
					const { app, sign, present } = await bootPublic({
						client: { token_endpoint_auth_method: "client_secret_post" },
					});
					expect((await present(await sign())).error).toMatchObject({
						error: "invalid_client",
						error_description: expect.stringContaining("cannot use none"),
					});
					// A wrong secret does not fall back to the proof either.
					expect(
						(
							await present(await sign(), {
								client_id: app.client_id,
								client_secret: "wrong",
							})
						).error,
					).toMatchObject({
						error: "invalid_client",
						error_description: "invalid client_secret",
					});
					const { error } = await present(await sign(), {
						client_id: app.client_id,
						client_secret: app.client_secret!,
					});
					expect(error).toBeNull();
				});

				it("refuses an ID-JAG issued for another client", async () => {
					const { app, sign, present, rasAgent, createRasClient } =
						await bootPublic();
					const stranger = await createRasClient({
						token_endpoint_auth_method: "none",
						grant_types: [JWT_DPOP_GRANT_TYPE],
					});
					expect(
						(await present(await sign(), { client_id: stranger.client_id }))
							.error,
					).toMatchObject({
						error: "invalid_client",
						error_description: "client_id does not match the expected client",
					});
					// One that names a confidential client is not the app's to use.
					expect(
						(await present(await sign({ client_id: rasAgent.client_id })))
							.error,
					).toMatchObject({ error: "invalid_client" });
					expect(
						(await present(await sign({ client_id: "no-such-client" }))).error,
					).toMatchObject({
						error: "invalid_client",
						error_description: "client not found",
					});
					expect(
						(await present(await sign(), { client_id: app.client_id })).error,
					).toBeNull();
				});

				it("refuses a client that is not registered for the grant", async () => {
					const { sign, present } = await bootPublic({
						client: { grant_types: [JWT_BEARER_GRANT_TYPE] },
					});
					expect((await present(await sign())).error).toMatchObject({
						error: "unauthorized_client",
					});
				});

				it("refuses a disabled client", async () => {
					const { app, sign, present, rasContext } = await bootPublic();
					await rasContext.adapter.update({
						model: "oauthClient",
						where: [{ field: "clientId", value: app.client_id }],
						update: { disabled: true },
					});
					expect((await present(await sign())).error).toMatchObject({
						error: "invalid_client",
						error_description: "client is disabled",
					});
				});

				it("grants no scope the client is not registered for", async () => {
					const { sign, present } = await bootPublic({
						client: { scope: "read" },
					});
					const { data } = await present(
						await sign({ scope: "read write openid offline_access" }),
					);
					expect(data).toMatchObject({ scope: "read" });
					expect(data?.refresh_token).toBeUndefined();
					expect(data?.id_token).toBeUndefined();
				});

				it("grants no resource the client is not linked to", async () => {
					const { sign, present } = await bootPublic({
						client: { resources: [] },
					});
					expect((await present(await sign())).error).toMatchObject({
						error: "invalid_target",
					});
				});
			});

			/**
			 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-9.11.2.2
			 * @see https://datatracker.ietf.org/doc/html/rfc8705#section-3.1
			 */
			describe("bound to a client certificate", () => {
				async function bootCertificate(
					options: Parameters<typeof bootCrafted>[0] = { rasGrant: fromProxy },
				) {
					const booted = await bootCrafted(options);
					const idJag = await booted.crafted.sign({
						...booted.claims,
						cnf: { "x5t#S256": certificate },
					});
					const present = (
						headers: Record<string, string> = {},
						extra: Record<string, string> = {},
					) => booted.redeem(idJag, booted.rasAgent, extra, headers);
					return { ...booted, idJag, present };
				}

				it("issues an access token bound to the same certificate", async () => {
					const { present, rasUser } = await bootCertificate();
					const { data, error } = await present(overTls(certificate));
					expect(error).toBeNull();
					// RFC 8705 §3: a certificate-bound token keeps the Bearer type.
					expect(data).toMatchObject({ token_type: "Bearer", scope: "read" });
					expect(decodeJwt(data!.access_token)).toMatchObject({
						sub: rasUser.id,
						aud: mcp,
						cnf: { "x5t#S256": certificate },
					});
					expect((await present(overTls(certificate))).error).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG has already been used",
					});
				});

				it("refuses it without the certificate or with another, logs why, and does not spend it", async () => {
					const { present, rasAgent, rasContext } = await bootCertificate();
					const warn = vi.spyOn(rasContext.logger, "warn");
					expect((await present()).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires the client certificate it is bound to",
					});
					expect(warn).toHaveBeenLastCalledWith(
						expect.stringMatching(
							`${rasAgent.client_id}.*no client certificate is known for the request`,
						),
					);
					expect(
						(await present(overTls(otherCertificate))).error,
					).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG is bound to another client certificate",
					});
					expect(warn).toHaveBeenLastCalledWith(
						expect.stringMatching(
							`${rasAgent.client_id}.*the request has another certificate`,
						),
					);
					expect((await present(overTls(certificate))).error).toBeNull();
				});

				it("trusts no header unless the application reads one", async () => {
					const { present } = await bootCertificate({});
					expect((await present(overTls(certificate))).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires the client certificate it is bound to",
					});
				});

				it("does not take a DPoP proof in place of the certificate", async () => {
					const { present } = await bootCertificate();
					const DPoP = await createDpopProof(await createDpopKey(), {
						url: rasTokenUrl,
					});
					expect((await present({ DPoP })).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires the client certificate it is bound to",
					});
				});

				it("does not take the certificate in place of a DPoP proof", async () => {
					const { crafted, claims, rasAgent, redeem } = await bootCertificate();
					const { error } = await redeem(
						await crafted.sign({
							...claims,
							cnf: { jkt: (await createDpopKey()).jkt },
						}),
						rasAgent,
						{},
						overTls(certificate),
					);
					expect(error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires a DPoP proof of the key it is bound to",
					});
				});

				it("refuses it with the grant for DPoP-bound ones", async () => {
					const { present } = await bootCertificate({
						rasGrantTypes: [JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
						rasGrant: fromProxy,
					});
					const { error } = await present(overTls(certificate), {
						grant_type: JWT_DPOP_GRANT_TYPE,
					});
					expect(error).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG is not bound to a DPoP key",
					});
				});

				it("takes the certificate the client's authentication proved", async () => {
					const { crafted, claims, createRasClient, redeem } =
						await bootCrafted({
							rasPlugins: [certificateStrategy(certificate)],
						});
					const client = await createRasClient({
						token_endpoint_auth_method: assertionMethod,
					});
					const redeemWith = async (thumbprint: string) =>
						redeem(
							await crafted.sign({
								...claims,
								jti: generateRandomString(16),
								client_id: client.client_id,
								cnf: { "x5t#S256": thumbprint },
							}),
							{ client_id: client.client_id, client_secret: "" },
							certificateAssertion,
						);
					const { data, error } = await redeemWith(certificate);
					expect(error).toBeNull();
					expect(decodeJwt(data!.access_token)).toMatchObject({
						cnf: { "x5t#S256": certificate },
					});
					expect((await redeemWith(otherCertificate)).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG is bound to another client certificate",
					});
				});

				it("answers server_error for a thumbprint in another encoding", async () => {
					const { present, rasContext } = await bootCertificate();
					const logged = vi.spyOn(rasContext.logger, "error");
					expect((await present(overTls(hexThumbprint))).error).toMatchObject({
						error: "server_error",
					});
					expect(logged).toHaveBeenCalledWith(
						expect.stringContaining("getClientCertificateThumbprint"),
					);
				});

				it("answers server_error for a strategy's thumbprint in another encoding", async () => {
					const { crafted, claims, createRasClient, redeem, rasContext } =
						await bootCrafted({
							rasPlugins: [certificateStrategy(hexThumbprint)],
						});
					const client = await createRasClient({
						token_endpoint_auth_method: assertionMethod,
					});
					const logged = vi.spyOn(rasContext.logger, "error");
					const { error } = await redeem(
						await crafted.sign({
							...claims,
							client_id: client.client_id,
							cnf: { "x5t#S256": hexThumbprint },
						}),
						{ client_id: client.client_id, client_secret: "" },
						certificateAssertion,
					);
					expect(error).toMatchObject({ error: "server_error" });
					expect(logged).toHaveBeenCalledWith(
						expect.stringContaining("clientAuthentication strategy"),
					);
				});

				it("cannot stand in for the DPoP binding a client requires", async () => {
					const { crafted, claims, createRasClient, redeem } =
						await bootCertificate();
					const client = await createRasClient({
						dpop_bound_access_tokens: true,
					});
					const { error } = await redeem(
						await crafted.sign({
							...claims,
							client_id: client.client_id,
							cnf: { "x5t#S256": certificate },
						}),
						client,
						{},
						overTls(certificate),
					);
					expect(error).toMatchObject({ error: "invalid_dpop_proof" });
				});

				it("leaves the access token of an unbound ID-JAG unbound", async () => {
					const { crafted, claims, rasAgent, redeem } = await bootCertificate();
					const { data } = await redeem(
						await crafted.sign(claims),
						rasAgent,
						{},
						overTls(certificate),
					);
					expect(decodeJwt(data!.access_token)).not.toHaveProperty("cnf");
				});
			});

			/**
			 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-9.11.1.2
			 * @see https://datatracker.ietf.org/doc/html/draft-parecki-oauth-jwt-dpop-grant-02#section-5
			 */
			describe("bound to a DPoP key", () => {
				const bothGrants = {
					rasGrantTypes: [JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
				};

				async function bootBound(
					options: Parameters<typeof bootCrafted>[0] = bothGrants,
				) {
					const booted = await bootCrafted(options);
					const key = await createDpopKey();
					const idJag = await booted.crafted.sign({
						...booted.claims,
						cnf: { jkt: key.jkt },
					});
					return { ...booted, key, idJag };
				}

				it("issues an access token bound to the same key", async () => {
					const { redeemBound, key, idJag, rasUser } = await bootBound();
					const { data, error } = await redeemBound(
						idJag,
						await createDpopProof(key, { url: rasTokenUrl }),
					);
					expect(error).toBeNull();
					expect(data).toMatchObject({ token_type: "DPoP", scope: "read" });
					expect(data?.refresh_token).toBeUndefined();
					expect(decodeJwt(data!.access_token)).toMatchObject({
						sub: rasUser.id,
						aud: mcp,
						cnf: { jkt: key.jkt },
					});
					// Bound or not, an ID-JAG is accepted once.
					const again = await redeemBound(
						idJag,
						await createDpopProof(key, { url: rasTokenUrl }),
					);
					expect(again.error).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG has already been used",
					});
				});

				it("refuses it without a proof, and does not spend it", async () => {
					const { redeemBound, key, idJag } = await bootBound();
					expect((await redeemBound(idJag)).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires a DPoP proof of the key it is bound to",
					});
					const proof = await createDpopProof(key, { url: rasTokenUrl });
					expect((await redeemBound(idJag, proof)).error).toBeNull();
				});

				it("refuses a proof of another key, and does not spend it", async () => {
					const { redeemBound, key, idJag } = await bootBound();
					const stolen = await createDpopProof(await createDpopKey(), {
						url: rasTokenUrl,
					});
					expect((await redeemBound(idJag, stolen)).error).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG is bound to another DPoP key",
					});
					const proof = await createDpopProof(key, { url: rasTokenUrl });
					expect((await redeemBound(idJag, proof)).error).toBeNull();
				});

				it("refuses an invalid or replayed proof with invalid_dpop_proof", async () => {
					const { redeemBound, key, idJag, crafted, claims } =
						await bootBound();
					const elsewhere = await createDpopProof(key, { url: idpTokenUrl });
					expect((await redeemBound(idJag, elsewhere)).error).toMatchObject({
						error: "invalid_dpop_proof",
					});
					const proof = await createDpopProof(key, { url: rasTokenUrl });
					expect((await redeemBound(idJag, proof)).error).toBeNull();
					const next = await crafted.sign({
						...claims,
						jti: generateRandomString(16),
						cnf: { jkt: key.jkt },
					});
					expect((await redeemBound(next, proof)).error).toMatchObject({
						error: "invalid_dpop_proof",
					});
				});

				it("takes a nonce retry with the same ID-JAG", async () => {
					const { ras, rasAgent, key, idJag } = await bootBound({
						...bothGrants,
						rasProvider: { dpop: { nonce: { required: true } } },
					});
					const present = async (nonce?: string) =>
						ras.auth.handler(
							new Request(rasTokenUrl, {
								method: "POST",
								headers: {
									"content-type": "application/x-www-form-urlencoded",
									DPoP: await createDpopProof(key, {
										url: rasTokenUrl,
										nonce,
									}),
								},
								body: new URLSearchParams({
									grant_type: JWT_DPOP_GRANT_TYPE,
									assertion: idJag,
									client_id: rasAgent.client_id,
									client_secret: rasAgent.client_secret!,
								}),
							}),
						);
					const challenge = await present();
					expect(challenge.status).toBe(400);
					expect(await challenge.json()).toMatchObject({
						error: "use_dpop_nonce",
					});
					const retry = await present(challenge.headers.get("DPoP-Nonce")!);
					expect(retry.status).toBe(200);
					expect(await retry.json()).toMatchObject({ token_type: "DPoP" });
				});

				/**
				 * The draft has the server refuse this. It is accepted on purpose, so
				 * that clients of other implementations, which send it, keep working.
				 */
				it("accepts it with the JWT bearer grant too, with its proof", async () => {
					const { redeem, redeemBound, rasAgent, rasUser, key, idJag } =
						await bootBound();
					const proof = () => createDpopProof(key, { url: rasTokenUrl });
					const { data, error } = await redeem(
						idJag,
						rasAgent,
						{},
						{ DPoP: await proof() },
					);
					expect(error).toBeNull();
					expect(data).toMatchObject({ token_type: "DPoP", scope: "read" });
					expect(data?.refresh_token).toBeUndefined();
					expect(decodeJwt(data!.access_token)).toMatchObject({
						sub: rasUser.id,
						aud: mcp,
						cnf: { jkt: key.jkt },
					});
					// Used with one grant, it is used for the other.
					expect((await redeemBound(idJag, await proof())).error).toMatchObject(
						{
							error: "invalid_grant",
							error_description: "the ID-JAG has already been used",
						},
					);
				});

				it("refuses it with the JWT bearer grant without a proof of its key, and logs why", async () => {
					const { redeem, rasAgent, rasContext, key, idJag } =
						await bootBound();
					const warn = vi.spyOn(rasContext.logger, "warn");
					const present = (proof: string) =>
						redeem(idJag, rasAgent, {}, { DPoP: proof });

					expect((await redeem(idJag)).error).toMatchObject({
						error: "invalid_grant",
						error_description:
							"the ID-JAG requires a DPoP proof of the key it is bound to",
					});
					expect(warn).toHaveBeenLastCalledWith(
						expect.stringMatching(
							`${rasAgent.client_id}.*the request has no DPoP proof`,
						),
					);

					const stolen = await createDpopProof(await createDpopKey(), {
						url: rasTokenUrl,
					});
					expect((await present(stolen)).error).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG is bound to another DPoP key",
					});
					expect(warn).toHaveBeenLastCalledWith(
						expect.stringMatching(
							`${rasAgent.client_id}.*the request proves another key`,
						),
					);

					const elsewhere = await createDpopProof(key, { url: idpTokenUrl });
					expect((await present(elsewhere)).error).toMatchObject({
						error: "invalid_dpop_proof",
					});

					// None of the refusals spent it.
					const proof = await createDpopProof(key, { url: rasTokenUrl });
					expect((await present(proof)).error).toBeNull();
				});

				it("refuses an ID-JAG without cnf with the grant for bound ones", async () => {
					const { redeemBound, crafted, claims, key } = await bootBound();
					const { error } = await redeemBound(
						await crafted.sign(claims),
						await createDpopProof(key, { url: rasTokenUrl }),
					);
					expect(error).toMatchObject({
						error: "invalid_grant",
						error_description: "the ID-JAG is not bound to a DPoP key",
					});
				});

				it.each([
					["JWT bearer", JWT_BEARER_GRANT_TYPE, JWT_DPOP_GRANT_TYPE],
					["DPoP", JWT_DPOP_GRANT_TYPE, JWT_BEARER_GRANT_TYPE],
				])(
					"lets a client registered for the %s grant alone use only that one",
					async (_, registered, other) => {
						const { redeem, rasAgent, key, idJag } = await bootBound({
							rasGrantTypes: [registered],
						});
						const present = async (grant_type: string) =>
							redeem(
								idJag,
								rasAgent,
								{ grant_type },
								{ DPoP: await createDpopProof(key, { url: rasTokenUrl }) },
							);
						expect((await present(other)).error).toMatchObject({
							error: "unauthorized_client",
						});
						expect((await present(registered)).data).toMatchObject({
							token_type: "DPoP",
						});
					},
				);

				it("still requires client authentication", async () => {
					const { ras, rasAgent, key, idJag } = await bootBound();
					const { error } = await formPoster(ras.client)<TokenResponse>(
						"/oauth2/token",
						{
							grant_type: JWT_DPOP_GRANT_TYPE,
							assertion: idJag,
							client_id: rasAgent.client_id,
						},
						{ DPoP: await createDpopProof(key, { url: rasTokenUrl }) },
					);
					expect(error).toMatchObject({ error: "invalid_client" });
				});

				it("links no account before the key is proven", async () => {
					const crafted = await craftingIssuer();
					const booted = await boot({
						...bothGrants,
						linkUser: false,
						trusted: {
							issuer: crafted.issuer,
							jwksUri: crafted.jwksUri,
							trustEmail: true,
						},
					});
					vi.restoreAllMocks();
					routeFetch(crafted.route);
					const key = await createDpopKey();
					const now = Math.floor(Date.now() / 1000);
					const idJag = await crafted.sign({
						iss: crafted.issuer,
						sub: "email-user",
						aud: rasIssuer,
						client_id: booted.rasAgent.client_id,
						jti: generateRandomString(16),
						iat: now,
						exp: now + 120,
						resource: mcp,
						email: booted.rasUser.email,
						cnf: { jkt: key.jkt },
					});
					const linked = async () =>
						(
							await booted.rasContext.internalAdapter.findAccounts(
								booted.rasUser.id,
							)
						).some((account) => account.providerId === providerId);
					expect((await booted.redeemBound(idJag)).error).toMatchObject({
						error: "invalid_grant",
					});
					expect(await linked()).toBe(false);
					const proof = await createDpopProof(key, { url: rasTokenUrl });
					expect((await booted.redeemBound(idJag, proof)).error).toBeNull();
					expect(await linked()).toBe(true);
				});

				it("binds the token of an unbound ID-JAG to a proof sent with the JWT bearer grant", async () => {
					const { redeem, rasAgent, crafted, claims, key } = await bootBound(
						{},
					);
					const { data, error } = await redeem(
						await crafted.sign(claims),
						rasAgent,
						{},
						{ DPoP: await createDpopProof(key, { url: rasTokenUrl }) },
					);
					expect(error).toBeNull();
					expect(data).toMatchObject({ token_type: "DPoP" });
					expect(decodeJwt(data!.access_token)).toMatchObject({
						cnf: { jkt: key.jkt },
					});
				});
			});

			it("rejects a resource this server does not serve", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { error } = await redeem(
					await crafted.sign({
						...claims,
						resource: "https://elsewhere.example.com",
					}),
				);
				expect(error).toMatchObject({
					error: "invalid_grant",
					error_description:
						"the ID-JAG resource https://elsewhere.example.com is not served here",
				});
			});

			it("never grants openid or offline_access", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const { data, error } = await redeem(
					await crafted.sign({
						...claims,
						scope: "openid offline_access read",
					}),
				);
				expect(error).toBeNull();
				expect(data).toMatchObject({ scope: "read" });
				expect(data?.refresh_token).toBeUndefined();
				expect(data?.id_token).toBeUndefined();
			});

			it("tolerates an IdP clock a little ahead, not a future grant", async () => {
				const { crafted, claims, redeem } = await bootCrafted();
				const ahead = await redeem(
					await crafted.sign({
						...claims,
						iat: claims.iat + 2,
						exp: claims.exp + 2,
					}),
				);
				expect(ahead.error).toBeNull();
				const future = await redeem(
					await crafted.sign({
						...claims,
						jti: generateRandomString(16),
						iat: claims.iat + 600,
						exp: claims.iat + 720,
					}),
				);
				expect(future.error).toMatchObject({
					error: "invalid_grant",
					error_description: "the ID-JAG was issued in the future",
				});
			});

			it("matches by email unless the IdP says it is unverified", async () => {
				const crafted = await craftingIssuer();
				const booted = await boot({
					linkUser: false,
					trusted: {
						issuer: crafted.issuer,
						jwksUri: crafted.jwksUri,
						trustEmail: true,
					},
				});
				vi.restoreAllMocks();
				routeFetch(crafted.route);
				const now = Math.floor(Date.now() / 1000);
				const claims = {
					iss: crafted.issuer,
					aud: rasIssuer,
					client_id: booted.rasAgent.client_id,
					iat: now,
					exp: now + 120,
					resource: mcp,
					email: booted.rasUser.email,
				};
				const unverified = await booted.redeem(
					await crafted.sign({
						...claims,
						sub: "unverified-user",
						jti: generateRandomString(16),
						email_verified: false,
					}),
				);
				expect(unverified.error).toMatchObject({ error: "access_denied" });
				// The draft defines no email_verified claim; the option is the trust.
				const { data, error } = await booted.redeem(
					await crafted.sign({
						...claims,
						sub: "email-user",
						jti: generateRandomString(16),
					}),
				);
				expect(error).toBeNull();
				expect(decodeJwt(data!.access_token).sub).toBe(booted.rasUser.id);
			});

			it("requires the configured tenant", async () => {
				const crafted = await craftingIssuer();
				const booted = await boot({
					trusted: {
						issuer: crafted.issuer,
						jwksUri: crafted.jwksUri,
						tenant: "acme",
					},
				});
				vi.restoreAllMocks();
				routeFetch(crafted.route);
				await booted.rasContext.internalAdapter.linkAccount({
					userId: booted.rasUser.id,
					providerId,
					accountId: "crafted-user",
				});
				const now = Math.floor(Date.now() / 1000);
				const claims = {
					iss: crafted.issuer,
					sub: "crafted-user",
					aud: rasIssuer,
					client_id: booted.rasAgent.client_id,
					iat: now,
					exp: now + 120,
				};
				const other = await booted.redeem(
					await crafted.sign({
						...claims,
						jti: generateRandomString(16),
						tenant: "globex",
					}),
				);
				expect(other.error).toMatchObject({
					error: "invalid_grant",
					error_description: "the ID-JAG is for another tenant",
				});
				const own = await booted.redeem(
					await crafted.sign({
						...claims,
						jti: generateRandomString(16),
						tenant: "acme",
					}),
				);
				expect(own.error).toBeNull();
			});
		});

		/**
		 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-4.3
		 */
		describe("ID-JAG subject tokens beyond ID tokens", () => {
			const both = {
				subjectTokenTypes: ["id_token", "refresh_token"],
			} as const;

			/** Exchanges `subjectToken` as a refresh token for an ID-JAG. */
			const withRefreshToken = (
				requestIdJag: Awaited<ReturnType<typeof boot>>["requestIdJag"],
				subjectToken: string,
			) =>
				requestIdJag({
					subject_token: subjectToken,
					subject_token_type: REFRESH_TOKEN_TYPE,
				});

			it("refuses a refresh token unless subjectTokenTypes allows it", async () => {
				const { idToken, requestIdJag } = await boot();
				const { refresh_token } = await idToken(["openid", "offline_access"]);
				const { error } = await withRefreshToken(requestIdJag, refresh_token!);
				expect(error).toMatchObject({
					error: "invalid_request",
					error_description: `subject_token_type must be ${ID_TOKEN_TYPE}`,
				});
			});

			it("issues an ID-JAG for a refresh token without rotating it", async () => {
				const allowIssuance = vi.fn(() => true);
				const {
					idToken,
					requestIdJag,
					redeem,
					idpUser,
					rasUser,
					agent,
					postIdp,
				} = await boot({ idJag: { ...both, allowIssuance } });
				const tokens = await idToken(["openid", "offline_access"]);
				const { data, error } = await withRefreshToken(
					requestIdJag,
					tokens.refresh_token!,
				);
				expect(error).toBeNull();
				const claims = decodeJwt(data!.access_token);
				expect(claims).toMatchObject({ sub: idpUser.id, aud: rasIssuer });
				expect(typeof claims.auth_time).toBe("number");
				const [request] = allowIssuance.mock.calls[0] as unknown as [
					{ subject: { type: string; scopes: string[] }; idToken?: unknown },
				];
				expect(request.subject).toMatchObject({
					type: "refresh_token",
					scopes: expect.arrayContaining(["openid", "offline_access"]),
				});
				expect(request).not.toHaveProperty("idToken");
				const redeemed = await redeem(data!.access_token);
				expect(redeemed.error).toBeNull();
				expect(decodeJwt(redeemed.data!.access_token).sub).toBe(rasUser.id);
				// The refresh token was neither rotated nor consumed.
				const refreshed = await postIdp<TokenResponse>("/oauth2/token", {
					grant_type: "refresh_token",
					refresh_token: tokens.refresh_token!,
					client_id: agent.client_id,
					client_secret: agent.client_secret!,
				});
				expect(refreshed.error).toBeNull();
			});

			it("still hands allowIssuance the ID token for an ID token subject", async () => {
				const allowIssuance = vi.fn(() => true);
				const { requestIdJag } = await boot({
					idJag: { ...both, allowIssuance },
				});
				expect((await requestIdJag()).error).toBeNull();
				const [request] = allowIssuance.mock.calls[0] as unknown as [
					{
						subject: { type: string; claims: JWTPayload };
						idToken?: JWTPayload;
					},
				];
				expect(request.subject.type).toBe("id_token");
				expect(request.idToken).toEqual(request.subject.claims);
			});

			it("refuses an unknown refresh token", async () => {
				const { requestIdJag } = await boot({ idJag: both });
				const { error } = await withRefreshToken(
					requestIdJag,
					"not-a-refresh-token",
				);
				expect(error).toMatchObject({
					error: "invalid_request",
					error_description: "subject_token is invalid",
				});
			});

			it("treats a rotated refresh token as reuse and revokes the grant", async () => {
				const { idToken, requestIdJag, postIdp, agent } = await boot({
					idJag: both,
				});
				const first = (await idToken(["openid", "offline_access"]))
					.refresh_token!;
				const refresh = (refresh_token: string) =>
					postIdp<TokenResponse>("/oauth2/token", {
						grant_type: "refresh_token",
						refresh_token,
						client_id: agent.client_id,
						client_secret: agent.client_secret!,
					});
				const second = (await refresh(first)).data!.refresh_token!;
				expect((await withRefreshToken(requestIdJag, second)).error).toBeNull();
				// No replay window is configured, so the rotated token is reuse at once.
				expect(
					(await withRefreshToken(requestIdJag, first)).error,
				).toMatchObject({
					error_description: "subject_token is invalid",
				});
				expect((await refresh(second)).error).toMatchObject({
					error: "invalid_grant",
				});
				expect(
					(await withRefreshToken(requestIdJag, second)).error,
				).toMatchObject({
					error_description: "subject_token is invalid",
				});
			});

			/**
			 * @see https://openid.net/specs/openid-connect-core-1_0.html#PairwiseAlg
			 */
			it("traces a pairwise client's ID token to its user through sid", async () => {
				const { requestIdJag, redeem, idpUser, idToken } = await boot({
					pairwise: true,
					agentClient: { subject_type: "pairwise", enable_end_session: true },
				});
				const subjectIdToken = (await idToken()).id_token!;
				expect(decodeJwt(subjectIdToken).sub).not.toBe(idpUser.id);
				const { data, error } = await requestIdJag({
					subject_token: subjectIdToken,
				});
				expect(error).toBeNull();
				expect(decodeJwt(data!.access_token).sub).toBe(idpUser.id);
				expect((await redeem(data!.access_token)).error).toBeNull();
			});

			it("refuses a pairwise client's ID token that names no session", async () => {
				const { requestIdJag } = await boot({
					pairwise: true,
					agentClient: { subject_type: "pairwise" },
				});
				const { error } = await requestIdJag();
				expect(error).toMatchObject({
					error: "invalid_request",
					error_description: expect.stringContaining("names its session (sid)"),
				});
			});

			/**
			 * @see https://datatracker.ietf.org/doc/html/draft-ietf-oauth-identity-assertion-authz-grant-06#section-5.2
			 */
			it("names the user as the audience's relying party registration knows them", async () => {
				const audience: OAuthIdJagAudience = { issuer: rasIssuer };
				const allowIssuance = vi.fn((_: OAuthIdJagIssuanceRequest) => true);
				const {
					createRelyingParty,
					idToken,
					requestIdJag,
					redeem,
					idpUser,
					rasUser,
					rasContext,
					rasAgent,
					agent,
				} = await boot({
					pairwise: true,
					linkUser: false,
					idJag: { audiences: [audience], allowIssuance },
				});
				audience.clientIds = { [agent.client_id]: rasAgent.client_id };
				const relyingParty = await createRelyingParty({
					subject_type: "pairwise",
				});
				audience.relyingPartyClientId = relyingParty.client_id;
				// The account the RAS stored when the user signed in there.
				const signIn = await idToken(
					["openid"],
					relyingParty,
					relyingPartyRedirectUri,
				);
				const pairwiseSub = decodeJwt(signIn.id_token!).sub!;
				expect(pairwiseSub).not.toBe(idpUser.id);
				await rasContext.internalAdapter.linkAccount({
					userId: rasUser.id,
					providerId,
					accountId: pairwiseSub,
				});

				const { data, error } = await requestIdJag();
				expect(error).toBeNull();
				expect(decodeJwt(data!.access_token).sub).toBe(pairwiseSub);
				expect(allowIssuance.mock.calls[0]?.[0]).toMatchObject({
					sub: pairwiseSub,
					user: { id: idpUser.id },
				});
				const redeemed = await redeem(data!.access_token);
				expect(redeemed.error).toBeNull();
				expect(decodeJwt(redeemed.data!.access_token).sub).toBe(rasUser.id);
			});

			it("keeps the user's ID for a relying party with public subjects", async () => {
				const audience: OAuthIdJagAudience = { issuer: rasIssuer };
				const { createRelyingParty, requestIdJag, idpUser } = await boot({
					pairwise: true,
					idJag: { audiences: [audience] },
				});
				audience.relyingPartyClientId = (await createRelyingParty()).client_id;
				const { data } = await requestIdJag();
				expect(decodeJwt(data!.access_token).sub).toBe(idpUser.id);
			});

			it("answers server_error while relyingPartyClientId names no enabled client", async () => {
				const audience: OAuthIdJagAudience = {
					issuer: rasIssuer,
					relyingPartyClientId: "no-such-client",
				};
				const { createRelyingParty, requestIdJag, idpContext } = await boot({
					idJag: { audiences: [audience] },
				});
				const logged = vi.spyOn(idpContext.logger, "error");
				const misconfigured = {
					error: "server_error",
					error_description: "the audience is misconfigured",
				};
				expect((await requestIdJag()).error).toMatchObject(misconfigured);
				expect(logged).toHaveBeenLastCalledWith(
					expect.stringContaining("an unknown client as relyingPartyClientId"),
				);

				const { client_id } = await createRelyingParty();
				await idpContext.adapter.update({
					model: "oauthClient",
					where: [{ field: "clientId", value: client_id }],
					update: { disabled: true },
				});
				audience.relyingPartyClientId = client_id;
				expect((await requestIdJag()).error).toMatchObject(misconfigured);
				expect(logged).toHaveBeenLastCalledWith(
					expect.stringContaining("a disabled client as relyingPartyClientId"),
				);
			});

			it("refuses an empty or unknown subjectTokenTypes at start-up", () => {
				const audiences = [{ issuer: rasIssuer }];
				expect(() =>
					oauthTokenExchange({ idJag: { audiences, subjectTokenTypes: [] } }),
				).toThrow("subjectTokenTypes cannot be empty");
				expect(() =>
					oauthTokenExchange({
						idJag: {
							audiences,
							subjectTokenTypes: ["saml2" as "id_token"],
						},
					}),
				).toThrow("subjectTokenTypes has an unknown type: saml2");
			});
		});
	});

	it("rejects invalid options at setup", () => {
		expect(() => oauthIdentityAssertionGrant({ trustedIssuers: [] })).toThrow(
			"trustedIssuers cannot be empty",
		);
		expect(() => oauthTokenExchange({ idJag: { audiences: [] } })).toThrow(
			"idJag.audiences cannot be empty",
		);
		expect(() =>
			oauthIdentityAssertionGrant({
				trustedIssuers: [{ issuer: idpIssuer, providerId }],
				authorizationDetailsTypes: {},
			}),
		).toThrow("authorizationDetailsTypes cannot be empty");
		expect(() =>
			oauthTokenExchange({
				idJag: {
					audiences: [{ issuer: rasIssuer, authorizationDetailsTypes: {} }],
				},
			}),
		).toThrow("authorizationDetailsTypes cannot be empty");
		expect(() =>
			oauthTokenExchange({
				idJag: { audiences: [{ issuer: rasIssuer }], expiresIn: 0 },
			}),
		).toThrow("idJag.expiresIn must be a positive integer");
	});
});
