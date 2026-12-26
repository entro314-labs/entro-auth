import type { AuthContext, GenericEndpointContext } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { getJwks } from "entro-auth/oauth2";
import type { User } from "entro-auth/types";
import type { JWTPayload } from "jose";
import {
	createLocalJWKSet,
	decodeJwt,
	decodeProtectedHeader,
	errors as joseErrors,
	jwtVerify,
} from "jose";
import { getRegisteredDetailsTypes } from "./authorization-details";
import { normalizeClientAuthenticationParameters } from "./client-authentication";
import type { OAuthClientCertificateThumbprint } from "./client-certificate";
import { resolveClientCertificate } from "./client-certificate";
import { getDpopProofJwt } from "./dpop";
import { extendOAuthProvider } from "./extensions";
import {
	ID_JAG_GRANT_PROFILE,
	ID_JAG_JWT_TYPE,
	JWT_BEARER_GRANT_TYPE,
	JWT_DPOP_GRANT_TYPE,
} from "./id-jag";
import type { OAuthIdJagAuthorizationDetailsTypes } from "./id-jag-details";
import {
	assertDetailsTypes,
	grantIdJagDetails,
	locationsOf,
} from "./id-jag-details";
import { getAcceptedIssuers, getIssuer } from "./issuer";
import {
	findCoveringResource,
	warnConfusableResources,
} from "./resource-locations";
import {
	getResource,
	getResourceIdentifiers,
	resolveResourcePolicy,
} from "./resources";
import { createUserTokens, sameConfirmation } from "./token";
import type {
	Confirmation,
	OAuthAuthorizationDetail,
	OAuthExtensionGrantHandlerInput,
	OAuthProviderExtension,
	OAuthTokenResponse,
	SchemaClient,
	Scope,
} from "./types";
import {
	isConfirmation,
	parseClientMetadata,
	parseScopes,
	tokenError,
} from "./utils";
import {
	consumeSingleUseKey,
	getAssertionClockTolerance,
} from "./utils/client-assertion";

/** An identity provider whose ID-JAGs this server accepts. */
export interface OAuthTrustedIdJagIssuer {
	/**
	 * The identity provider's issuer identifier. An ID-JAG's `iss` must equal
	 * it exactly.
	 */
	issuer: string;
	/**
	 * URL of the identity provider's JWK Set. Without it, the `jwks_uri` is
	 * read from the issuer's authorization server metadata (RFC 8414), or else
	 * its OpenID Connect discovery document, whose `issuer` must equal
	 * {@link OAuthTrustedIdJagIssuer.issuer}.
	 */
	jwksUri?: string;
	/**
	 * The `providerId` of the accounts that link users to this identity
	 * provider, such as the ID of the SSO or OAuth provider they sign in with.
	 * An ID-JAG's `sub` is looked up as the `accountId` of an account with
	 * this `providerId`.
	 */
	providerId: string;
	/**
	 * For an issuer that serves several tenants: the tenant this server trusts.
	 * An ID-JAG must carry it as `tenant`.
	 */
	tenant?: string;
	/**
	 * JWS algorithms accepted on this issuer's ID-JAGs.
	 *
	 * @default ["RS256", "RS384", "RS512", "PS256", "PS384", "PS512", "ES256", "ES384", "ES512", "EdDSA", "Ed25519", "ML-DSA-44", "ML-DSA-65", "ML-DSA-87"]
	 */
	algorithms?: string[];
	/**
	 * Whether this identity provider is trusted to assert users' email
	 * addresses. When an ID-JAG's `sub` is not linked to a user yet, an
	 * ID-JAG with `email` then signs in the user with that email address,
	 * unless it also carries `email_verified: false`, and links the account so
	 * later grants match by `sub`. Enable it only for an identity provider
	 * that controls the email domains its users have: anyone who can set an
	 * address there can act as the user who has it here.
	 *
	 * @default false
	 */
	trustEmail?: boolean;
	/**
	 * Whether public clients (`token_endpoint_auth_method: "none"`) may redeem
	 * this identity provider's ID-JAGs. With `"dpop-bound"`, a request without
	 * client credentials is accepted with the `jwt-dpop` grant when it proves
	 * the DPoP key the ID-JAG is bound to. The ID-JAG's `client_id` then names
	 * the client (draft §4.4.1, §9.1), which must be registered as a public
	 * client for that grant and gets only the scopes and resources it is
	 * registered for. A confidential client must always authenticate.
	 *
	 * The draft recommends client authentication. Without it, this server
	 * relies on the identity provider alone to have bound the ID-JAG to a key
	 * of the client it names.
	 *
	 * @default false
	 */
	publicClients?: false | "dpop-bound";
}

