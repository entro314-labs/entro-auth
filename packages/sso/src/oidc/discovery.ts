/**
 * OIDC Discovery Pipeline
 *
 * Implements OIDC discovery document fetching, validation, and hydration.
 * This module is used both at provider registration time (to persist validated config)
 * and at runtime (to hydrate legacy providers that are missing metadata).
 *
 * @see https://openid.net/specs/openid-connect-discovery-1_0.html
 */

import { ASYMMETRIC_SIGNING_ALGORITHMS } from "@entro-auth/core/oauth2";
import {
	classifyResolvedHost,
	isRedirectResponse,
	verifyIdToken,
} from "@entro-auth/core/oauth2/internal";
import {
	classifyHost,
	isPublicRoutableHost,
} from "@entro-auth/core/utils/host";
import type { EntroFetchOption } from "@entro-auth/fetch";
import { entroFetch } from "@entro-auth/fetch";
import { createRemoteJWKSet, customFetch } from "jose";
import type { OIDCConfig } from "../types";
import type {
	DiscoverOIDCConfigParams,
	HydratedOIDCConfig,
	OIDCDiscoveryDocument,
} from "./types";
import { DiscoveryError, REQUIRED_DISCOVERY_FIELDS } from "./types";

/**
 * Default deadline for a server-side OIDC request (token exchange, userinfo)
 * made without its own timeout or signal.
 */
const DEFAULT_OIDC_ENDPOINT_TIMEOUT = 10_000;

/** Default timeout for discovery requests (10 seconds) */
const DEFAULT_DISCOVERY_TIMEOUT = 10000;

type OIDCEndpointName =
	| "discoveryEndpoint"
	| "tokenEndpoint"
	| "userInfoEndpoint"
	| "jwksEndpoint";

type OIDCConfigEndpointName = OIDCEndpointName | "authorizationEndpoint";

type OIDCEndpointFetchOptions = Omit<EntroFetchOption, "redirect">;

/**
 * Main entry point: Discover and hydrate OIDC configuration from an issuer.
 *
 * This function:
 * 1. Computes the discovery URL from the issuer
 * 2. Validates the discovery URL
 * 3. Fetches the discovery document
 * 4. Validates the discovery document (issuer match + required fields)
 * 5. Normalizes URLs
 * 6. Selects token endpoint auth method
 * 7. Merges with existing config (existing values take precedence)
 * 8. Refuses endpoints on a private network that the server would request
 *
 * @param params - Discovery parameters
 * @returns Hydrated OIDC configuration ready for persistence
 * @throws DiscoveryError on any failure
 */
export async function discoverOIDCConfig(
	params: DiscoverOIDCConfigParams,
): Promise<HydratedOIDCConfig> {
	const {
		issuer,
		existingConfig,
		timeout = DEFAULT_DISCOVERY_TIMEOUT,
		isPrivateOriginAllowed = () => false,
	} = params;

	const discoveryUrl =
		params.discoveryEndpoint ||
		existingConfig?.discoveryEndpoint ||
		computeDiscoveryUrl(issuer);

	validateDiscoveryUrl(discoveryUrl, params.isTrustedOrigin);

	const discoveryDoc = await fetchDiscoveryDocument(
		discoveryUrl,
		timeout,
		isPrivateOriginAllowed,
	);

	validateDiscoveryDocument(discoveryDoc, issuer);

	const normalizedDoc = normalizeDiscoveryUrls(
		discoveryDoc,
		issuer,
		params.isTrustedOrigin,
	);

	const tokenEndpointAuth = selectTokenEndpointAuthMethod(
		normalizedDoc,
		existingConfig?.tokenEndpointAuthentication,
	);

	const hydratedConfig: HydratedOIDCConfig = {
		issuer: existingConfig?.issuer ?? normalizedDoc.issuer,
		discoveryEndpoint: existingConfig?.discoveryEndpoint ?? discoveryUrl,
		authorizationEndpoint:
			existingConfig?.authorizationEndpoint ??
			normalizedDoc.authorization_endpoint,
		tokenEndpoint:
			existingConfig?.tokenEndpoint ?? normalizedDoc.token_endpoint,
		jwksEndpoint: existingConfig?.jwksEndpoint ?? normalizedDoc.jwks_uri,
		userInfoEndpoint:
			existingConfig?.userInfoEndpoint ?? normalizedDoc.userinfo_endpoint,
		tokenEndpointAuthentication:
			existingConfig?.tokenEndpointAuthentication ?? tokenEndpointAuth,
		scopesSupported:
			existingConfig?.scopesSupported ?? normalizedDoc.scopes_supported,
	};

	await assertServerFetchedOIDCEndpointsAllowed(
		hydratedConfig,
		isPrivateOriginAllowed,
	);

	return hydratedConfig;
}

