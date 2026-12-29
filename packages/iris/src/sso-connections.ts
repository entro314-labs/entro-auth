import { fieldError } from "./contract";
import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need } from "./sign-in";

type SsoConnectionType = "oidc" | "saml";

/** The fields of the block's form, as a `FieldError` names them. */
export type SsoConnectionField =
	| "domain"
	| "issuer"
	| "clientId"
	| "clientSecret"
	| "metadata"
	| "signInUrl"
	| "idpEntityId"
	| "certificate";

/** A DNS record that proves a domain. */
export interface SsoDnsRecord {
	type: string;
	name: string;
	value: string;
}

/** What the Iris UI `SsoConnections` block draws. */
export interface SsoConnectionsData {
	connections: {
		id: string;
		domain: string;
		type: SsoConnectionType;
		provider?: string;
		domainVerified?: boolean;
		detail?: string;
	}[];
	types: SsoConnectionType[];
}

/** What the block's form sends. */
export type SsoConnectionInput =
	| {
			key: string;
			type: "oidc";
			domain: string;
			issuer: string;
			clientId: string;
			clientSecret: string;
	  }
	| {
			key: string;
			type: "saml";
			domain: string;
			source: "metadata";
			metadata: string;
	  }
	| {
			key: string;
			type: "saml";
			domain: string;
			source: "manual";
			signInUrl: string;
			idpEntityId: string;
			certificate: string;
	  };

/** The handler props of the block. */
export interface SsoConnectionsHandlers {
	appValues: (
		key: string,
		type: SsoConnectionType,
	) => {
		redirectUrl?: string;
		acsUrl?: string;
		entityId?: string;
		metadataUrl?: string;
	};
	onAdd: (
		input: SsoConnectionInput,
	) => Promise<void | { id: string; dnsRecords?: SsoDnsRecord[] }>;
	/** With `domainVerification`. */
	onRequestDomainVerification?: (id: string) => Promise<SsoDnsRecord[]>;
	/** With `domainVerification`. */
	onVerifyDomain?: (id: string) => Promise<void>;
	/**
	 * Resolves when the connection passed the server's test, and rejects with
	 * the first check that failed: an `Error` in words, with the server's
	 * `code` on it. Present when the client has `sso.testProvider`.
	 */
	onTest?: (id: string) => Promise<void>;
	onRemove: (id: string) => Promise<void>;
}

/** Why a test failed, by the code `/sso/test-provider` answers with. */
const TEST_FAILURES: Record<string, string> = {
	discovery_timeout: "The provider did not answer in time",
	discovery_not_found: "The provider has no discovery document at its issuer",
	discovery_invalid_json: "The provider's discovery document cannot be read",
	discovery_incomplete: "The provider's discovery document is incomplete",
	issuer_mismatch: "The provider's discovery document names another issuer",
	discovery_untrusted_origin: "The provider's address is not allowed here",
	discovery_private_host: "The provider's address is not allowed here",
	oidc_client_secret_missing: "The connection has no client secret",
	oidc_client_secret_unreadable:
		"The connection's client secret can no longer be read. Enter it again",
	oidc_private_key_unavailable:
		"The key this connection signs with is not available on the server",
	saml_origin_not_allowed: "The provider's address is not allowed here",
	saml_invalid_configuration: "The connection's SAML settings cannot be read",
	certificate_expired: "The provider's signing certificate has expired",
	certificate_not_yet_valid:
		"The provider's signing certificate is not valid yet",
	certificate_invalid: "The provider's signing certificate cannot be read",
	certificate_missing: "The connection has no signing certificate",
};

/** A provider as `sso.providers` answers it, as far as the block reads it. */
interface ListedProvider {
	providerId: string;
	type: string;
	issuer: string;
	domain: string;
	organizationId: string | null;
	domainVerified: boolean;
	oidcConfig?: { clientIdLastFour?: string | undefined } | undefined;
	samlConfig?: { entryPoint?: string | undefined } | undefined;
}