/** Settings for accepting ID-JAGs with the JWT bearer grant. */
export interface OAuthIdentityAssertionGrantOptions {
	/** The identity providers whose ID-JAGs this server accepts. */
	trustedIssuers: OAuthTrustedIdJagIssuer[];
	/**
	 * Longest lifetime, `exp` minus `iat`, accepted on an ID-JAG, in seconds.
	 * Each ID-JAG is accepted once, and its `jti` is remembered until it
	 * expires.
	 *
	 * @default 300
	 */
	maxLifetime?: number;
	/**
	 * Finds the certificate a client presented over mutual TLS, so an ID-JAG
	 * bound to it (`cnf` with `x5t#S256`, RFC 8705) can be redeemed. It is not
	 * called for a client whose `clientAuthentication` strategy proved a
	 * certificate itself. Without either, such an ID-JAG is refused.
	 *
	 * @default undefined, no certificate and no header is trusted
	 */
	getClientCertificateThumbprint?: OAuthClientCertificateThumbprint;
	/**
	 * The RFC 9396 authorization details types an ID-JAG may carry, keyed by
	 * `type` and published as `authorization_details_types_supported`. The
	 * access token and the token response carry what each type's `validate`
	 * returns. An ID-JAG with any other type, with a detail `validate` refuses,
	 * or with a location outside its resources fails with `invalid_grant`,
	 * however trusted its issuer is.
	 *
	 * The details come only from the ID-JAG: with types declared, a request
	 * that has an `authorization_details` parameter of its own is refused.
	 *
	 * @default undefined, an ID-JAG with `authorization_details` is refused
	 */
	authorizationDetailsTypes?: OAuthIdJagAuthorizationDetailsTypes<{
		client: SchemaClient<Scope[]>;
	}>;
}

const DEFAULT_ALGORITHMS = [
	"RS256",
	"RS384",
	"RS512",
	"PS256",
	"PS384",
	"PS512",
	"ES256",
	"ES384",
	"ES512",
	"EdDSA",
	"Ed25519",
	// Verified where the runtime's Web Crypto API has ML-DSA.
	"ML-DSA-44",
	"ML-DSA-65",
	"ML-DSA-87",
];

// How far ahead of this server's clock an ID-JAG's `iat` may be, beside
// `assertionClockTolerance`, so a slightly fast IdP clock is not refused.
const IAT_LEEWAY_SECONDS = 60;

// Neither is granted through an ID-JAG: there is no sign-in to describe in an
// ID token, and the client asks the identity provider again instead of
// refreshing (draft §4.4.4).
const NON_GRANTABLE_SCOPES = new Set(["openid", "offline_access"]);

// Claims this server does not implement. Ignoring one would grant more than
// the identity provider meant, so the ID-JAG is refused instead.
const UNSUPPORTED_CLAIMS = ["act"];

const MAX_ASSERTION_LENGTH = 16 * 1024;
const DISCOVERY_TTL_MS = 60 * 60 * 1000;
const DISCOVERY_TIMEOUT_MS = 5_000;

function invalidGrant(description: string): never {
	tokenError("BAD_REQUEST", "invalid_grant", description);
}

function accessDenied(description: string): never {
	tokenError("BAD_REQUEST", "access_denied", description);
}

/** RFC 8414 §3.1 and OpenID Connect Discovery §4 metadata URLs of `issuer`. */
function metadataUrls(issuer: string): string[] {
	const url = new URL(issuer);
	const path = url.pathname.replace(/\/$/, "");
	return [
		`${url.origin}/.well-known/oauth-authorization-server${path}`,
		`${url.origin}${path}/.well-known/openid-configuration`,
	];
}

