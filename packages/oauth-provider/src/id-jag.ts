import type { GenericEndpointContext } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { isAPIError } from "entro-auth/api";
import { generateRandomString } from "entro-auth/crypto";
import { getConfirmationJkt, getJwks } from "entro-auth/oauth2";
import type { JWSAlgorithms, JwtOptions } from "entro-auth/plugins";
import { signJWT } from "entro-auth/plugins";
import type { Session, User } from "entro-auth/types";
import type { JWTPayload } from "jose";
import {
	createLocalJWKSet,
	decodeProtectedHeader,
	errors as joseErrors,
	jwtVerify,
} from "jose";
import {
	exceedsAuthorizationDetailsLength,
	parseAuthorizationDetails,
} from "./authorization-details";
import type { OAuthClientCertificateThumbprint } from "./client-certificate";
import { resolveClientCertificate } from "./client-certificate";
import type { OAuthIdJagAuthorizationDetailsTypes } from "./id-jag-details";
import {
	assertDetailsTypes,
	grantIdJagDetails,
	INVALID_DETAILS,
	locationsOf,
} from "./id-jag-details";
import { getAcceptedIssuers, getIssuer } from "./issuer";
import { findCoveringResource } from "./resource-locations";
import {
	invalidateRefreshFamily,
	isWithinRefreshTokenReuseInterval,
	sameConfirmation,
} from "./token";
import { findRefreshToken } from "./token-lookup";
import type {
	Confirmation,
	OAuthAuthorizationDetail,
	OAuthExtensionGrantHandlerInput,
	OAuthTokenResponse,
	SchemaClient,
	Scope,
} from "./types";
import type { Awaitable } from "./types/helpers";
import {
	findActiveSessionId,
	getClient,
	getJwksSource,
	getJwtPlugin,
	normalizeTimestampValue,
	parseScopes,
	resolveRefreshTokenSession,
	resolveSubjectIdentifier,
	tokenError,
} from "./utils";

/**
 * Token type of an Identity Assertion JWT Authorization Grant (ID-JAG), the
 * `requested_token_type` a client sends to get one through token exchange.
 *
 * @see https://datatracker.ietf.org/doc/draft-ietf-oauth-identity-assertion-authz-grant/
 */
export const ID_JAG_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:id-jag";

/** The `typ` header of an ID-JAG. */
export const ID_JAG_JWT_TYPE = "oauth-id-jag+jwt";

/**
 * Identifier an authorization server lists in
 * `authorization_grant_profiles_supported` when it accepts ID-JAGs.
 */
export const ID_JAG_GRANT_PROFILE =
	"urn:ietf:params:oauth:grant-profile:id-jag";

/** RFC 7523 §2.1 JWT bearer authorization grant type. */
export const JWT_BEARER_GRANT_TYPE =
	"urn:ietf:params:oauth:grant-type:jwt-bearer";

/**
 * Grant type for a JWT authorization grant bound to a DPoP key, such as an
 * ID-JAG whose `cnf` names one.
 *
 * @see https://datatracker.ietf.org/doc/draft-parecki-oauth-jwt-dpop-grant/
 */
export const JWT_DPOP_GRANT_TYPE = "urn:ietf:params:oauth:grant-type:jwt-dpop";

/** RFC 8693 §3 token type identifier for an OpenID Connect ID token. */
export const ID_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:id_token";

/** RFC 8693 §3 token type identifier for an OAuth refresh token. */
const REFRESH_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:refresh_token";

/** The kinds of subject token an ID-JAG request may present. */
export type OAuthIdJagSubjectTokenType = "id_token" | "refresh_token";

const SUBJECT_TOKEN_TYPES: Record<OAuthIdJagSubjectTokenType, string> = {
	id_token: ID_TOKEN_TYPE,
	refresh_token: REFRESH_TOKEN_TYPE,
};

/** The subject token of an ID-JAG request, after every built-in check. */
export type OAuthIdJagSubject =
	| {
			type: "id_token";
			/** The validated ID token's claims. */
			claims: JWTPayload;
	  }
	| {
			type: "refresh_token";
			/** The grant the refresh token belongs to, when it has one. */
			grantId: string | undefined;
			/** The scopes the user granted the client at this server. */
			scopes: string[];
			/**
			 * The session the grant was issued in, while it is active. An
			 * `offline_access` grant outlives its session and has none then.
			 */
			sessionId: string | undefined;
	  };