/** The part of an Entro Auth client the block needs: `ssoClient`. */
export interface SsoConnectionsClient {
	sso?: {
		providers(): Promise<ClientResponse<{ providers: ListedProvider[] }>>;
		register(input: {
			providerId: string;
			issuer: string;
			domain: string;
			organizationId?: string;
			oidcConfig?: { clientId: string; clientSecret: string };
			samlConfig?: {
				entryPoint: string;
				cert?: string;
				idpMetadata:
					| { metadata: string; entityID?: string }
					| { metadata?: undefined; entityID: string };
			};
		}): Promise<
			ClientResponse<{
				providerId: string;
				domainVerificationToken?: string | undefined;
			}>
		>;
		/** Typed when the client plugin is `ssoClient({ domainVerification: { enabled: true } })`. */
		requestDomainVerification?(input: {
			providerId: string;
		}): Promise<ClientResponse<{ domainVerificationToken: string }>>;
		verifyDomain?(input: {
			providerId: string;
		}): Promise<ClientResponse<unknown>>;
		/** Absent from a client made for a server before `/sso/test-provider`. */
		testProvider?(input: { providerId: string }): Promise<
			ClientResponse<{
				ok: boolean;
				checks: {
					ok: boolean;
					code?: string | undefined;
					optional?: true | undefined;
				}[];
			}>
		>;
		deleteProvider(input: {
			providerId: string;
		}): Promise<ClientResponse<unknown>>;
	};
}

export interface SsoConnectionsOptions {
	/**
	 * The organization whose connections the block manages, for one of its
	 * owners or admins. Without it, the connections the person signed in
	 * registered for themselves.
	 */
	organizationId?: string;
	/**
	 * Your auth server's address with its base path, as `baseURL` on the
	 * server: `https://app.example.com/api/auth`. The addresses a provider
	 * needs are made from it before the connection exists.
	 */
	baseURL: string;
	/**
	 * Whether the server's `sso({ domainVerification: { enabled: true } })` is
	 * set. Then each connection shows whether its domain is proven, and the
	 * DNS record to prove it. The client cannot tell, so name it here.
	 */
	domainVerification?: boolean;
	/** The server's `domainVerification.tokenPrefix`, if it sets one. */
	tokenPrefix?: string;
	/** The server's `redirectURI`, if it sets one: a full URL or a path. */
	redirectURI?: string;
	/** The protocols a new connection can use. Both by default. */
	types?: SsoConnectionType[];
	/** Called after a change, to load the data again. */
	onChange?: () => void;
}

/**
 * A new connection's provider id, from the key the block makes when its form
 * opens. Short, so the DNS label `_{tokenPrefix}-{providerId}` stays within
 * 63 characters.
 */
function providerIdOf(key: string) {
	if (!/^[a-z0-9]{1,24}$/.test(key)) {
		throw new Error(`Not a connection key: ${key}`);
	}
	return `sso-${key}`;
}

/** The address an IdP's metadata says to send people to sign in. */
function signInUrlOf(metadata: string) {
	const services = [
		...metadata.matchAll(/<(?:\w+:)?SingleSignOnService\b[^>]*>/g),
	].map(([tag]) => ({
		binding: /\bBinding="([^"]*)"/.exec(tag)?.[1] ?? "",
		location: /\bLocation="([^"]*)"/.exec(tag)?.[1],
	}));
	const redirect = services.find((service) =>
		service.binding.endsWith("HTTP-Redirect"),
	);
	return (redirect ?? services[0])?.location;
}