/**
 * Compute the discovery URL from an issuer URL.
 *
 * Per OIDC Discovery spec, the discovery document is located at:
 * <issuer>/.well-known/openid-configuration
 *
 * Handles trailing slashes correctly.
 */
export function computeDiscoveryUrl(issuer: string): string {
	const baseUrl = issuer.endsWith("/") ? issuer.slice(0, -1) : issuer;
	return `${baseUrl}/.well-known/openid-configuration`;
}

/**
 * Validate a discovery URL before fetching.
 *
 * @param url - The discovery URL to validate
 * @param isTrustedOrigin - Origin verification tester function
 * @throws DiscoveryError if URL is invalid
 */
export function validateDiscoveryUrl(
	url: string,
	isTrustedOrigin: DiscoverOIDCConfigParams["isTrustedOrigin"],
): void {
	const discoveryEndpoint = parseURL("discoveryEndpoint", url).toString();

	if (!isTrustedOrigin(discoveryEndpoint)) {
		throw new DiscoveryError(
			"discovery_untrusted_origin",
			`The main discovery endpoint "${discoveryEndpoint}" is not trusted by your trusted origins configuration.`,
			{ url: discoveryEndpoint },
		);
	}
}

/**
 * Validate that a user-supplied OIDC endpoint URL is safe to fetch.
 *
 * Layered checks (in order):
 *   1. URL parsing + http(s) scheme              → discovery_invalid_url
 *   2. Public-routable host (RFC 6890)           → allowed
 *   3. Allowed by the operator (see the caller)  → allowed (opt-in for internal IdPs)
 *   4. Otherwise                                 → discovery_private_host
 *
 * Step 2 rejects loopback, RFC 1918, link-local, ULA, shared-address,
 * cloud-metadata FQDNs (e.g. `169.254.169.254`, `metadata.google.internal`),
 * multicast, and reserved ranges. See `isPublicRoutableHost` in
 * `@entro-auth/core/utils/host`.
 *
 * Step 3 is the documented escape hatch for customers whose IdP runs on a
 * private network or behind a corporate VPN: they add the IdP origin to the
 * plugin's `allowedPrivateOrigins`. `trustedOrigins` is not that hatch, except
 * for the authorization endpoint, which only the browser opens.
 *
 * @param name - The endpoint field name, used in error messages
 * @param endpoint - The URL to validate
 * @param isPrivateOriginAllowed - Tells whether a non-public host is allowed
 * @throws DiscoveryError(discovery_invalid_url)  — malformed URL or non-http(s) scheme
 * @throws DiscoveryError(discovery_private_host) — host is not publicly routable and not allowed
 */
function validateOIDCEndpointUrl(
	name: OIDCConfigEndpointName,
	endpoint: string,
	isPrivateOriginAllowed: (url: string) => boolean,
): void {
	const parsed = parseURL(name, endpoint);
	if (isPublicRoutableHost(parsed.hostname)) return;
	if (isPrivateOriginAllowed(parsed.toString())) return;
	throw new DiscoveryError(
		"discovery_private_host",
		`The ${name} host "${parsed.hostname}" is not publicly routable. If this is an internal IdP, add its origin to allowedPrivateOrigins in sso().`,
		{ endpoint: name, url: endpoint, hostname: parsed.hostname },
	);
}

/**
 * Check every endpoint given in a registration or update body, so that the
 * registrant hears of a refused address at once.
 *
 * The endpoints the server requests are also resolved, as they are before each
 * request. Omitted (undefined / null / empty) fields are skipped.
 *
 * @param config - OIDC endpoint URLs from the request body
 * @param isTrustedOrigin - Predicate matching the configured `trustedOrigins`
 * @param isPrivateOriginAllowed - Tells whether the server may request a non-public host
 * @throws DiscoveryError on the first invalid endpoint
 */