const DEFAULT_ID_JAG_EXPIRES_IN = 300;

/** An authorization server this server issues ID-JAGs for. */
export interface OAuthIdJagAudience {
	/**
	 * The authorization server's issuer identifier (RFC 8414). A client names it
	 * as `audience`, and the ID-JAG carries it as `aud`.
	 */
	issuer: string;
	/**
	 * Resource identifiers that authorization server governs. When set, a
	 * request for any other resource fails with `invalid_target`. Without it,
	 * the requested resources are passed on unchecked, and the authorization
	 * server decides.
	 */
	resources?: string[];
	/**
	 * The client ID each client has at that authorization server, keyed by its
	 * client ID here. The ID-JAG names that ID as `client_id`. When set, a
	 * client that is not listed is refused with `access_denied`. Without it,
	 * the ID-JAG names the requesting client's own ID, which fits clients
	 * identified by a URL such as a client ID metadata document.
	 */
	clientIds?: Record<string, string>;
	/**
	 * The client ID this authorization server has at this server, when it signs
	 * its users in through this server with OpenID Connect. The ID-JAG's `sub`
	 * is then the one an ID token issued to that client carries (draft §5.2),
	 * which differs from the user's ID when the client has pairwise subjects.
	 * Without it, `sub` is the user's ID.
	 *
	 * The requesting client can read that `sub` in the ID-JAG (draft §9.9).
	 * While the ID names no enabled client, requests for this audience fail
	 * with `server_error`.
	 */
	relyingPartyClientId?: string;
	/**
	 * Binds an ID-JAG for this authorization server to the certificate the
	 * client presented over mutual TLS, as `cnf` with `x5t#S256` (draft
	 * §9.11.2). The certificate is the one the client's `clientAuthentication`
	 * strategy proved, or the one `idJag.getClientCertificateThumbprint` finds.
	 * A request with a DPoP proof is bound to the proof's key instead, and a
	 * request without a certificate gets an unbound ID-JAG.
	 *
	 * Turn it on only for an authorization server that accepts such ID-JAGs.
	 * One that does not must refuse them, and a client cannot ask for an
	 * unbound ID-JAG on a connection that has its certificate.
	 *
	 * It binds, but does not require a binding: where mutual TLS is optional, a
	 * client can connect without its certificate and get an unbound ID-JAG. To
	 * require one, refuse a request without `confirmation` in `allowIssuance`.
	 *
	 * @default false
	 */
	bindClientCertificate?: boolean;
	/**
	 * The RFC 9396 authorization details types a client may request for this
	 * authorization server, keyed by `type`. They mean what that server
	 * defines. A request with any other type, or with a detail its type's
	 * `validate` refuses, fails with `invalid_authorization_details`; details
	 * are never dropped or passed on unchecked.
	 *
	 * Each of a detail's `locations` must be one of `resources` or a URL under
	 * one. It belongs to the most specific of them, and when the request names
	 * a `resource`, it must name that one. List nested resources too, so a
	 * location under one is not taken for a part of its parent.
	 *
	 * A client's registered `authorization_details_types` does not limit these:
	 * it lists types this server's own grants issue. To limit a client, use
	 * `validate` or `allowIssuance`.
	 *
	 * @default undefined, `authorization_details` is refused
	 */
	authorizationDetailsTypes?: OAuthIdJagAuthorizationDetailsTypes<{
		client: SchemaClient<Scope[]>;
		user: User;
	}>;
}