async function fetchMetadata(url: string): Promise<unknown> {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), DISCOVERY_TIMEOUT_MS);
	try {
		const response = await fetch(url, {
			headers: { accept: "application/json" },
			// Not "error": Workers rejects it. The status check refuses redirects.
			redirect: "manual",
			signal: controller.signal,
		});
		if (response.status !== 200) return undefined;
		return await response.json();
	} catch {
		return undefined;
	} finally {
		clearTimeout(timeout);
	}
}

/**
 * Finds the `jwks_uri` of a trusted issuer from its metadata, whose `issuer`
 * must equal the configured one (RFC 8414 §3.3).
 */
async function discoverJwksUri(issuer: string): Promise<string> {
	for (const url of metadataUrls(issuer)) {
		const metadata = await fetchMetadata(url);
		if (!isRecord(metadata) || metadata.issuer !== issuer) continue;
		const jwksUri = metadata.jwks_uri;
		if (typeof jwksUri === "string" && URL.canParse(jwksUri)) return jwksUri;
	}
	tokenError(
		"INTERNAL_SERVER_ERROR",
		"server_error",
		"the ID-JAG issuer's keys could not be found",
	);
}

function validateOptions(options: OAuthIdentityAssertionGrantOptions) {
	const prefix = "oauthIdentityAssertionGrant";
	if (!options.trustedIssuers.length) {
		throw new EntroAuthError(`${prefix}: trustedIssuers cannot be empty`);
	}
	const seen = new Set<string>();
	for (const trusted of options.trustedIssuers) {
		if (!URL.canParse(trusted.issuer)) {
			throw new EntroAuthError(
				`${prefix}: trusted issuer must be a URL: ${trusted.issuer}`,
			);
		}
		if (seen.has(trusted.issuer)) {
			throw new EntroAuthError(
				`${prefix}: trustedIssuers lists ${trusted.issuer} more than once`,
			);
		}
		seen.add(trusted.issuer);
		if (trusted.jwksUri !== undefined && !URL.canParse(trusted.jwksUri)) {
			throw new EntroAuthError(
				`${prefix}: jwksUri must be a URL: ${trusted.jwksUri}`,
			);
		}
		if (!trusted.providerId.trim()) {
			throw new EntroAuthError(
				`${prefix}: providerId of ${trusted.issuer} cannot be empty`,
			);
		}
		if (trusted.algorithms?.length === 0) {
			throw new EntroAuthError(
				`${prefix}: algorithms of ${trusted.issuer} cannot be empty`,
			);
		}
	}
	assertDetailsTypes(options.authorizationDetailsTypes, prefix);
	const maxLifetime = options.maxLifetime ?? 300;
	if (!Number.isInteger(maxLifetime) || maxLifetime <= 0) {
		throw new EntroAuthError(
			`${prefix}: maxLifetime must be a positive integer`,
		);
	}
}

/** Every value of a parameter the token route may collect into an array. */
function parameterValues(value: unknown): unknown[] {
	return [value].flat().filter((entry) => entry != null);
}

/** The `resource` claim as a list, or `undefined` without one. */
function claimedResources(resource: unknown): string[] | undefined {
	if (resource === undefined) return undefined;
	const list = [resource].flat();
	if (
		list.length === 0 ||
		!list.every((entry): entry is string => typeof entry === "string")
	) {
		invalidGrant("the ID-JAG resource claim is invalid");
	}
	return list;
}

/**
 * Finds the local user an ID-JAG names: the owner of the account linking its
 * `sub` to the issuer, or with `trustEmail`, the user with its verified
 * email address, whose account is then linked.
 */
async function resolveUser(
	ctx: GenericEndpointContext,
	trusted: OAuthTrustedIdJagIssuer,
	claims: JWTPayload & { sub: string },
): Promise<User> {
	const { internalAdapter } = ctx.context;
	const owner = await internalAdapter.findAccountOwnerByKey({
		providerId: trusted.providerId,
		accountId: claims.sub,
	});
	if (owner?.kind === "owned") return owner.user;
	if (
		!owner &&
		trusted.trustEmail &&
		typeof claims.email === "string" &&
		claims.email_verified !== false
	) {
		const found = await internalAdapter.findUserByEmail(
			claims.email.toLowerCase(),
			{ includeAccounts: true },
		);
		// A user linked to another subject at this issuer is someone else there.
		if (
			found &&
			!found.accounts.some(
				(account) => account.providerId === trusted.providerId,
			)
		) {
			await internalAdapter.linkAccount({
				userId: found.user.id,
				providerId: trusted.providerId,
				accountId: claims.sub,
			});
			return found.user;
		}
	}
	accessDenied("the ID-JAG subject is not linked to a user");
}

