import type { AgentMode, FetchFn, ProviderConfig } from "./types";
import { AgentAuthSDKError } from "./types";

const WELL_KNOWN_PATH = "/.well-known/agent-configuration";

/**
 * Refuses a provider configuration whose issuer or endpoints are on another
 * origin than `origin` (the origin it was fetched from, or for a directory
 * entry its issuer's). The SDK signs host JWTs for the issuer and sends them
 * to these endpoints, so a document served by one party must not name
 * another party's server.
 *
 * @internal
 */
export function assertProviderOrigin(
	config: ProviderConfig,
	origin: string,
): void {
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
): Promise<ProviderConfig> {
	const base = url.replace(/\/+$/, "");

	const urls = [
		`${base}${WELL_KNOWN_PATH}`,
		`${base}/api/auth/agent-configuration`,
		`${base}/api/auth/agent/agent-configuration`,
	];

	let lastError: Error | null = null;

	for (const discoveryUrl of urls) {
		try {
			const res = await fetchFn(discoveryUrl, {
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

/**
 * Search the directory and return full ProviderConfig objects.
 * Internal: used by createAgentAuthClient but not part of the public API.
 */
export async function searchDirectoryFull(
	directoryUrl: string,
	intent: string,
	opts?: {
		limit?: number;
		fetchFn?: FetchFn;
	},
): Promise<ProviderConfig[]> {
	const fetchFn = opts?.fetchFn ?? globalThis.fetch;
	const limit = opts?.limit ?? 10;

	const url = new URL("/api/search", directoryUrl);
	url.searchParams.set("intent", intent);
	url.searchParams.set("limit", String(limit));

	const res = await fetchFn(url.toString(), {
		method: "GET",
		headers: { accept: "application/json" },
		signal: AbortSignal.timeout(10_000),
	});

	if (!res.ok) {
		throw new AgentAuthSDKError(
			"directory_search_failed",
			`Directory search failed: ${res.status} ${res.statusText}`,
			res.status,
		);
	}

	const body = (await res.json()) as {
		providers?: Array<{
			version?: string;
			provider_name?: string;
			description?: string;
			issuer?: string;
			algorithms?: string[];
			modes?: string[];
			approval_methods?: string[];
			endpoints?: Record<string, string>;
			jwks_uri?: string;
			url?: string;
		}>;
	};

	return (body.providers ?? [])
		.filter((p) => p.version && p.issuer && p.endpoints)
		.map((p) => ({
			version: p.version!,
			provider_name: p.provider_name ?? "unknown",
			description: p.description ?? "",
			issuer: p.issuer!,
			algorithms: p.algorithms ?? [],
			modes: (p.modes ?? []) as AgentMode[],
			approval_methods: p.approval_methods ?? [],
			endpoints: p.endpoints!,
			jwks_uri: p.jwks_uri,
		}))
		.filter((config) => {
			// An entry whose endpoints are not on its issuer's origin is left out.
			try {
				assertProviderOrigin(config, new URL(config.issuer).origin);
				return true;
			} catch {
				return false;
			}
		});
}

function extractHostname(input: string): string | null {
	try {
		const normalized = input.startsWith("http") ? input : `https://${input}`;
		return new URL(normalized).hostname.replace(/^www\./, "");
	} catch {
		return null;
	}
}

/**
 * Look up a provider from the directory by URL or domain.
 * Internal: used by createAgentAuthClient but not part of the public API.
 */
export async function lookupByUrl(
	directoryUrl: string,
	serviceUrl: string,
	opts?: { fetchFn?: FetchFn },
): Promise<ProviderConfig | null> {
	const hostname = extractHostname(serviceUrl);
	if (!hostname) return null;

	let configs: ProviderConfig[];
	try {
		configs = await searchDirectoryFull(directoryUrl, hostname, {
			limit: 5,
			fetchFn: opts?.fetchFn,
		});
	} catch {
		return null;
	}

	for (const config of configs) {
		const issuerHost = extractHostname(config.issuer);
		if (!issuerHost) continue;
		if (
			issuerHost === hostname ||
			issuerHost.endsWith(`.${hostname}`) ||
			hostname.endsWith(`.${issuerHost}`)
		) {
			return config;
		}
	}

	return null;
}