/** An ID-JAG request that passed every built-in check. */
export interface OAuthIdJagIssuanceRequest {
	/** The authenticated client requesting the ID-JAG. */
	client: SchemaClient<Scope[]>;
	/** The user the subject token represents. */
	user: User;
	/**
	 * The ID-JAG's `sub`: the user's ID, or the subject the audience's
	 * `relyingPartyClientId` sees for the user.
	 */
	sub: string;
	/** The subject token the client presented, after every built-in check. */
	subject: OAuthIdJagSubject;
	/**
	 * The validated subject ID token's claims. Absent when the subject is a
	 * refresh token.
	 *
	 * @deprecated Read `subject` instead: `subject.type === "id_token"` gives
	 * the same claims as `subject.claims`.
	 */
	idToken?: JWTPayload;
	/** The target authorization server's issuer identifier, the `aud`. */
	audience: string;
	/** The client ID the ID-JAG names at the target authorization server. */
	clientId: string;
	/** Resource identifiers the ID-JAG grants access to. */
	resources: string[];
	/**
	 * Scopes the ID-JAG carries. They mean what the target authorization server
	 * defines, so this server does not check them against its own scopes.
	 */
	scopes: string[];
	/**
	 * The RFC 9396 authorization details the ID-JAG carries, as the audience's
	 * `authorizationDetailsTypes` granted them. Absent without any.
	 */
	authorizationDetails?: OAuthAuthorizationDetail[];
	/**
	 * What the ID-JAG will be bound to as `cnf`: the DPoP key the client proved
	 * on this request (`jkt`), or for an audience with `bindClientCertificate`,
	 * its certificate (`x5t#S256`). Absent for an ID-JAG that is not bound.
	 */
	confirmation?: Confirmation;
}

/** Settings for issuing ID-JAGs through token exchange. */
export interface OAuthIdJagIssuanceOptions {
	/**
	 * The authorization servers this server issues ID-JAGs for. A request for
	 * any other `audience` fails with `invalid_target`.
	 */
	audiences: OAuthIdJagAudience[];
	/**
	 * Final policy check, run after every built-in check passes, such as which
	 * users may use which client with which authorization server and scopes.
	 * Return `false` to refuse with `access_denied`, or throw an `APIError`
	 * for a different OAuth error. Without it, every client registered for the
	 * token-exchange grant gets ID-JAGs for the configured audiences for any
	 * user whose ID token it holds.
	 */
	allowIssuance?: (request: OAuthIdJagIssuanceRequest) => Awaitable<boolean>;
	/**
	 * The subject tokens a client may exchange for an ID-JAG. `"refresh_token"`
	 * lets a client get a new ID-JAG after its ID token has expired, without
	 * sending the user through sign-in again (draft §4.3): an `offline_access`
	 * refresh token then mints ID-JAGs while the user is away, for as long as
	 * the grant lives.
	 *
	 * @default ["id_token"]
	 */
	subjectTokenTypes?: readonly OAuthIdJagSubjectTokenType[];
	/**
	 * Lifetime of an ID-JAG, in seconds. It never outlives the subject token.
	 *
	 * @default 300
	 */
	expiresIn?: number;
	/**
	 * Algorithm of the JWT plugin key that signs ID-JAGs. The key comes from
	 * `jwks.keyPairConfig` or `jwks.keyPairConfigs`, which must list it.
	 *
	 * Without it, ID-JAGs are signed like ID tokens: with `keyPairConfig.alg`,
	 * or by default ML-DSA-65 where the runtime has ML-DSA and EdDSA where it
	 * does not. The draft makes only RS256 mandatory to implement, so most
	 * authorization servers outside this library expect it: set `"RS256"` and
	 * add `{ alg: "RS256" }` to `jwks.keyPairConfigs`.
	 *
	 * @default the JWT plugin's signing algorithm for ID tokens
	 */
	signingAlgorithm?: JWSAlgorithms;
	/**
	 * Finds the certificate a client presented over mutual TLS, for audiences
	 * with `bindClientCertificate`. It is not called for a client whose
	 * `clientAuthentication` strategy proved a certificate itself.
	 *
	 * @default undefined, no certificate and no header is trusted
	 */
	getClientCertificateThumbprint?: OAuthClientCertificateThumbprint;
}

/**
 * Validates `idJag` settings when the plugin is created, so a typo fails at
 * startup rather than on the first request.
 */