/**
 * Verifies an ID-JAG (draft §4.4.1): its `typ`, a trusted `iss`, the
 * signature with that issuer's keys, `aud` naming only this server, the
 * time claims, and the claims this server does not implement.
 */
async function verifyIdJag(
	ctx: GenericEndpointContext,
	opts: OAuthExtensionGrantHandlerInput["opts"],
	options: OAuthIdentityAssertionGrantOptions,
	assertion: string,
	resolveJwksUri: (trusted: OAuthTrustedIdJagIssuer) => Promise<string>,
) {
	let typ: unknown;
	let iss: unknown;
	try {
		typ = decodeProtectedHeader(assertion).typ;
		iss = decodeJwt(assertion).iss;
	} catch {
		invalidGrant("assertion is not a JWT");
	}
	if (
		typeof typ !== "string" ||
		typ.toLowerCase().replace(/^application\//, "") !== ID_JAG_JWT_TYPE
	) {
		invalidGrant("assertion is not an ID-JAG");
	}
	// Matched before anything is fetched, so an untrusted token reaches no URL.
	const trusted = options.trustedIssuers.find(
		(candidate) => candidate.issuer === iss,
	);
	if (!trusted) invalidGrant("the ID-JAG issuer is not trusted");
	// Draft §9.4: an ID-JAG this server issued itself is not a cross-domain grant.
	if (getAcceptedIssuers(ctx.context, opts).includes(trusted.issuer)) {
		invalidGrant("the ID-JAG issuer is not trusted");
	}
	const clockTolerance = getAssertionClockTolerance(opts);
	const jwks = await getJwks(assertion, {
		jwksFetch: await resolveJwksUri(trusted),
	});
	let claims: JWTPayload;
	try {
		({ payload: claims } = await jwtVerify(assertion, createLocalJWKSet(jwks), {
			issuer: trusted.issuer,
			audience: getIssuer(ctx, opts),
			typ: ID_JAG_JWT_TYPE,
			algorithms: trusted.algorithms ?? DEFAULT_ALGORITHMS,
			requiredClaims: ["sub", "jti", "exp", "iat", "client_id"],
			clockTolerance,
		}));
	} catch (error) {
		if (error instanceof joseErrors.JWTExpired) {
			invalidGrant("the ID-JAG has expired");
		}
		if (
			error instanceof joseErrors.JOSEError &&
			error.code !== joseErrors.JWKSTimeout.code &&
			error.code !== joseErrors.JWKSInvalid.code &&
			error.code !== joseErrors.JWKSMultipleMatchingKeys.code
		) {
			invalidGrant("the ID-JAG is invalid");
		}
		throw error;
	}
	// jose accepts an audience list that includes this server; the draft
	// allows only this server.
	if (Array.isArray(claims.aud) && claims.aud.length !== 1) {
		invalidGrant("the ID-JAG must name only this server as its audience");
	}
	const { sub, jti, exp, iat } = claims;
	if (
		typeof sub !== "string" ||
		!sub ||
		typeof jti !== "string" ||
		!jti ||
		typeof exp !== "number" ||
		typeof iat !== "number" ||
		typeof claims.client_id !== "string"
	) {
		invalidGrant("the ID-JAG is invalid");
	}
	const maxLifetime = options.maxLifetime ?? 300;
	if (exp - iat > maxLifetime) {
		invalidGrant(`the ID-JAG lifetime exceeds ${maxLifetime} seconds`);
	}
	if (
		iat >
		Math.floor(Date.now() / 1000) + clockTolerance + IAT_LEEWAY_SECONDS
	) {
		invalidGrant("the ID-JAG was issued in the future");
	}
	if (trusted.tenant !== undefined && claims.tenant !== trusted.tenant) {
		invalidGrant("the ID-JAG is for another tenant");
	}
	const unsupported = [
		...UNSUPPORTED_CLAIMS,
		...(options.authorizationDetailsTypes ? [] : ["authorization_details"]),
	].find((claim) => claims[claim] !== undefined);
	if (unsupported) {
		invalidGrant(`the ID-JAG ${unsupported} claim is not supported`);
	}
	const verified: JWTPayload & {
		sub: string;
		jti: string;
		exp: number;
		client_id: string;
	} = { ...claims, sub, jti, exp, client_id: claims.client_id };
	return { trusted, claims: verified, clockTolerance };
}

/**
 * What an ID-JAG is bound to (draft §9.11): a DPoP key or a client
 * certificate, or `undefined` for one without `cnf`. A `cnf` naming anything
 * but exactly one of them cannot be verified here, so the ID-JAG is refused.
 */
function readBinding(cnf: unknown): Confirmation | undefined {
	if (cnf === undefined) return undefined;
	if (!isConfirmation(cnf)) {
		invalidGrant("the ID-JAG cnf claim is not supported");
	}
	return cnf;
}

/**
 * Requires the request to prove what the ID-JAG is bound to: its DPoP key with
 * a proof, or its certificate. Without it, or with another one, the answer is
 * `invalid_grant` (draft §9.11.1.2, §9.11.2.2) and the reason is logged. An
 * invalid proof is `invalid_dpop_proof` (RFC 9449 §5).
 */
async function proveBinding(
	{ ctx, provider }: OAuthExtensionGrantHandlerInput,
	options: OAuthIdentityAssertionGrantOptions,
	binding: Confirmation,
	request: {
		issuer: string;
		clientId: string;
		/** What client authentication proved. */
		confirmation: Confirmation | undefined;
	},
) {
	const refuse = (reason: string, description: string): never => {
		ctx.context.logger.warn(
			`oauthIdentityAssertionGrant: refused an ID-JAG from ${request.issuer} for client ${request.clientId}: ${reason}`,
		);
		invalidGrant(description);
	};
	if ("jkt" in binding) {
		if (!getDpopProofJwt(ctx)) {
			refuse(
				"it is bound to a DPoP key, and the request has no DPoP proof",
				"the ID-JAG requires a DPoP proof of the key it is bound to",
			);
		}
		const proof = await provider.verifyDpopProof({ required: true });
		if (proof.jkt !== binding.jkt) {
			refuse(
				"it is bound to a DPoP key, and the request proves another key",
				"the ID-JAG is bound to another DPoP key",
			);
		}
		return;
	}
	const certificate = await resolveClientCertificate(
		ctx,
		"oauthIdentityAssertionGrant: getClientCertificateThumbprint",
		request.confirmation,
		options.getClientCertificateThumbprint,
	);
	if (!certificate) {
		refuse(
			"it is bound to a client certificate, and no client certificate is known for the request",
			"the ID-JAG requires the client certificate it is bound to",
		);
	}
	if (!sameConfirmation(certificate, binding)) {
		refuse(
			"it is bound to a client certificate, and the request has another certificate",
			"the ID-JAG is bound to another client certificate",
		);
	}
}

/**
 * Grants the `authorization_details` of an ID-JAG (draft §4.4.1): each detail
 * passes the check of a type this server declares and the client may use.
 *
 * Each location is held to the most specific of all registered resources, so
 * one under a nested resource never passes as a part of its parent. That
 * resource must be among those the ID-JAG names, or among the client's when it
 * names none. `locations` maps each location to it.
 */
async function grantClaimedDetails(
	{ ctx, opts }: OAuthExtensionGrantHandlerInput,
	options: OAuthIdentityAssertionGrantOptions,
	details: unknown,
	client: SchemaClient<Scope[]>,
	claimed: string[] | undefined,
): Promise<{
	details: OAuthAuthorizationDetail[];
	locations: Map<string, string>;
}> {
	const granted = await grantIdJagDetails(details, {
		types: options.authorizationDetailsTypes,
		// RFC 9396 §10: a client that registered types is held to them.
		allowedTypes: getRegisteredDetailsTypes(
			parseClientMetadata(client.metadata),
		),
		input: { client },
		ctx,
		invalid: () =>
			invalidGrant(
				"the ID-JAG authorization_details claim is malformed, has an unsupported type, or is invalid for its type",
			),
	});
	const locations = new Map<string, string>();
	const named = locationsOf(granted);
	if (!named.length) return { details: granted, locations };
	const { registered, permitted } = await getResourceIdentifiers(
		ctx,
		opts,
		client.clientId,
	);
	warnConfusableResources(
		ctx.context.logger,
		options,
		"oauthIdentityAssertionGrant",
		registered,
	);
	for (const location of named) {
		const resource = findCoveringResource(location, registered);
		if (!resource || !(claimed ?? permitted).includes(resource)) {
			invalidGrant(
				`the ID-JAG authorization_details location ${location} is not under a resource ${claimed ? "it grants" : "of the client"}`,
			);
		}
		locations.set(location, resource);
	}
	return { details: granted, locations };
}

function allowsPublicClients(trusted: OAuthTrustedIdJagIssuer): boolean {
	return trusted.publicClients === "dpop-bound";
}

/** The `iss` an assertion claims, or `undefined` when it cannot be read. */
function claimedIssuer(assertion: string): string | undefined {
	try {
		return decodeJwt(assertion).iss;
	} catch {
		return undefined;
	}
}

async function redeemIdJag(
	input: OAuthExtensionGrantHandlerInput,
	options: OAuthIdentityAssertionGrantOptions,
	resolveJwksUri: (trusted: OAuthTrustedIdJagIssuer) => Promise<string>,
): Promise<OAuthTokenResponse> {
	const { ctx, opts, provider, grantType } = input;
	const body = (ctx.body ?? {}) as Record<string, unknown>;
	const assertion = body.assertion;
	if (typeof assertion !== "string" || !assertion) {
		tokenError("BAD_REQUEST", "invalid_request", "assertion is required");
	}
	if (assertion.length > MAX_ASSERTION_LENGTH) {
		invalidGrant("the ID-JAG is invalid");
	}
	// An authenticated client is what stops a copied ID-JAG that is bound to no
	// key. The draft lets the proof of a bound one stand in for it (§4.4, §9.1),
	// which only `publicClients` allows here. That client is known only from the
	// ID-JAG, so it is resolved once the ID-JAG is verified. A request that has
	// credentials is always held to them.
	const mayOmitCredentials =
		grantType === JWT_DPOP_GRANT_TYPE &&
		options.trustedIssuers.some(allowsPublicClients) &&
		!(await normalizeClientAuthenticationParameters(ctx.request, { ...body }))
			.detected;
	// Without credentials, only an ID-JAG of an issuer that allows it is looked
	// at. Any other gets one answer and causes no fetch, so a caller cannot find
	// out which other issuers this server trusts (§9.7). The claim is unverified
	// here; `verifyIdJag` then checks the ID-JAG against that same issuer.
	if (mayOmitCredentials) {
		const issuer = claimedIssuer(assertion);
		if (
			!options.trustedIssuers.some(
				(trusted) => trusted.issuer === issuer && allowsPublicClients(trusted),
			)
		) {
			tokenError(
				"BAD_REQUEST",
				"invalid_client",
				"Missing required client credentials",
			);
		}
	}
	const authenticated = mayOmitCredentials
		? undefined
		: await provider.authenticateClient();
	const { trusted, claims, clockTolerance } = await verifyIdJag(
		ctx,
		opts,
		options,
		assertion,
		resolveJwksUri,
	);
	const bound = readBinding(claims.cnf);
	const dpopBound = bound !== undefined && "jkt" in bound;
	// Without credentials, only a client registered as public passes, under
	// every other rule of its registration.
	const { client, confirmation } =
		authenticated ??
		(await provider.authenticateClient({
			clientId: claims.client_id,
			requireCredentials: !dpopBound,
		}));
	if (claims.client_id !== client.clientId) {
		invalidGrant("the ID-JAG was issued for another client");
	}

	// A DPoP-bound ID-JAG needs a proof of its key with either grant. The drafts
	// give it a grant type of its own (§4.4) and have a server refuse it with the
	// JWT bearer grant, proof or not (draft-parecki-oauth-jwt-dpop-grant §5.2).
	// This server departs from that on purpose, so that clients of other
	// implementations, which send it with the bearer grant and a proof, keep
	// working. What that rule prevents, a bound ID-JAG redeemed without its key,
	// stays refused. The binding is proven before the user is resolved, which
	// can link an account.
	if (grantType === JWT_DPOP_GRANT_TYPE && !dpopBound) {
		invalidGrant("the ID-JAG is not bound to a DPoP key");
	}
	if (bound) {
		await proveBinding(input, options, bound, {
			issuer: trusted.issuer,
			clientId: client.clientId,
			confirmation,
		});
	}

	// The details are the identity provider's grant. RFC 9396 §6.1 defines no
	// way to compare two, so a request cannot narrow them, and one that tries
	// must not believe it did.
	if (
		options.authorizationDetailsTypes &&
		body.authorization_details !== undefined
	) {
		tokenError(
			"BAD_REQUEST",
			"invalid_authorization_details",
			"authorization_details is not accepted with an ID-JAG; ask the identity provider for an ID-JAG with fewer",
		);
	}

	const claimedIdentifiers = claimedResources(claims.resource);
	const grant =
		claims.authorization_details === undefined
			? undefined
			: await grantClaimedDetails(
					input,
					options,
					claims.authorization_details,
					client,
					claimedIdentifiers,
				);
	const granted = claimedIdentifiers ?? [...new Set(grant?.locations.values())];
	// Each resource the identity provider granted must be one this server
	// governs, or the grant was not meant for it.
	for (const identifier of granted) {
		const resource = await getResource(ctx, opts, identifier);
		if (!resource || resource.disabled) {
			invalidGrant(`the ID-JAG resource ${identifier} is not served here`);
		}
	}
	// A `resource` in the request narrows the grant to some of its resources.
	const requested = parameterValues(body.resource).filter(
		(resource): resource is string => typeof resource === "string",
	);
	if (
		claimedIdentifiers &&
		requested.some((resource) => !claimedIdentifiers.includes(resource))
	) {
		tokenError(
			"BAD_REQUEST",
			"invalid_target",
			"the ID-JAG does not grant the requested resource",
		);
	}
	const resources = requested.length ? requested : granted;
	// Refused, not dropped, when it narrows the token away from a detail.
	for (const [location, resource] of grant?.locations ?? []) {
		if (!resources.includes(resource)) {
			tokenError(
				"BAD_REQUEST",
				"invalid_target",
				`the ID-JAG grants authorization_details for ${location}, which belongs to the resource ${resource}, not to the requested one`,
			);
		}
	}

	// The identity provider's grant, narrowed by the request and by what this
	// server and the client allow.
	const requestedScopes =
		typeof body.scope === "string" && body.scope.trim()
			? new Set(parseScopes(body.scope))
			: undefined;
	const scopes = [
		...new Set(
			parseScopes(typeof claims.scope === "string" ? claims.scope : ""),
		),
	].filter(
		(scope) =>
			!NON_GRANTABLE_SCOPES.has(scope) &&
			(!requestedScopes || requestedScopes.has(scope)) &&
			(!client.scopes || client.scopes.includes(scope)) &&
			(!opts.scopes || opts.scopes.includes(scope)),
	);
	const { effectiveScopes } = await resolveResourcePolicy(ctx, opts, {
		resource: resources.length ? resources : undefined,
		clientId: client.clientId,
		requestedScopes: scopes,
	});

	const user = await resolveUser(ctx, trusted, claims);
	const binding = await provider.resolveConfirmation({
		client,
		scopes: effectiveScopes,
		resources,
		// The proven key or certificate, so the access token is bound to it too.
		confirmation: bound ?? confirmation,
	});
	return createUserTokens(ctx, opts, {
		grantType,
		client,
		user,
		scopes: effectiveScopes,
		resources: resources.length ? resources : undefined,
		idToken: false,
		authorizationDetails: grant?.details,
		detailLocationsMatched: true,
		confirmation: binding,
		// Spent only once every check and `beforeTokenIssuance` accepted it.
		consumeCredential: async () => {
			const firstUse = await consumeSingleUseKey(
				ctx,
				`${ID_JAG_GRANT_PROFILE}:${trusted.issuer}:${claims.jti}`,
				new Date((claims.exp + clockTolerance) * 1000),
			);
			if (!firstUse) invalidGrant("the ID-JAG has already been used");
		},
	});
}

/**
 * Accepts Identity Assertion JWT Authorization Grants (ID-JAGs) at the token
 * endpoint with the RFC 7523 JWT bearer grant
 * (`grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer`). An identity
 * provider in `trustedIssuers` issues an ID-JAG to a client for a user; the
 * client presents it here and gets an access token for that user without a
 * browser redirect. This is the authorization server side of MCP's
 * Enterprise-Managed Authorization.
 *
 * The client must authenticate, unless `publicClients` lets a public client
 * prove its DPoP key instead, and be registered for the grant, and the ID-JAG
 * must name it as `client_id`. Each ID-JAG is accepted once.
 * The user is the owner of the account linking the ID-JAG's `sub` to the
 * issuer's `providerId`. The access token carries the granted scopes the
 * client and resources allow, never `openid` or `offline_access`, and comes
 * without a refresh token or ID token.
 *
 * An ID-JAG whose `cnf` binds it to a DPoP key is accepted only with a DPoP
 * proof of that key, and the access token is bound to the same key. Its grant
 * is `urn:ietf:params:oauth:grant-type:jwt-dpop`; the JWT bearer grant takes
 * it too, which the draft does not allow, for clients that send it that way.
 * A client can use only the grants it is registered for.
 *
 * An ID-JAG whose `cnf` binds it to a client certificate is accepted with the
 * JWT bearer grant over a mutual-TLS connection with that certificate, which
 * `getClientCertificateThumbprint` or the client's authentication strategy
 * supplies. The access token is bound to the same certificate.
 *
 * @see https://datatracker.ietf.org/doc/draft-ietf-oauth-identity-assertion-authz-grant/
 *
 * @example
 * ```ts
 * const auth = entroAuth({
 *   plugins: [
 *     jwt(),
 *     oauthProvider({ ... }),
 *     oauthIdentityAssertionGrant({
 *       trustedIssuers: [
 *         { issuer: "https://idp.example.com", providerId: "acme-sso" },
 *       ],
 *     }),
 *   ],
 * });
 * ```
 */
export function oauthIdentityAssertionGrant(
	options: OAuthIdentityAssertionGrantOptions,
) {
	validateOptions(options);
	// Discovered key set URLs, per issuer, for an hour.
	const discovered = new Map<string, { jwksUri: string; at: number }>();
	const resolveJwksUri = async (trusted: OAuthTrustedIdJagIssuer) => {
		if (trusted.jwksUri) return trusted.jwksUri;
		const cached = discovered.get(trusted.issuer);
		if (cached && Date.now() - cached.at < DISCOVERY_TTL_MS) {
			return cached.jwksUri;
		}
		const jwksUri = await discoverJwksUri(trusted.issuer);
		discovered.set(trusted.issuer, { jwksUri, at: Date.now() });
		return jwksUri;
	};
	const redeem = (input: OAuthExtensionGrantHandlerInput) =>
		redeemIdJag(input, options, resolveJwksUri);
	const detailsTypes =
		options.authorizationDetailsTypes &&
		Object.keys(options.authorizationDetailsTypes);
	const extension: OAuthProviderExtension = {
		name: "oauth-identity-assertion-grant",
		grants: {
			[JWT_BEARER_GRANT_TYPE]: redeem,
			[JWT_DPOP_GRANT_TYPE]: redeem,
		},
		...(detailsTypes ? { authorizationDetailsTypes: detailsTypes } : {}),
		// Draft §7.2. Trusted issuers stay private (§9.7).
		metadata: () => ({
			authorization_grant_profiles_supported: [ID_JAG_GRANT_PROFILE],
			...(detailsTypes
				? { authorization_details_types_supported: detailsTypes }
				: {}),
		}),
	};
	return {
		id: "oauth-identity-assertion-grant",
		init(ctx: AuthContext) {
			extendOAuthProvider(ctx, extension);
		},
	};
}