/** Which field a code of the server's is about, for each way of adding. */
function fieldOfCode(
	code: string | undefined,
	input: SsoConnectionInput,
): SsoConnectionField | undefined {
	if (!code) return undefined;
	if (code === "INVALID_DOMAIN") return "domain";
	if (input.type === "oidc") {
		if (code.startsWith("discovery_")) return "issuer";
		if (
			code === "issuer_mismatch" ||
			code === "oidc_endpoint_redirect" ||
			code === "unsupported_token_auth_method"
		)
			return "issuer";
		if (code === "OIDC_CLIENT_SECRET_REQUIRED") return "clientSecret";
		return undefined;
	}
	if (input.source === "metadata") {
		return code.startsWith("SAML_") ? "metadata" : undefined;
	}
	if (code === "SAML_CERT_SOURCE_MISSING" || code === "CERT_SOURCE_MISSING")
		return "certificate";
	if (code === "SAML_IDP_ENTITY_ID_REQUIRED") return "idpEntityId";
	if (
		code === "SAML_IDP_ENDPOINT_REQUIRED" ||
		code === "SAML_INVALID_POST_BINDING_LOCATION"
	)
		return "signInUrl";
	return undefined;
}

/**
 * Loads what the Iris UI `SsoConnections` block draws: the connections of the
 * organization (or of the person, without one). Call it again after a change
 * (see `onChange`). Never a secret: the server answers none.
 */
export async function loadSsoConnections(
	client: SsoConnectionsClient,
	options: SsoConnectionsOptions,
): Promise<SsoConnectionsData> {
	const sso = need(client.sso, "ssoClient");
	const listed = unwrap(await sso.providers())?.providers ?? [];
	return {
		types: options.types ?? ["oidc", "saml"],
		connections: listed
			.filter(
				(provider) =>
					(provider.organizationId ?? undefined) === options.organizationId,
			)
			.map((provider) => {
				const type: SsoConnectionType =
					provider.type === "saml" ? "saml" : "oidc";
				// A SAML provider's issuer is the app's own entity ID; its sign-in
				// address names the provider.
				const shown =
					type === "saml" ? provider.samlConfig?.entryPoint : provider.issuer;
				const lastFour = provider.oidcConfig?.clientIdLastFour;
				return {
					id: provider.providerId,
					domain: provider.domain,
					type,
					...(shown ? { provider: shown } : {}),
					...(options.domainVerification
						? { domainVerified: provider.domainVerified }
						: {}),
					...(type === "oidc" && lastFour
						? { detail: `Client ID ending ${lastFour.replace(/^\*+/, "")}` }
						: {}),
				};
			}),
	};
}

/**
 * The handler props that connect an Iris UI `SsoConnections` block to an
 * Entro Auth client with `ssoClient`. Pass them only to people who may manage
 * the organization's connections; the server refuses the others either way.
 *
 * A refusal about one field of the form (an issuer the server does not
 * trust, SAML metadata it cannot read) is thrown as a `FieldError` for that
 * field; any other in the server's words. The client secret goes to the
 * server and nowhere else: nothing these handlers answer or load holds it.
 *
 * @example
 * ```tsx
 * const options = { organizationId, baseURL: "https://app.example.com/api/auth", onChange: reload };
 * const data = await loadSsoConnections(authClient, options);
 *
 * <SsoConnections {...data} {...ssoConnectionsHandlers(authClient, options)} />
 * ```
 */