export function validateIdJagIssuanceOptions(
	options: OAuthIdJagIssuanceOptions,
) {
	const prefix = "oauthTokenExchange: idJag";
	if (!options.audiences.length) {
		throw new EntroAuthError(`${prefix}.audiences cannot be empty`);
	}
	const seen = new Set<string>();
	for (const audience of options.audiences) {
		if (!URL.canParse(audience.issuer)) {
			throw new EntroAuthError(
				`${prefix}.audiences issuer must be a URL: ${audience.issuer}`,
			);
		}
		if (seen.has(audience.issuer)) {
			throw new EntroAuthError(
				`${prefix}.audiences lists ${audience.issuer} more than once`,
			);
		}
		seen.add(audience.issuer);
		assertDetailsTypes(
			audience.authorizationDetailsTypes,
			`${prefix}.audiences ${audience.issuer}`,
		);
	}
	if (options.subjectTokenTypes) {
		if (!options.subjectTokenTypes.length) {
			throw new EntroAuthError(`${prefix}.subjectTokenTypes cannot be empty`);
		}
		const unknown = options.subjectTokenTypes.find(
			(type) => !Object.hasOwn(SUBJECT_TOKEN_TYPES, type),
		);
		if (unknown !== undefined) {
			throw new EntroAuthError(
				`${prefix}.subjectTokenTypes has an unknown type: ${String(unknown)}`,
			);
		}
	}
	if (
		options.getClientCertificateThumbprint &&
		!options.audiences.some((audience) => audience.bindClientCertificate)
	) {
		throw new EntroAuthError(
			`${prefix}.getClientCertificateThumbprint is used only for audiences with bindClientCertificate`,
		);
	}
	const expiresIn = options.expiresIn ?? DEFAULT_ID_JAG_EXPIRES_IN;
	if (!Number.isInteger(expiresIn) || expiresIn <= 0) {
		throw new EntroAuthError(`${prefix}.expiresIn must be a positive integer`);
	}
}

/**
 * The algorithm ID-JAGs are signed with: `idJag.signingAlgorithm`, else the
 * JWT plugin's `keyPairConfig.alg`. Undefined means the plugin's runtime
 * default (ML-DSA-65 or EdDSA), which is never RS256.
 */
export function getIdJagSigningAlgorithm(
	options: OAuthIdJagIssuanceOptions,
	jwt: JwtOptions | undefined,
): JWSAlgorithms | undefined {
	return options.signingAlgorithm ?? jwt?.jwks?.keyPairConfig?.alg;
}

/**
 * Whether the JWT plugin provisions a key for `idJag.signingAlgorithm` on
 * first use. A key for any other algorithm exists only when the app created
 * it with `createJwk()`, so signing fails on the first request otherwise.
 */
export function isIdJagAlgorithmProvisioned(
	options: OAuthIdJagIssuanceOptions,
	jwt: JwtOptions | undefined,
): boolean {
	const alg = options.signingAlgorithm;
	if (!alg) return true;
	return (
		jwt?.jwks?.keyPairConfig?.alg === alg ||
		(jwt?.jwks?.keyPairConfigs?.some((config) => config.alg === alg) ?? false)
	);
}

function deny(description: string): never {
	tokenError("BAD_REQUEST", "invalid_request", description);
}

/** Every value of a parameter the token route may collect into an array. */
function parameterValues(value: unknown): unknown[] {
	return [value].flat().filter((entry) => entry != null);
}

/**
 * Verifies an ID token this server issued to `client` (draft §4.3.3). OpenID
 * Connect gives ID tokens no `typ`, so a token whose `typ` names another
 * kind, such as an access token or an ID-JAG, is refused. A malformed, forged,
 * expired, or foreign token is `invalid_request`; a key-set failure is a
 * server fault and propagates.
 */
async function verifySubjectIdToken(
	ctx: GenericEndpointContext,
	opts: OAuthExtensionGrantHandlerInput["opts"],
	token: string,
	client: SchemaClient<Scope[]>,
): Promise<JWTPayload & { sub: string; exp: number }> {
	let typ: unknown;
	try {
		typ = decodeProtectedHeader(token).typ;
	} catch {
		deny("subject_token is invalid");
	}
	if (
		typ !== undefined &&
		(typeof typ !== "string" || typ.toLowerCase() !== "jwt")
	) {
		deny("subject_token is not an ID token");
	}
	let payload: JWTPayload;
	try {
		const jwks = await getJwks(token, getJwksSource(ctx));
		({ payload } = await jwtVerify(token, createLocalJWKSet(jwks), {
			issuer: getAcceptedIssuers(ctx.context, opts),
			audience: client.clientId,
			requiredClaims: ["sub", "exp", "iat"],
		}));
	} catch (error) {
		if (
			error instanceof joseErrors.JOSEError &&
			error.code !== joseErrors.JWKSTimeout.code &&
			error.code !== joseErrors.JWKSInvalid.code
		) {
			deny("subject_token is invalid");
		}
		throw error;
	}
	// OIDC Core §3.1.3.7: with several audiences, `azp` names the client.
	if (
		(Array.isArray(payload.aud) && payload.aud.length > 1) ||
		payload.azp !== undefined
	) {
		if (payload.azp !== client.clientId) deny("subject_token is invalid");
	}
	if (typeof payload.sub !== "string" || typeof payload.exp !== "number") {
		deny("subject_token is invalid");
	}
	return { ...payload, sub: payload.sub, exp: payload.exp };
}