export async function assertOIDCConfigEndpointsAllowed(
	config: {
		authorizationEndpoint?: string | null;
		tokenEndpoint?: string | null;
		userInfoEndpoint?: string | null;
		jwksEndpoint?: string | null;
		discoveryEndpoint?: string | null;
	},
	isTrustedOrigin: (url: string) => boolean,
	isPrivateOriginAllowed: (url: string) => boolean,
): Promise<void> {
	if (config.authorizationEndpoint) {
		validateOIDCEndpointUrl(
			"authorizationEndpoint",
			config.authorizationEndpoint,
			(url) => isPrivateOriginAllowed(url) || isTrustedOrigin(url),
		);
	}
	await assertServerFetchedOIDCEndpointsAllowed(config, isPrivateOriginAllowed);
	if (config.discoveryEndpoint) {
		await assertOIDCEndpointAllowed(
			"discoveryEndpoint",
			config.discoveryEndpoint,
			isPrivateOriginAllowed,
		);
	}
}

/**
 * Re-validate an endpoint by resolving its hostname and rejecting any resolved
 * address that is not publicly routable.
 *
 * {@link validateOIDCEndpointUrl} only classifies the literal hostname, so
 * a host like `idp.example` whose DNS record points at `127.0.0.1`,
 * `169.254.169.254`, or an RFC 1918 address passes that check unchanged. This
 * function closes that gap by performing the same RFC 6890 classification on the
 * addresses the host actually resolves to, right before the server-side fetch.
 *
 * Best-effort by design:
 *   - Origins the operator allowed (allowedPrivateOrigins) are skipped — this is
 *     the documented escape hatch for internal IdPs.
 *   - IP-literal hosts are already fully covered by the synchronous check.
 *   - On runtimes without `node:dns` (e.g. Cloudflare Workers / edge), DNS
 *     resolution is unavailable; we fall back to the synchronous host check and
 *     the platform's own egress controls.
 *
 * Note: this resolves once and validates the result; it does not pin the address
 * for the subsequent connection, so a change in the resolved address between
 * this lookup and the fetch remains theoretically possible. It nonetheless
 * rejects the common case of a DNS record that statically points at an internal
 * address.
 *
 * @throws DiscoveryError(discovery_private_host) if any resolved address is not public
 */
export async function assertEndpointResolvesPublic(
	name: OIDCEndpointName,
	endpoint: string,
	isPrivateOriginAllowed: (url: string) => boolean,
): Promise<void> {
	const parsed = parseURL(name, endpoint);

	// Operator opt-in for internal IdPs (mirrors validateOIDCEndpointUrl).
	if (isPrivateOriginAllowed(parsed.toString())) return;

	const host = parsed.hostname;
	// IP literals are already classified synchronously; only FQDNs need resolving.
	if (classifyHost(host).literal !== "fqdn") return;

	// Fail open: without a resolver or an answer, the fetch surfaces the network
	// error and the synchronous host check stands.
	const result = await classifyResolvedHost(host);
	if (result.status !== "non-public") return;
	const reason = result.address
		? `resolves to a non-publicly-routable address (${result.address})`
		: "is not publicly routable";
	throw new DiscoveryError(
		"discovery_private_host",
		`The ${name} host "${host}" ${reason}. If this is an internal IdP, add its origin to allowedPrivateOrigins in sso().`,
		{
			endpoint: name,
			url: endpoint,
			hostname: host,
			...(result.address && { resolved: result.address }),
		},
	);
}

/**
 * Validate an OIDC endpoint immediately before a server-side fetch.
 */
export async function assertOIDCEndpointAllowed(
	name: OIDCEndpointName,
	endpoint: string,
	isPrivateOriginAllowed: (url: string) => boolean,
): Promise<void> {
	validateOIDCEndpointUrl(name, endpoint, isPrivateOriginAllowed);
	await assertEndpointResolvesPublic(name, endpoint, isPrivateOriginAllowed);
}

