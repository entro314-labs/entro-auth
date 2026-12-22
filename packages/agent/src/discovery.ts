import { isSecureUrl } from "./hosts";
import { fetchProvider } from "./provider-fetch";
import type { FetchFn, ProviderConfig } from "./types";
import { AgentAuthSDKError } from "./types";

const WELL_KNOWN_PATH = "/.well-known/agent-configuration";

/**
 * Refuses a provider configuration whose issuer or endpoints are on another
 * origin than `origin` (the origin it was fetched from, or for a directory
 * entry its issuer's). The SDK signs host JWTs for the issuer and sends them
 * to these endpoints, so a document served by one party must not name
 * another party's server.
 */
function assertProviderOrigin(config: ProviderConfig, origin: string): void {
	const originOf = (url: string) => {
		try {
			return new URL(url).origin;
		} catch {
			return null;
		}
	};
	const offending = [
		["issuer", config.issuer],
		...Object.entries(config.endpoints ?? {}),
		...(config.default_location
			? [["default_location", config.default_location]]
			: []),
	].find(([, url]) => typeof url !== "string" || originOf(url) !== origin);
	if (offending) {
		throw new AgentAuthSDKError(
			"untrusted_discovery",
			`The provider configuration's ${offending[0]} (${String(offending[1])}) is not on ${origin}, where it was found. A provider's issuer and endpoints must be on its own origin.`,
		);
	}
	// The key set the provider signs with is its own: on its origin.
	if (
		config.jwks_uri !== undefined &&
		(typeof config.jwks_uri !== "string" ||
			!isSecureUrl(config.jwks_uri) ||
			originOf(config.jwks_uri) !== origin)
	) {
		throw new AgentAuthSDKError(
			"untrusted_discovery",
			`The provider configuration's jwks_uri (${String(config.jwks_uri)}) is not an https URL on ${origin}, where it was found.`,
		);
	}
	for (const capability of config.capabilities ?? []) {
		assertCapabilityLocation(capability.location);
	}
}

/**
 * Refuses a capability `location` the SDK would send an agent JWT and the
 * capability's arguments to, unless it is https (http only on a loopback
 * host) without credentials. Another origin is allowed: the provider's own
 * document or capability list, fetched from its origin, names it, and the
 * JWT sent there is bound to it (`aud` and `htu` are that location, `ath`
 * and `htq` that request), so it is accepted nowhere else.
 */
export function assertCapabilityLocation(location: unknown): void {
	if (location === undefined) return;
	if (typeof location !== "string" || !isSecureUrl(location)) {
		throw new AgentAuthSDKError(
			"untrusted_discovery",
			`A capability location (${String(location)}) is not an https URL without credentials; the SDK sends an agent JWT and arguments only to such a location.`,
		);
	}
}

/**
 * Fetch the discovery document from a service URL — §6.1.
 *
 * Tries, in order:
 *   1. `{url}/.well-known/agent-configuration` — canonical origin path (AAP §7).
 *   2. `{url}/api/auth/agent-configuration` — Entro Auth default mount
 *      (`agentAuth()` server plugin registers the endpoint at
 *      `/agent-configuration` under the configured `basePath`, which
 *      defaults to `/api/auth`).
 *   3. `{url}/api/auth/agent/agent-configuration` — **deprecated.** Retained
 *      for back-compat with pre-0.5.2 deployments that mounted the
 *      endpoint under `/agent/`. Slated for removal in 1.0; servers
 *      should advertise their config under either of the first two paths.
 */
export async function discoverProvider(
	url: string,
	fetchFn: FetchFn = globalThis.fetch,
	opts?: {
		/**
		 * Read only `/.well-known/agent-configuration`, the one path a
		 * directory verifies (used when choosing a directory listing).
		 */
		wellKnownOnly?: boolean;
	},
): Promise<ProviderConfig> {
	const base = url.replace(/\/+$/, "");
	if (!isSecureUrl(base)) {
		throw new AgentAuthSDKError(
			"discovery_failed",
			`${base} is not an https URL (http is allowed on loopback hosts only).`,
		);
	}

	const urls = opts?.wellKnownOnly
		? [`${base}${WELL_KNOWN_PATH}`]
		: [
				`${base}${WELL_KNOWN_PATH}`,
				`${base}/api/auth/agent-configuration`,
				`${base}/api/auth/agent/agent-configuration`,
			];

	let lastError: Error | null = null;

	for (const discoveryUrl of urls) {
		try {
			// Redirects only within the origin, at most three (fetchProvider).
			const res = await fetchProvider(fetchFn, discoveryUrl, {
				method: "GET",
				headers: { accept: "application/json" },
				signal: AbortSignal.timeout(10_000),
			});
			if (res.ok) {
				const config = (await res.json()) as ProviderConfig;
				if (!config.version || !config.issuer || !config.endpoints) {
					continue;
				}
				assertProviderOrigin(config, new URL(discoveryUrl).origin);
				return config;
			}
		} catch (err) {
			// A document that names another origin is refused, not skipped.
			if (
				err instanceof AgentAuthSDKError &&
				err.code === "untrusted_discovery"
			) {
				throw err;
			}
			lastError = err instanceof Error ? err : new Error(String(err));
		}
	}

	throw new AgentAuthSDKError(
		"discovery_failed",
		`Could not discover Agent Auth configuration at ${base}. ${lastError?.message ?? ""}`.trim(),
	);
}