/** A subject token resolved to its user, with what the ID-JAG copies from it. */
interface ResolvedSubject {
	user: User;
	subject: OAuthIdJagSubject;
	/** The DPoP key proven for a subject token that is bound to one. */
	provenJkt?: string;
	/** The subject token's own end, in seconds: the ID-JAG never outlives it. */
	notAfter: number;
	authTime: number | undefined;
	acr: string | undefined;
	amr: string[] | undefined;
}

/** A session by its ID while it has not expired. */
async function findLiveSession(
	ctx: GenericEndpointContext,
	sessionId: string,
): Promise<Session | undefined> {
	const session = await ctx.context.adapter.findOne<Session>({
		model: "session",
		where: [{ field: "id", value: sessionId }],
	});
	return session && session.expiresAt >= new Date() ? session : undefined;
}

/**
 * An ID token this server issued to `client` as the subject (draft §4.3.3).
 *
 * A pairwise client's `sub` cannot be reversed, so its ID token is traced to
 * the user through the session it names (`sid`): the session's user must
 * yield the same pairwise `sub` for this client.
 */
async function resolveIdTokenSubject(
	ctx: GenericEndpointContext,
	opts: OAuthExtensionGrantHandlerInput["opts"],
	token: string,
	client: SchemaClient<Scope[]>,
): Promise<ResolvedSubject> {
	const idToken = await verifySubjectIdToken(ctx, opts, token, client);
	let userId = idToken.sub;
	if (client.subjectType === "pairwise" && opts.pairwiseSecret) {
		if (typeof idToken.sid !== "string") {
			deny(
				"a pairwise client's ID token can be exchanged only when it names its session (sid); exchange a refresh token instead",
			);
		}
		const session = await findLiveSession(ctx, idToken.sid);
		if (!session) deny("subject_token's session has ended");
		const expected = await resolveSubjectIdentifier(
			session.userId,
			client,
			opts,
		);
		if (expected !== idToken.sub) deny("subject_token is invalid");
		userId = session.userId;
	} else if (
		// An ID token outlives sign-out unless it names its session.
		typeof idToken.sid === "string" &&
		!(await findActiveSessionId(ctx, idToken.sid))
	) {
		deny("subject_token's session has ended");
	}
	const user = await ctx.context.internalAdapter.findUserById(userId);
	if (!user) deny("subject_token does not represent a user");
	return {
		user,
		subject: { type: "id_token", claims: idToken },
		notAfter: idToken.exp,
		authTime:
			typeof idToken.auth_time === "number" ? idToken.auth_time : undefined,
		acr: typeof idToken.acr === "string" ? idToken.acr : undefined,
		amr: Array.isArray(idToken.amr)
			? idToken.amr.filter(
					(value): value is string => typeof value === "string",
				)
			: undefined,
	};
}

/**
 * A refresh token this server issued to `client` as the subject (draft §4.3).
 * It passes the checks the refresh grant applies, except the scope
 * comparison (draft §4.3.3), and it is neither rotated nor consumed.
 *
 * A revoked token outside its replay window is reuse, as on refresh: the
 * grant's tokens are revoked, after a proof of the token's DPoP key when it is
 * bound to one, so a token that leaked without its key cannot end the grant.
 */