/**
 * Re-validate, at fetch time, every OIDC endpoint that is fetched server-side
 * (token, userinfo, jwks). `authorizationEndpoint` is intentionally excluded
 * because it is a browser redirect target, not a server-side fetch.
 */
export async function assertServerFetchedOIDCEndpointsAllowed(
	config: {
		tokenEndpoint?: string | null;
		userInfoEndpoint?: string | null;
		jwksEndpoint?: string | null;
	},
	isPrivateOriginAllowed: (url: string) => boolean,
): Promise<void> {
	const fields: Array<[OIDCEndpointName, string | null | undefined]> = [
		["tokenEndpoint", config.tokenEndpoint],
		["userInfoEndpoint", config.userInfoEndpoint],
		["jwksEndpoint", config.jwksEndpoint],
	];
	for (const [name, url] of fields) {
		if (!url) continue;
		await assertOIDCEndpointAllowed(name, url, isPrivateOriginAllowed);
	}
}

/**
 * Convert a redirect response into the OIDC configuration error used by all
 * server-side endpoint fetches. Node shows the 3xx status and the `Location`;
 * Cloudflare Workers, Deno and browsers hand back an opaque redirect, with
 * status 0 and no `Location`.
 */
function throwRedirectError(
	name: OIDCEndpointName,
	endpoint: string,
	response: Response,
): never {
	const { status } = response;
	throw new DiscoveryError(
		"oidc_endpoint_redirect",
		`The ${name} (${endpoint}) returned an HTTP ${status ? `${status} ` : ""}redirect. Configure the final OIDC endpoint URL instead of a redirecting URL.`,
		{
			endpoint: name,
			url: endpoint,
			status,
			location: response.headers.get("location"),
		},
	);
}

/**
 * Fetch a configured OIDC endpoint without following redirects.
 *
 * Every server-side OIDC request goes through this helper so private-host
 * checks and redirect handling stay consistent across discovery, token, and
 * userinfo calls.
 */
export async function fetchOIDCEndpoint<T>(
	name: OIDCEndpointName,
	endpoint: string,
	options: OIDCEndpointFetchOptions,
	isPrivateOriginAllowed: (url: string) => boolean,
) {
	await assertOIDCEndpointAllowed(name, endpoint, isPrivateOriginAllowed);

	let redirect: Response | undefined;
	const { onError, timeout, signal, ...fetchOptions } = options;
	// A deadline over the whole exchange, body included, unless the caller
	// brings its own signal. Aborting without a reason keeps the AbortError
	// that callers map to a timeout.
	const controller = signal ? undefined : new AbortController();
	const deadline = controller
		? setTimeout(
				() => controller.abort(),
				timeout ?? DEFAULT_OIDC_ENDPOINT_TIMEOUT,
			)
		: undefined;
	let response: Awaited<ReturnType<typeof entroFetch<T>>>;
	try {
		response = await entroFetch<T>(endpoint, {
			...fetchOptions,
			signal: signal ?? controller?.signal,
			redirect: "manual",
			onError: async (context) => {
				if (isRedirectResponse(context.response)) redirect = context.response;
				await onError?.(context);
			},
		});
	} finally {
		clearTimeout(deadline);
	}

	if (redirect) throwRedirectError(name, endpoint, redirect);

	return response;
}

/**
 * Native-fetch variant for libraries that require a `fetch` implementation,
 * such as jose's remote JWKS loader.
 */
export async function fetchOIDCEndpointResponse(
	name: OIDCEndpointName,
	endpoint: string,
	init: RequestInit,
	isPrivateOriginAllowed: (url: string) => boolean,
): Promise<Response> {
	await assertOIDCEndpointAllowed(name, endpoint, isPrivateOriginAllowed);

	const response = await fetch(endpoint, {
		...init,
		redirect: "manual",
	});

	if (isRedirectResponse(response))
		throwRedirectError(name, endpoint, response);

	return response;
}

/** Enforces the OpenID Connect authorized-party rules for ID Tokens. */
export function assertOIDCAuthorizedParty(
	payload: { aud?: string | readonly string[] | undefined; azp?: unknown },
	clientId: string,
): void {
	const hasMultipleAudiences =
		Array.isArray(payload.aud) && payload.aud.length > 1;
	if (
		(hasMultipleAudiences && payload.azp === undefined) ||
		(payload.azp !== undefined && payload.azp !== clientId)
	) {
		throw new Error("OIDC ID token authorized party does not match the client");
	}
}

