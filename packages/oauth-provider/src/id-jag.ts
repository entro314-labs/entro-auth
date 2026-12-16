import type { GenericEndpointContext } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { generateRandomString } from "entro-auth/crypto";
import { getJwks } from "entro-auth/oauth2";
import type { JWSAlgorithms, JwtOptions } from "entro-auth/plugins";
import { signJWT } from "entro-auth/plugins";
import type { User } from "entro-auth/types";
import type { JWTPayload } from "jose";
import {
	createLocalJWKSet,
	decodeProtectedHeader,
	errors as joseErrors,
	jwtVerify,
} from "jose";
import { getAcceptedIssuers, getIssuer } from "./issuer";
import type {
	OAuthExtensionGrantHandlerInput,
	OAuthTokenResponse,
	SchemaClient,
	Scope,
} from "./types";
import type { Awaitable } from "./types/helpers";
import {
	findActiveSessionId,
	getJwksSource,
	getJwtPlugin,
	parseScopes,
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

/** RFC 8693 §3 token type identifier for an OpenID Connect ID token. */
export const ID_TOKEN_TYPE = "urn:ietf:params:oauth:token-type:id_token";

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
}

/** An ID-JAG request that passed every built-in check. */
export interface OAuthIdJagIssuanceRequest {
	/** The authenticated client requesting the ID-JAG. */
	client: SchemaClient<Scope[]>;
	/** The user the subject ID token names, and the ID-JAG's `sub`. */
	user: User;
	/** The validated subject ID token's claims. */
	idToken: JWTPayload;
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
	 * Lifetime of an ID-JAG, in seconds. It never outlives the subject ID token.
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

/**
 * Issues an ID-JAG for a token-exchange request with `requested_token_type`
 * `urn:ietf:params:oauth:token-type:id-jag` (draft §4.3). The client trades
 * an ID token this server issued to it for a short-lived grant it presents at
 * another authorization server.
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
	if (body.subject_token_type !== ID_TOKEN_TYPE) {
		deny(`subject_token_type must be ${ID_TOKEN_TYPE}`);
	}
	if (body.actor_token !== undefined || body.actor_token_type !== undefined) {
		deny("actor_token is not supported for an ID-JAG");
	}
	if (body.authorization_details !== undefined) {
		deny("authorization_details is not supported for an ID-JAG");
	}
	const audiences = parameterValues(body.audience);
	if (audiences.length === 0) deny("audience is required");
	if (audiences.length > 1) deny("exactly one audience is allowed");

	// A confidential client must authenticate (draft §4.3.3), before anything
	// about the configured audiences is revealed.
	const { client } = await provider.authenticateClient();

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

	const idToken = await verifySubjectIdToken(ctx, opts, subjectToken, client);
	// A pairwise subject cannot be traced back to the user it was derived from.
	if (client.subjectType === "pairwise" && opts.pairwiseSecret) {
		deny("a pairwise client's ID token cannot be exchanged for an ID-JAG");
	}
	const user = await ctx.context.internalAdapter.findUserById(idToken.sub);
	if (!user) deny("subject_token does not represent a user");
	// An ID token outlives sign-out unless it names its session.
	if (
		typeof idToken.sid === "string" &&
		!(await findActiveSessionId(ctx, idToken.sid))
	) {
		deny("subject_token's session has ended");
	}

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
	const request: OAuthIdJagIssuanceRequest = {
		client,
		user,
		idToken,
		audience: target.issuer,
		clientId,
		resources,
		scopes,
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
		idToken.exp,
	);
	const idJag = await signJWT(ctx, {
		options: getJwtPlugin(ctx.context).options,
		header: { typ: ID_JAG_JWT_TYPE },
		signingAlgorithm: options.signingAlgorithm,
		payload: {
			iss: getIssuer(ctx, opts),
			sub: user.id,
			aud: target.issuer,
			client_id: clientId,
			jti: generateRandomString(32),
			iat,
			exp,
			...(resources.length
				? { resource: resources.length === 1 ? resources[0] : resources }
				: {}),
			...(scopes.length ? { scope: scopes.join(" ") } : {}),
			...(typeof idToken.auth_time === "number"
				? { auth_time: idToken.auth_time }
				: {}),
			...(typeof idToken.acr === "string" ? { acr: idToken.acr } : {}),
			...(Array.isArray(idToken.amr) ? { amr: idToken.amr } : {}),
			// Only a verified address, so the target can link accounts by it.
			...(user.emailVerified
				? { email: user.email, email_verified: true }
				: {}),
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
		refresh_token: undefined,
		id_token: undefined,
	};
}