async function resolveRefreshTokenSubject(
	input: OAuthExtensionGrantHandlerInput,
	token: string,
	client: SchemaClient<Scope[]>,
	clientConfirmation: Parameters<typeof sameConfirmation>[1],
): Promise<ResolvedSubject> {
	const { ctx, opts, provider } = input;
	const record = await findRefreshToken(ctx, opts, token);
	if (!record || record.clientId !== client.clientId) {
		deny("subject_token is invalid");
	}
	if (record.expiresAt < new Date()) deny("subject_token is invalid");
	const session = await resolveRefreshTokenSession(ctx, record);
	if (session.ended) deny("subject_token's session has ended");
	const jkt = getConfirmationJkt(record.confirmation);
	if (record.revoked) {
		if (!isWithinRefreshTokenReuseInterval(record)) {
			if (jkt) await provider.verifyDpopProof({ expectedJkt: jkt });
			await invalidateRefreshFamily(
				ctx,
				opts,
				client.clientId,
				record,
				"reuse_detected",
			);
		}
		deny("subject_token is invalid");
	}
	// A sender-constrained refresh token is proven here as on refresh.
	if (jkt) {
		await provider.verifyDpopProof({ expectedJkt: jkt });
	} else if (
		record.confirmation &&
		!sameConfirmation(record.confirmation, clientConfirmation)
	) {
		deny("subject_token is invalid");
	}
	const user = await ctx.context.internalAdapter.findUserById(record.userId);
	if (!user) deny("subject_token does not represent a user");
	const authTime = normalizeTimestampValue(record.authTime);
	return {
		user,
		subject: {
			type: "refresh_token",
			grantId: record.grantId,
			scopes: [...record.scopes],
			sessionId: session.sessionId,
		},
		provenJkt: jkt,
		notAfter: Math.floor(new Date(record.expiresAt).getTime() / 1000),
		authTime: authTime ? Math.floor(authTime.getTime() / 1000) : undefined,
		acr: record.acr,
		amr: record.amr,
	};
}

/**
 * The key of the request's DPoP proof, which the ID-JAG is bound to (draft
 * §9.11.1.1), or `undefined` without a proof. An invalid proof is refused, and
 * logged because the client may not expect its proof to be read here.
 */
async function resolveProvenKey(
	{ ctx, provider }: OAuthExtensionGrantHandlerInput,
	client: SchemaClient<Scope[]>,
): Promise<string | undefined> {
	try {
		return (await provider.verifyDpopProof())?.jkt;
	} catch (error) {
		if (isAPIError(error)) {
			ctx.context.logger.warn(
				`oauthTokenExchange: refused an ID-JAG for client ${client.clientId}: its DPoP proof was not accepted (${error.body?.error_description ?? error.message})`,
			);
		}
		throw error;
	}
}

/**
 * The subject the target authorization server knows the user by: the `sub` of
 * an ID token issued to it as a relying party (draft §5.2), or the user's ID
 * when the audience names no relying party.
 */
async function resolveAudienceSubject(
	{ ctx, opts, provider }: OAuthExtensionGrantHandlerInput,
	target: OAuthIdJagAudience,
	userId: string,
): Promise<string> {
	if (target.relyingPartyClientId === undefined) return userId;
	const client = await getClient(ctx, opts, target.relyingPartyClientId);
	if (!client || client.disabled) {
		ctx.context.logger.error(
			`oauthTokenExchange: idJag.audiences names ${client ? "a disabled" : "an unknown"} client as relyingPartyClientId for ${target.issuer}: ${target.relyingPartyClientId}`,
		);
		tokenError(
			"INTERNAL_SERVER_ERROR",
			"server_error",
			"the audience is misconfigured",
		);
	}
	return provider.resolveSubject({ userId, client });
}

/**
 * Grants the `authorization_details` of a request (draft §4.3.3, RFC 9396 §5):
 * every detail passes its type's check and names only locations under the
 * audience's resources and the requested ones, or the request is refused.
 */