/**
 * Validate an OIDC ID token using the same endpoint fetch policy as the rest of
 * the SSO OIDC flow.
 */
export async function validateOIDCIdToken(
	token: string,
	jwksEndpoint: string,
	options: {
		audience: string;
		issuer: string;
	},
	isPrivateOriginAllowed: (url: string) => boolean,
) {
	const jwks = createRemoteJWKSet(new URL(jwksEndpoint), {
		[customFetch]: (url, init) =>
			fetchOIDCEndpointResponse(
				"jwksEndpoint",
				url,
				init,
				isPrivateOriginAllowed,
			),
	});
	const verified = await verifyIdToken(token, {
		jwks,
		audience: options.audience,
		issuer: options.issuer,
		// Only the asymmetric algorithms on the framework's allow-list.
		algorithms: [...ASYMMETRIC_SIGNING_ALGORITHMS],
	});
	assertOIDCAuthorizedParty(verified.payload, options.audience);
	return verified;
}

/**
 * Fetch the OIDC discovery document from the IdP.
 *
 * @param url - The discovery endpoint URL
 * @param timeout - Request timeout in milliseconds
 * @param isPrivateOriginAllowed - Tells whether the server may request a non-public host; none by default
 * @returns The parsed discovery document
 * @throws DiscoveryError on network errors, timeouts, or invalid responses
 */
export async function fetchDiscoveryDocument(
	url: string,
	timeout: number = DEFAULT_DISCOVERY_TIMEOUT,
	isPrivateOriginAllowed: (url: string) => boolean = () => false,
): Promise<OIDCDiscoveryDocument> {
	try {
		const response = await fetchOIDCEndpoint<OIDCDiscoveryDocument>(
			"discoveryEndpoint",
			url,
			{
				method: "GET",
				timeout,
			},
			isPrivateOriginAllowed,
		);

		if (response.error) {
			const { status } = response.error;

			if (status === 404) {
				throw new DiscoveryError(
					"discovery_not_found",
					"Discovery endpoint not found",
					{
						url,
						status,
					},
				);
			}

			if (status === 408) {
				throw new DiscoveryError(
					"discovery_timeout",
					"Discovery request timed out",
					{
						url,
						timeout,
					},
				);
			}

			throw new DiscoveryError(
				"discovery_unexpected_error",
				`Unexpected discovery error: ${response.error.statusText}`,
				{ url, ...response.error },
			);
		}

		if (!response.data) {
			throw new DiscoveryError(
				"discovery_invalid_json",
				"Discovery endpoint returned an empty response",
				{ url },
			);
		}

		const data = response.data as OIDCDiscoveryDocument | string;
		if (typeof data === "string") {
			throw new DiscoveryError(
				"discovery_invalid_json",
				"Discovery endpoint returned invalid JSON",
				{ url, bodyPreview: data.slice(0, 200) },
			);
		}

		return data;
	} catch (error) {
		if (error instanceof DiscoveryError) {
			throw error;
		}

		// entroFetch throws AbortError on timeout (not returned as response.error)
		// Check error.name since message varies by runtime
		if (error instanceof Error && error.name === "AbortError") {
			throw new DiscoveryError(
				"discovery_timeout",
				"Discovery request timed out",
				{
					url,
					timeout,
				},
			);
		}

		throw new DiscoveryError(
			"discovery_unexpected_error",
			`Unexpected error during discovery: ${error instanceof Error ? error.message : String(error)}`,
			{ url },
			{ cause: error },
		);
	}
}

/**
 * Validate a discovery document.
 *
 * Checks:
 * 1. All required fields are present
 * 2. Issuer matches the configured issuer (case-sensitive, exact match)
 *
 * Invariant: If this function returns without throwing, the document is safe
 * to use for hydrating OIDC config (required fields present, issuer matches
 * configured value, basic structural sanity verified).
 *
 * @param doc - The discovery document to validate
 * @param configuredIssuer - The expected issuer value
 * @throws DiscoveryError if validation fails
 */