export function ssoConnectionsHandlers(
	client: SsoConnectionsClient,
	options: SsoConnectionsOptions,
): SsoConnectionsHandlers {
	const sso = need(client.sso, "ssoClient");
	const base = options.baseURL.replace(/\/+$/, "");
	const prefix = options.tokenPrefix || "entro-auth-token";
	const organization = options.organizationId
		? { organizationId: options.organizationId }
		: {};

	function redirectUrl(providerId: string) {
		const configured = options.redirectURI?.trim();
		if (!configured) return `${base}/sso/callback/${providerId}`;
		if (URL.canParse(configured)) return configured;
		return `${base}${configured.startsWith("/") ? "" : "/"}${configured}`;
	}
	const metadataUrl = (providerId: string) =>
		`${base}/sso/saml2/sp/metadata?providerId=${encodeURIComponent(providerId)}`;

	/** One TXT record on each of the connection's domains. */
	function recordsFor(providerId: string, domain: string, token: string) {
		const label = `_${prefix}-${providerId}`;
		return domain
			.split(",")
			.map((each) => each.trim())
			.filter(Boolean)
			.map((each) => ({ type: "TXT", name: `${label}.${each}`, value: token }));
	}

	async function domainOf(providerId: string) {
		const listed = unwrap(await sso.providers())?.providers ?? [];
		const found = listed.find((provider) => provider.providerId === providerId);
		if (!found) throw new Error("Provider not found");
		return found.domain;
	}

	async function change(call: Promise<ClientResponse<unknown>>) {
		unwrap(await call);
		options.onChange?.();
	}

	const handlers: SsoConnectionsHandlers = {
		appValues: (key, type) => {
			const providerId = providerIdOf(key);
			return type === "oidc"
				? { redirectUrl: redirectUrl(providerId) }
				: {
						acsUrl: `${base}/sso/saml2/sp/acs/${providerId}`,
						entityId: metadataUrl(providerId),
						metadataUrl: metadataUrl(providerId),
					};
		},
		onAdd: async (input) => {
			const providerId = providerIdOf(input.key);
			let body: Parameters<
				NonNullable<SsoConnectionsClient["sso"]>["register"]
			>[0];
			if (input.type === "oidc") {
				body = {
					providerId,
					issuer: input.issuer,
					domain: input.domain,
					...organization,
					oidcConfig: {
						clientId: input.clientId,
						clientSecret: input.clientSecret,
					},
				};
			} else if (input.source === "metadata") {
				const entryPoint = signInUrlOf(input.metadata);
				if (!entryPoint) {
					throw fieldError(
						"metadata",
						"The metadata names no sign-in URL (SingleSignOnService).",
					);
				}
				body = {
					providerId,
					issuer: metadataUrl(providerId),
					domain: input.domain,
					...organization,
					samlConfig: {
						entryPoint,
						idpMetadata: { metadata: input.metadata },
					},
				};
			} else {
				body = {
					providerId,
					issuer: metadataUrl(providerId),
					domain: input.domain,
					...organization,
					samlConfig: {
						entryPoint: input.signInUrl,
						...(input.certificate.trim()
							? { cert: input.certificate.trim() }
							: {}),
						idpMetadata: { entityID: input.idpEntityId },
					},
				};
			}
			const response = await sso.register(body);
			const field = fieldOfCode(response.error?.code, input);
			if (response.error && field) {
				throw fieldError(
					field,
					response.error.message ||
						response.error.statusText ||
						"Request failed",
				);
			}
			const created = unwrap(response);
			options.onChange?.();
			// Only what the block needs: the answer also holds the secret.
			const token = created?.domainVerificationToken;
			return {
				id: providerId,
				...(options.domainVerification && token
					? { dnsRecords: recordsFor(providerId, input.domain, token) }
					: {}),
			};
		},
		onRemove: (id) => change(sso.deleteProvider({ providerId: id })),
	};
	const { testProvider } = sso;
	if (testProvider) {
		handlers.onTest = async (id) => {
			const result = unwrap(await testProvider({ providerId: id }));
			const failed = result?.checks.find(
				(check) => !check.ok && !check.optional,
			);
			if (result?.ok && !failed) return;
			const code = failed?.code;
			throw Object.assign(
				new Error(
					(code && TEST_FAILURES[code]) ||
						"The connection did not pass its test",
				),
				{ code },
			);
		};
	}
	if (options.domainVerification) {
		const { requestDomainVerification, verifyDomain } = sso;
		if (!requestDomainVerification || !verifyDomain) {
			throw new Error(
				"Add ssoClient({ domainVerification: { enabled: true } }) to the auth client's plugins.",
			);
		}
		handlers.onRequestDomainVerification = async (id) => {
			const answer = unwrap(
				await requestDomainVerification({ providerId: id }),
			);
			if (!answer) throw new Error("No domain verification token");
			return recordsFor(id, await domainOf(id), answer.domainVerificationToken);
		};
		handlers.onVerifyDomain = (id) => change(verifyDomain({ providerId: id }));
	}
	return handlers;
}