async function grantRequestedDetails(
	ctx: GenericEndpointContext,
	requested: unknown,
	target: OAuthIdJagAudience,
	request: { client: SchemaClient<Scope[]>; user: User; resources: string[] },
): Promise<OAuthAuthorizationDetail[]> {
	const refuse = (description: string): never =>
		tokenError("BAD_REQUEST", "invalid_authorization_details", description);
	const invalid = () => refuse(INVALID_DETAILS);
	// Measured as sent, before anything parses it.
	if (
		typeof requested !== "string" ||
		exceedsAuthorizationDetailsLength(requested)
	) {
		return invalid();
	}
	const { client, user, resources } = request;
	const details = await grantIdJagDetails(
		parseAuthorizationDetails(requested, invalid),
		{
			// Not limited to the client's `authorization_details_types`: that
			// registration lists types this server's own grants issue, and these
			// are the audience's. `validate` and `allowIssuance` get the client.
			types: target.authorizationDetailsTypes,
			input: { client, user },
			ctx,
			invalid,
		},
	);
	// What `validate` added counts too: this library's accepting side measures
	// the claim the same way, and would refuse the ID-JAG.
	if (exceedsAuthorizationDetailsLength(JSON.stringify(details))) {
		return invalid();
	}
	for (const location of locationsOf(details)) {
		const resource = findCoveringResource(location, target.resources ?? []);
		if (!resource || (resources.length && !resources.includes(resource))) {
			refuse(
				`authorization_details location ${location} is not under a resource of the audience${resources.length ? " that the request names" : ""}`,
			);
		}
	}
	return details;
}

/**
 * Issues an ID-JAG for a token-exchange request with `requested_token_type`
 * `urn:ietf:params:oauth:token-type:id-jag` (draft §4.3). The client trades
 * an ID token this server issued to it for a short-lived grant it presents at
 * another authorization server.
 *
 * A request with a DPoP proof gets an ID-JAG bound to the proof's key by
 * `cnf.jkt` (draft §9.11.1.1), which the target accepts only with a proof of
 * the same key. For an audience with `bindClientCertificate`, a request without
 * a proof is bound to the client's certificate instead (§9.11.2.1).
 */