export function validateDiscoveryDocument(
	doc: OIDCDiscoveryDocument,
	configuredIssuer: string,
): void {
	const missingFields: string[] = [];

	for (const field of REQUIRED_DISCOVERY_FIELDS) {
		if (!doc[field]) {
			missingFields.push(field);
		}
	}

	if (missingFields.length > 0) {
		throw new DiscoveryError(
			"discovery_incomplete",
			`Discovery document is missing required fields: ${missingFields.join(", ")}`,
			{ missingFields },
		);
	}

	if (doc.issuer !== configuredIssuer) {
		throw new DiscoveryError(
			"issuer_mismatch",
			`Discovered issuer "${doc.issuer}" does not match configured issuer "${configuredIssuer}"`,
			{
				discovered: doc.issuer,
				configured: configuredIssuer,
			},
		);
	}
}

/**
 * Normalize URLs in the discovery document.
 *
 * @param document - The discovery document
 * @param issuer - The base issuer URL
 * @param isTrustedOrigin - Origin verification tester function
 * @returns The normalized discovery document
 */
export function normalizeDiscoveryUrls(
	document: OIDCDiscoveryDocument,
	issuer: string,
	isTrustedOrigin: DiscoverOIDCConfigParams["isTrustedOrigin"],
): OIDCDiscoveryDocument {
	const doc = { ...document };

	doc.token_endpoint = normalizeAndValidateUrl(
		"token_endpoint",
		doc.token_endpoint,
		issuer,
		isTrustedOrigin,
	);
	doc.authorization_endpoint = normalizeAndValidateUrl(
		"authorization_endpoint",
		doc.authorization_endpoint,
		issuer,
		isTrustedOrigin,
	);

	doc.jwks_uri = normalizeAndValidateUrl(
		"jwks_uri",
		doc.jwks_uri,
		issuer,
		isTrustedOrigin,
	);

	if (doc.userinfo_endpoint) {
		doc.userinfo_endpoint = normalizeAndValidateUrl(
			"userinfo_endpoint",
			doc.userinfo_endpoint,
			issuer,
			isTrustedOrigin,
		);
	}

	if (doc.revocation_endpoint) {
		doc.revocation_endpoint = normalizeAndValidateUrl(
			"revocation_endpoint",
			doc.revocation_endpoint,
			issuer,
			isTrustedOrigin,
		);
	}

	if (doc.end_session_endpoint) {
		doc.end_session_endpoint = normalizeAndValidateUrl(
			"end_session_endpoint",
			doc.end_session_endpoint,
			issuer,
			isTrustedOrigin,
		);
	}

	if (doc.introspection_endpoint) {
		doc.introspection_endpoint = normalizeAndValidateUrl(
			"introspection_endpoint",
			doc.introspection_endpoint,
			issuer,
			isTrustedOrigin,
		);
	}

	return doc;
}

/**
 * Normalizes and validates a single URL endpoint
 * @param name The url name
 * @param endpoint The url to validate
 * @param issuer The issuer base url
 * @param isTrustedOrigin - Origin verification tester function
 * @returns
 */
function normalizeAndValidateUrl(
	name: string,
	endpoint: string,
	issuer: string,
	isTrustedOrigin: DiscoverOIDCConfigParams["isTrustedOrigin"],
): string {
	const url = normalizeUrl(name, endpoint, issuer);

	if (!isTrustedOrigin(url)) {
		throw new DiscoveryError(
			"discovery_untrusted_origin",
			`The ${name} "${url}" is not trusted by your trusted origins configuration.`,
			{ endpoint: name, url },
		);
	}

	return url;
}

/**
 * Normalize a single URL endpoint.
 *
 * @param name - The endpoint name (e.g token_endpoint)
 * @param endpoint - The endpoint URL to normalize
 * @param issuer - The base issuer URL
 * @returns The normalized endpoint URL
 */
export function normalizeUrl(
	name: string,
	endpoint: string,
	issuer: string,
): string {
	try {
		return parseURL(name, endpoint).toString();
	} catch {
		// In case of error, endpoint maybe a relative url
		// So we try to resolve it relative to the issuer

		const issuerURL = parseURL(name, issuer);
		const basePath = issuerURL.pathname.replace(/\/+$/, "");
		const endpointPath = endpoint.replace(/^\/+/, "");

		return parseURL(
			name,
			basePath + "/" + endpointPath,
			issuerURL.origin,
		).toString();
	}
}

/**
 * Parses the given URL or throws in case of invalid or unsupported protocols
 *
 * @param name the url name
 * @param endpoint the endpoint url
 * @param [base] optional base path
 * @returns
 */
function parseURL(name: string, endpoint: string, base?: string) {
	let endpointURL: URL | undefined;

	try {
		endpointURL = new URL(endpoint, base);
		if (endpointURL.protocol === "http:" || endpointURL.protocol === "https:") {
			return endpointURL;
		}
	} catch (error) {
		throw new DiscoveryError(
			"discovery_invalid_url",
			`The url "${name}" must be valid: ${endpoint}`,
			{
				url: endpoint,
			},
			{ cause: error },
		);
	}

	throw new DiscoveryError(
		"discovery_invalid_url",
		`The url "${name}" must use the http or https supported protocols: ${endpoint}`,
		{ url: endpoint, protocol: endpointURL.protocol },
	);
}

/**
 * Select the token endpoint authentication method.
 *
 * @param doc - The discovery document
 * @param existing - Existing authentication method from config
 * @returns The selected authentication method
 */
export function selectTokenEndpointAuthMethod(
	doc: OIDCDiscoveryDocument,
	existing?: "client_secret_basic" | "client_secret_post" | "private_key_jwt",
): "client_secret_basic" | "client_secret_post" | "private_key_jwt" {
	if (existing === "private_key_jwt") {
		return existing;
	}
	if (existing) {
		return existing;
	}

	const supported = doc.token_endpoint_auth_methods_supported;

	if (!supported || supported.length === 0) {
		return "client_secret_basic";
	}

	if (supported.includes("client_secret_basic")) {
		return "client_secret_basic";
	}

	if (supported.includes("client_secret_post")) {
		return "client_secret_post";
	}

	// If only private_key_jwt is advertised, select it so the config
	// accurately reflects what the IdP requires. The caller must still
	// provide key material (resolvePrivateKey or defaultSSO inline key).
	if (supported.includes("private_key_jwt")) {
		return "private_key_jwt";
	}

	return "client_secret_basic";
}

/**
 * Check if a provider configuration needs runtime discovery.
 *
 * Returns true if we need discovery at runtime to complete the token exchange
 * and validation. Specifically checks for:
 * - `tokenEndpoint` - required for exchanging authorization code for tokens
 * - `jwksEndpoint` - required for validating ID token signatures
 * - `authorizationEndpoint` - required for redirecting users to the IdP for login
 *
 * @param config - Partial OIDC config from the provider
 * @returns true if runtime discovery should be performed
 */
export function needsRuntimeDiscovery(
	config: Partial<HydratedOIDCConfig> | undefined,
): boolean {
	if (!config) {
		return true;
	}

	return (
		!config.tokenEndpoint ||
		!config.jwksEndpoint ||
		!config.authorizationEndpoint
	);
}

/**
 * Runs runtime OIDC discovery when the stored config is missing required
 * endpoints, and merges the hydrated fields back into the config.
 * Throws if discovery fails, or if the server would have to request an
 * endpoint on a private network that is not allowed.
 */
export async function ensureRuntimeDiscovery(
	config: OIDCConfig,
	issuer: string,
	isTrustedOrigin: (url: string) => boolean,
	isPrivateOriginAllowed: (url: string) => boolean = () => false,
): Promise<OIDCConfig> {
	if (!needsRuntimeDiscovery(config)) {
		await assertServerFetchedOIDCEndpointsAllowed(
			config,
			isPrivateOriginAllowed,
		);
		return config;
	}
	const hydrated = await discoverOIDCConfig({
		issuer,
		existingConfig: config,
		isTrustedOrigin,
		isPrivateOriginAllowed,
	});
	return {
		...config,
		authorizationEndpoint: hydrated.authorizationEndpoint,
		tokenEndpoint: hydrated.tokenEndpoint,
		tokenEndpointAuthentication: hydrated.tokenEndpointAuthentication,
		userInfoEndpoint: hydrated.userInfoEndpoint,
		jwksEndpoint: hydrated.jwksEndpoint,
	};
}