export async function issueIdJag(
	input: OAuthExtensionGrantHandlerInput,
	options: OAuthIdJagIssuanceOptions,
): Promise<OAuthTokenResponse> {
	const { ctx, opts, provider } = input;
	const body = (ctx.body ?? {}) as Record<string, unknown>;
	const subjectToken = body.subject_token;
	if (typeof subjectToken !== "string" || !subjectToken) {
		deny("subject_token is required");
	}
	const accepted = (options.subjectTokenTypes ?? ["id_token"]).map(
		(type) => SUBJECT_TOKEN_TYPES[type],
	);
	if (
		typeof body.subject_token_type !== "string" ||
		!accepted.includes(body.subject_token_type)
	) {
		deny(`subject_token_type must be ${accepted.join(" or ")}`);
	}
	const subjectTokenType = body.subject_token_type;
	if (body.actor_token !== undefined || body.actor_token_type !== undefined) {
		deny("actor_token is not supported for an ID-JAG");
	}
	if (
		body.authorization_details !== undefined &&
		!options.audiences.some((audience) => audience.authorizationDetailsTypes)
	) {
		deny("authorization_details is not supported for an ID-JAG");
	}
	const audiences = parameterValues(body.audience);
	if (audiences.length === 0) deny("audience is required");
	if (audiences.length > 1) deny("exactly one audience is allowed");

	// A confidential client must authenticate (draft §4.3.3), before anything
	// about the configured audiences is revealed.
	const { client, confirmation } = await provider.authenticateClient();

	const target = options.audiences.find(
		(audience) => audience.issuer === audiences[0],
	);
	if (!target) {
		tokenError(
			"BAD_REQUEST",
			"invalid_target",
			"audience is not a known authorization server",
		);
	}
	// An ID-JAG is an assertion for another authorization server. One made
	// out to this server could be handed back to it as if a trusted issuer had
	// made it, so its own identifier is refused even where `audiences` lists it.
	if (getAcceptedIssuers(ctx.context, opts).includes(target.issuer)) {
		ctx.context.logger.error(
			`oauthTokenExchange: idJag.audiences lists this server's own issuer (${target.issuer}); an authorization server cannot be the audience of its own ID-JAG`,
		);
		tokenError(
			"BAD_REQUEST",
			"invalid_target",
			"audience is this authorization server",
		);
	}
	const resources = [
		...new Set(
			parameterValues(body.resource).filter(
				(resource): resource is string => typeof resource === "string",
			),
		),
	];
	const ungoverned = target.resources
		? resources.find((resource) => !target.resources?.includes(resource))
		: undefined;
	if (ungoverned !== undefined) {
		tokenError(
			"BAD_REQUEST",
			"invalid_target",
			`resource ${ungoverned} is not governed by the audience`,
		);
	}

	const resolved =
		subjectTokenType === REFRESH_TOKEN_TYPE
			? await resolveRefreshTokenSubject(
					input,
					subjectToken,
					client,
					confirmation,
				)
			: await resolveIdTokenSubject(ctx, opts, subjectToken, client);
	const { user, subject } = resolved;
	// A proof is accepted once, so one already checked against a bound refresh
	// token is not verified again.
	const jkt = resolved.provenJkt ?? (await resolveProvenKey(input, client));
	// One binding only (draft §9.11). The proof is the one the client chose to
	// send, so it comes before the certificate of its connection.
	const binding: Confirmation | undefined = jkt
		? { jkt }
		: target.bindClientCertificate
			? await resolveClientCertificate(
					ctx,
					"oauthTokenExchange: idJag.getClientCertificateThumbprint",
					confirmation,
					options.getClientCertificateThumbprint,
				)
			: undefined;

	const clientId = target.clientIds
		? target.clientIds[client.clientId]
		: client.clientId;
	if (!clientId) {
		tokenError(
			"BAD_REQUEST",
			"access_denied",
			"client is not registered with the audience",
		);
	}
	const scopes = [
		...new Set(parseScopes(typeof body.scope === "string" ? body.scope : "")),
	];
	const authorizationDetails =
		body.authorization_details === undefined
			? undefined
			: await grantRequestedDetails(ctx, body.authorization_details, target, {
					client,
					user,
					resources,
				});
	const sub = await resolveAudienceSubject(input, target, user.id);
	const request: OAuthIdJagIssuanceRequest = {
		client,
		user,
		sub,
		subject,
		...(subject.type === "id_token" ? { idToken: subject.claims } : {}),
		audience: target.issuer,
		clientId,
		resources,
		scopes,
		...(authorizationDetails ? { authorizationDetails } : {}),
		...(binding ? { confirmation: binding } : {}),
	};
	if (
		options.allowIssuance &&
		!(await options.allowIssuance(structuredClone(request)))
	) {
		tokenError(
			"BAD_REQUEST",
			"access_denied",
			"ID-JAG issuance denied by policy",
		);
	}

	const iat = Math.floor(Date.now() / 1000);
	const exp = Math.min(
		iat + (options.expiresIn ?? DEFAULT_ID_JAG_EXPIRES_IN),
		resolved.notAfter,
	);
	const idJag = await signJWT(ctx, {
		options: getJwtPlugin(ctx.context).options,
		header: { typ: ID_JAG_JWT_TYPE },
		signingAlgorithm: options.signingAlgorithm,
		payload: {
			iss: getIssuer(ctx, opts),
			sub,
			aud: target.issuer,
			client_id: clientId,
			jti: generateRandomString(32),
			iat,
			exp,
			...(resources.length
				? { resource: resources.length === 1 ? resources[0] : resources }
				: {}),
			...(scopes.length ? { scope: scopes.join(" ") } : {}),
			...(authorizationDetails
				? { authorization_details: authorizationDetails }
				: {}),
			...(resolved.authTime !== undefined
				? { auth_time: resolved.authTime }
				: {}),
			...(resolved.acr !== undefined ? { acr: resolved.acr } : {}),
			...(resolved.amr !== undefined ? { amr: resolved.amr } : {}),
			// Only a verified address, so the target can link accounts by it.
			...(user.emailVerified
				? { email: user.email, email_verified: true }
				: {}),
			...(binding ? { cnf: binding } : {}),
		},
	});
	return {
		access_token: idJag,
		issued_token_type: ID_JAG_TOKEN_TYPE,
		// RFC 8693 §2.2.1: an ID-JAG is not an access token.
		token_type: "N_A",
		expires_in: exp - iat,
		expires_at: exp,
		scope: scopes.join(" "),
		...(authorizationDetails
			? { authorization_details: authorizationDetails }
			: {}),
		refresh_token: undefined,
		id_token: undefined,
	};
}
