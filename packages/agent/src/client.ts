import {
	generateKeypair,
	signAgentJWT,
	signHostJWT,
	signHostKeyProof,
} from "./crypto";
import type { BoundRequest } from "./crypto";
import type { DirectoryListing } from "./directory";
import {
	configFromListing,
	DEFAULT_DIRECTORY_URL,
	getDirectoryListing as readDirectoryListing,
	searchDirectory,
} from "./directory";
import {
	assertCapabilityLocation,
	discoverProvider as discoverProviderConfig,
} from "./discovery";
import { detectHostName, detectTool } from "./host-name";
import { publicHostOf } from "./hosts";
import { fetchProvider } from "./provider-fetch";
import { matchQueryScored } from "./search";
import { createMemoryStorage } from "./storage";
import type {
	AgentAuthClientOptions,
	AgentConnection,
	AgentMode,
	AgentStatus,
	ApprovalInfo,
	BatchExecuteRequest,
	BatchExecuteResponse,
	BatchExecuteResponseItem,
	CapabilitiesResponse,
	Capability,
	CapabilityGrant,
	CapabilityRequestItem,
	CapabilitySearchResult,
	EnrollHostResponse,
	ExecuteCapabilityResponse,
	HostIdentity,
	Keypair,
	ProviderConfig,
	ProviderInfo,
	RegisterResponse,
	RequestCapabilityResponse,
	StatusResponse,
} from "./types";
import { AgentAuthSDKError } from "./types";

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
			return;
		}
		const timer = setTimeout(resolve, ms);
		signal?.addEventListener(
			"abort",
			() => {
				clearTimeout(timer);
				reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
			},
			{ once: true },
		);
	});
}

/**
 * Agent Auth SDK client — §7, created by {@link createAgentAuthClient}.
 *
 * Manages host identities, agent connections, JWT signing,
 * discovery, registration, approval flows, and capability execution.
 */
export interface AgentAuthClient {
	/**
	 * Initialize the client — discovers any URLs passed via the `urls`
	 * option. Call this once after construction when using URL-only mode.
	 * Returns the discovered provider configs (failures are logged, not thrown).
	 */
	init(): Promise<ProviderConfig[]>;
	/**
	 * Whether the client is in URL-only mode (no directory).
	 */
	readonly isUrlMode: boolean;
	/**
	 * Cancel all in-flight polling loops (approval, async execution)
	 * and prevent new ones from starting. Call this when tearing down
	 * the client (e.g. MCP server shutdown, process exit).
	 */
	destroy(): void;
	/**
	 * List providers — §7.1.1.
	 * Returns all providers the client has discovered or been pre-configured with.
	 */
	listProviders(): Promise<ProviderInfo[]>;
	/**
	 * Search the directory for providers by intent — §7.1.2.
	 *
	 * Returns candidates to choose from, never a connection: each is a
	 * pointer with its exact `host`, the provider's self-declared `name` and
	 * `description`, its `state`, when its keys or connection details last
	 * changed, and `warnings` for changes in the last 7 days. Nothing is
	 * cached or contacted. To use one, pass its `url` to
	 * {@link AgentAuthClient.discoverProvider} or `connectAgent`, or its
	 * `host` to {@link AgentAuthClient.discoverFromDirectory}.
	 *
	 * Throws `no_directory` when the directory is turned off, and
	 * `directory_unavailable` when it does not answer as a directory.
	 */
	searchProviders(intent: string): Promise<DirectoryListing[]>;
	/**
	 * The directory's listing for exactly `host` (`www.example.com` and
	 * `example.com` are different listings), in any state, or `null` when it
	 * has none. Throws like {@link AgentAuthClient.searchProviders}.
	 */
	getDirectoryListing(host: string): Promise<DirectoryListing | null>;
	/**
	 * Uses the directory's listing for exactly `host`: refuses it unless it
	 * is `verified`, then fetches the origin's own
	 * `/.well-known/agent-configuration`, checks it as direct discovery does,
	 * refuses it when its issuer differs from the listing's, and caches that
	 * document. Returns it with the listing and its warnings.
	 */
	discoverFromDirectory(
		host: string,
	): Promise<{ config: ProviderConfig; listing: DirectoryListing }>;
	/**
	 * Discover a provider from a service URL — §7.1.3.
	 * Fetches the origin's own discovery document, checks it and caches it.
	 *
	 * With `allowDirectDiscovery: false`, only a URL whose exact host the
	 * directory lists (verified) is discovered, and still from the origin
	 * itself ({@link AgentAuthClient.discoverFromDirectory}).
	 */
	discoverProvider(url: string): Promise<ProviderConfig>;
	/**
	 * List capabilities — §7.2.
	 */
	listCapabilities(opts: {
		provider: string;
		query?: string;
		agentId?: string;
		cursor?: string;
		limit?: number;
		/**
		 * `false`: neither store a provider discovered for this call nor
		 * cache the capabilities on a stored one. @default true
		 */
		cache?: boolean;
	}): Promise<CapabilitiesResponse>;
	/**
	 * Describe a single capability — returns the full definition
	 * including input schema. Use when the agent needs to look up
	 * a schema mid-session.
	 */
	describeCapability(opts: {
		provider: string;
		name: string;
		agentId?: string;
		/** `false`: do not store a provider discovered for this call. @default true */
		cache?: boolean;
	}): Promise<Capability>;
	/**
	 * Capability search over the providers already discovered or configured
	 * (the directory is searched with `searchProviders`). Returns a flat,
	 * ranked list of capabilities, each tagged with its provider identity.
	 * With `cache: false`, capability lists it fetches are not cached.
	 *
	 * Results are ranked by:
	 *  1. Query-term coverage (what fraction of the query matched)
	 *  2. Relevance score (name hits weighted higher than description)
	 *  3. Provider familiarity as tiebreaker (connected > cached > directory)
	 */
	search(
		query: string,
		opts?: { limit?: number; cache?: boolean },
	): Promise<CapabilitySearchResult[]>;
	/**
	 * Connect an agent to a service — §7.3.
	 *
	 * Generates a new agent keypair, registers the agent on the server
	 * via host JWT, handles approval if needed, and stores the connection.
	 */
	connectAgent(opts: {
		provider: string;
		capabilities?: CapabilityRequestItem[];
		mode?: AgentMode;
		reason?: string;
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
		name?: string;
		/**
		 * Force the approval flow even if the agent would otherwise
		 * be auto-approved. Use this to switch the linked account:
		 * the existing host→user binding is reset during approval.
		 */
		forceApproval?: boolean;
		/**
		 * Per-call abort signal. When aborted, the approval polling
		 * loop exits immediately. Combined with the client-level
		 * abort controller.
		 */
		signal?: AbortSignal;
	}): Promise<{
		agentId: string;
		hostId: string;
		status: AgentStatus;
		capabilityGrants: CapabilityGrant[];
	}>;
	/**
	 * Sign an agent JWT — §7.4.
	 * Returns a short-lived token for authenticating capability execution.
	 */
	signJwt(opts: {
		agentId: string;
		capabilities?: string[];
		/**
		 * Override the JWT `aud` claim (§4.3).
		 *
		 * For execution requests, set this to the resolved location URL.
		 * For non-execution requests (status, listing), omit to use issuer.
		 */
		audience?: string;
		/**
		 * The request the token is sent with: its absolute URL (query
		 * included), method and exact body. The token names them (`htu`,
		 * `htm`, `ath`, `htq`) and is refused with any other request.
		 */
		request: BoundRequest;
	}): Promise<{ token: string; expiresAt: number; expires_in: number }>;
	/**
	 * Request additional capabilities — §7.5.
	 */
	requestCapability(opts: {
		agentId: string;
		capabilities: CapabilityRequestItem[];
		reason?: string;
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
		signal?: AbortSignal;
	}): Promise<{
		granted: string[];
		pending: string[];
		denied: string[];
	}>;
	/**
	 * Disconnect (revoke) an agent — §7.6.
	 *
	 * Revokes the agent on the server, then removes the local connection. If
	 * the server refuses or cannot be reached, it throws and keeps the
	 * connection, so the agent is never forgotten while still active; an
	 * answer of 404 (the server has no such agent) also removes it. Pass
	 * `{ localOnly: true }` to remove only the local connection, without
	 * telling the server: the agent stays active there.
	 */
	disconnectAgent(
		agentId: string,
		opts?: { localOnly?: boolean },
	): Promise<void>;
	/**
	 * Reactivate an expired agent — §7.7.
	 */
	reactivateAgent(
		agentId: string,
		opts?: { signal?: AbortSignal },
	): Promise<{
		agentId: string;
		status: AgentStatus;
		capabilityGrants: CapabilityGrant[];
	}>;
	/**
	 * Check agent status — §7.8.
	 */
	agentStatus(agentId: string): Promise<StatusResponse>;
	/**
	 * Execute a capability through the server's execute endpoint — §7.9.
	 *
	 * Signs a scoped agent JWT and sends `capability` + `arguments`
	 * to `POST /capabilities/execute`. The server validates the JWT,
	 * checks grants, executes the capability, and returns the result.
	 *
	 * For async responses, polls the `status_url` until completion.
	 */
	executeCapability(opts: {
		agentId: string;
		capability: string;
		arguments?: Record<string, unknown>;
	}): Promise<ExecuteCapabilityResponse>;
	/**
	 * Execute multiple capabilities in a single request.
	 *
	 * Signs one JWT scoped to all unique capabilities, groups requests
	 * by execute location, and sends a batch to each. Falls back to
	 * parallel individual calls if the server returns 404/405.
	 */
	batchExecuteCapabilities(opts: {
		agentId: string;
		requests: BatchExecuteRequest[];
	}): Promise<BatchExecuteResponse>;
	/**
	 * Rotate an agent's keypair — §6.8.
	 * Generates a new keypair, sends the new public key signed with the
	 * current key, then updates the local connection.
	 */
	rotateAgentKey(agentId: string): Promise<{
		agentId: string;
		status: AgentStatus;
	}>;
	/**
	 * Rotate the host's keypair for a given provider — §6.9.
	 * Generates a new keypair, sends it signed with the current key,
	 * then updates the local host identity.
	 */
	rotateHostKey(issuer: string): Promise<{
		hostId: string;
		status: string;
	}>;
	/**
	 * Enroll a host using a one-time enrollment token.
	 * Used when the host was pre-registered without a public key
	 * (e.g. via server dashboard) and needs to submit its key.
	 */
	enrollHost(opts: {
		provider: string;
		enrollmentToken: string;
		name?: string;
	}): Promise<EnrollHostResponse>;
	/**
	 * Sign a host key proof for this client's host key, bound to a signed-in
	 * user of the provider, for an app that registers the host on its
	 * dashboard: the app sends it to `/host/create` as `proof`. It is valid
	 * for 60 seconds and once. The host key is created when there is none.
	 */
	createHostKeyProof(opts: { provider: string; userId: string }): Promise<{
		/** The proof, to send to `endpoint` as `proof`. */
		proof: string;
		/** The server it is valid for (its `aud`). */
		issuer: string;
		/** The one endpoint it is valid on (its `htu`). */
		endpoint: string;
		/** The user it is bound to (its `nonce`). */
		userId: string;
	}>;
	/**
	 * Claim an autonomous agent — §3.4.
	 *
	 * Initiates a claim on the target autonomous agent and triggers
	 * an approval flow. When the user approves, the autonomous agent
	 * is claimed and its resources transfer to the approving user.
	 *
	 * The returned `agentId` is the autonomous agent itself, now
	 * owned by the approving user.
	 */
	claimAgent(opts: {
		provider: string;
		agentId: string;
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
		signal?: AbortSignal;
	}): Promise<{
		agentId: string;
		hostId: string;
		status: AgentStatus;
		capabilityGrants: CapabilityGrant[];
	}>;
	/**
	 * Get a stored agent connection.
	 */
	getConnection(agentId: string): Promise<AgentConnection | null>;
	/**
	 * Resolve and return a cached provider config by issuer, name, or URL.
	 * Triggers discovery if the provider is a URL and not yet cached.
	 */
	getProviderConfig(provider: string): Promise<ProviderConfig>;
}

/** A provider name as it is compared: NFKC-normalized, case-folded, trimmed. */
function nameKey(name: string): string {
	return name.normalize("NFKC").toLowerCase().trim();
}

/** Whether a self-declared name looks like a URL or a host, so it may not select a provider. */
function looksLikeAddress(name: string): boolean {
	return /^\s*https?:\/\//i.test(name) || publicHostOf(name) !== null;
}

/**
 * Creates an Agent Auth SDK client — §7.
 *
 * Manages host identities, agent connections, JWT signing,
 * discovery, registration, approval flows, and capability execution.
 * State lives in the closure; the returned object's methods can be
 * destructured or passed as callbacks.
 */
export function createAgentAuthClient(
	opts: AgentAuthClientOptions = {},
): AgentAuthClient {
	const storage = opts.storage ?? createMemoryStorage();
	const fetchFn = opts.fetch ?? globalThis.fetch.bind(globalThis);
	const urlMode = (opts.urls?.length ?? 0) > 0;
	const urls = urlMode ? opts.urls! : null;
	// The directory is read only for an explicit search or listing lookup,
	// and only as a pointer; `null` turns it off.
	const directoryUrl =
		opts.directoryUrl !== undefined
			? opts.directoryUrl
			: urlMode
				? null
				: DEFAULT_DIRECTORY_URL;
	const allowDirectDiscovery = opts.allowDirectDiscovery ?? true;
	const jwtExpirySeconds = opts.jwtExpirySeconds ?? 60;
	const keyAlgorithm = opts.keyAlgorithm ?? "Ed25519";
	const hostName = opts.hostName ?? detectHostName();
	const onApprovalRequired = opts.onApprovalRequired ?? null;
	const onApprovalStatusChange = opts.onApprovalStatusChange ?? null;
	const approvalTimeoutMs = opts.approvalTimeoutMs ?? 300_000;
	const abortController = new AbortController();

	if (opts.providers) {
		for (const p of opts.providers) {
			void storage.setProviderConfig(p.issuer, p);
		}
	}

	async function init(): Promise<ProviderConfig[]> {
		if (!urls?.length) return [];
		const results = await Promise.allSettled(
			urls.map((url) => discoverProvider(url)),
		);
		const configs: ProviderConfig[] = [];
		for (const r of results) {
			if (r.status === "fulfilled") {
				configs.push(r.value);
			}
		}
		return configs;
	}

	function destroy(): void {
		abortController.abort(
			new AgentAuthSDKError("client_destroyed", "Client was destroyed."),
		);
	}

	// ─── Discovery (§7.1) ───────────────────────────────────────

	async function listProviders(): Promise<ProviderInfo[]> {
		const configs = await storage.listProviderConfigs();
		return configs.map((c) => ({
			name: c.provider_name,
			description: c.description,
			issuer: c.issuer,
		}));
	}

	function requireDirectory(): string {
		if (!directoryUrl) {
			throw new AgentAuthSDKError(
				"no_directory",
				"No directory URL configured. Set directoryUrl in client options.",
			);
		}
		return directoryUrl;
	}

	function directoryUnavailable(): AgentAuthSDKError {
		return new AgentAuthSDKError(
			"directory_unavailable",
			`The directory at ${directoryUrl} did not answer as an agent directory. Pass the provider's URL to discover it directly.`,
		);
	}

	async function searchProviders(intent: string): Promise<DirectoryListing[]> {
		const listings = await searchDirectory(requireDirectory(), intent, {
			fetchFn,
		});
		if (listings === null) throw directoryUnavailable();
		return listings;
	}

	async function getDirectoryListing(
		host: string,
	): Promise<DirectoryListing | null> {
		const listing = await readDirectoryListing(requireDirectory(), host, {
			fetchFn,
		});
		if (listing === undefined) throw directoryUnavailable();
		return listing;
	}

	async function discoverFromDirectory(
		host: string,
	): Promise<{ config: ProviderConfig; listing: DirectoryListing }> {
		const listing = await getDirectoryListing(host);
		if (!listing) {
			throw new AgentAuthSDKError(
				"provider_not_in_directory",
				`The directory has no listing for ${publicHostOf(host) ?? host}. Listings are by exact host: www.example.com and example.com are different.`,
			);
		}
		const config = await configFromListing(listing, fetchFn);
		await storage.setProviderConfig(config.issuer, config);
		return { config, listing };
	}

	async function discoverProvider(url: string): Promise<ProviderConfig> {
		return discoverOrigin(url, true);
	}

	/** Discovery by URL, storing the document only when `persist`. */
	async function discoverOrigin(
		url: string,
		persist: boolean,
	): Promise<ProviderConfig> {
		if (!allowDirectDiscovery) {
			const host = publicHostOf(url);
			if (!host) {
				throw new AgentAuthSDKError(
					"discovery_failed",
					`"${url}" is not a URL or a host.`,
				);
			}
			return (await discoverFromDirectory(host)).config;
		}
		const config = await discoverProviderConfig(url, fetchFn);
		if (persist) await storage.setProviderConfig(config.issuer, config);
		return config;
	}

	// ─── Capabilities (§7.2) ────────────────────────────────────

	async function listCapabilities(opts: {
		provider: string;
		query?: string;
		agentId?: string;
		cursor?: string;
		limit?: number;
		cache?: boolean;
	}): Promise<CapabilitiesResponse> {
		const cache = opts.cache !== false;
		const config = await resolveConfig(opts.provider, { persist: cache });
		const url = new URL(
			resolveEndpoint(config, "capabilities", "/capability/list"),
		);
		if (opts.query) url.searchParams.set("query", opts.query);
		if (opts.cursor) url.searchParams.set("cursor", opts.cursor);
		if (opts.limit != null) url.searchParams.set("limit", String(opts.limit));

		const headers: Record<string, string> = {
			accept: "application/json",
		};

		if (opts.agentId) {
			const token = await signJwt({
				agentId: opts.agentId,
				request: { url: url.toString(), method: "GET" },
			});
			headers.authorization = `Bearer ${token.token}`;
		} else {
			const host = await storage.getHostIdentity();
			if (host) {
				const hostJWT = await signHostJWT({
					hostKeypair: host.keypair,
					audience: config.issuer,
					request: { url: url.toString(), method: "GET" },
				});
				headers.authorization = `Bearer ${hostJWT}`;
			}
		}

		let res = await fetchProvider(fetchFn, url.toString(), {
			method: "GET",
			headers,
		});
		if (
			!res.ok &&
			res.status === 401 &&
			!opts.agentId &&
			headers.authorization
		) {
			const { authorization: _authorization, ...anonymous } = headers;
			res = await fetchProvider(fetchFn, url.toString(), {
				method: "GET",
				headers: anonymous,
			});
		}
		if (!res.ok) {
			throw await toError(res);
		}
		const result = (await res.json()) as CapabilitiesResponse;

		if (cache && result.capabilities.length > 0) {
			const existing = config.capabilities ?? [];
			const byName = new Map(existing.map((c) => [c.name, c]));
			for (const cap of result.capabilities) {
				byName.set(cap.name, cap);
			}
			config.capabilities = [...byName.values()];
			await storage.setProviderConfig(config.issuer, config);
		}

		return result;
	}

	/** Every page of a provider's capability list; cached unless `cache` is false. */
	async function loadAllCapabilities(
		provider: string,
		cache = true,
	): Promise<Capability[]> {
		const all: Capability[] = [];
		let cursor: string | undefined;
		do {
			const page = await listCapabilities({
				provider,
				cursor,
				limit: 200,
				cache,
			});
			all.push(...page.capabilities);
			cursor = page.has_more ? (page.next_cursor ?? undefined) : undefined;
		} while (cursor);
		return all;
	}

	async function describeCapability(opts: {
		provider: string;
		name: string;
		agentId?: string;
		cache?: boolean;
	}): Promise<Capability> {
		const config = await resolveConfig(opts.provider, {
			persist: opts.cache !== false,
		});
		const url = new URL(
			resolveEndpoint(config, "describe_capability", "/capability/describe"),
		);
		url.searchParams.set("name", opts.name);

		const headers: Record<string, string> = { accept: "application/json" };

		if (opts.agentId) {
			const token = await signJwt({
				agentId: opts.agentId,
				request: { url: url.toString(), method: "GET" },
			});
			headers.authorization = `Bearer ${token.token}`;
		}

		const res = await fetchProvider(fetchFn, url.toString(), {
			method: "GET",
			headers,
		});

		if (!res.ok) {
			throw await toError(res);
		}

		return (await res.json()) as Capability;
	}

	async function search(
		query: string,
		opts?: { limit?: number; cache?: boolean },
	): Promise<CapabilitySearchResult[]> {
		const cache = opts?.cache !== false;
		const limit = opts?.limit ?? 5;
		const connectedIssuers = new Set(
			(await storage.listAgentConnections()).map((c) => c.issuer),
		);
		const scored: Array<{ cap: CapabilitySearchResult; boost: number }> = [];

		// Only providers already discovered or configured: the directory is
		// searched with searchProviders, and its listings are only pointers.
		const scoreConfig = (config: ProviderConfig) => {
			if (!config.capabilities?.length) return;
			const matched = matchQueryScored(query, config.capabilities);
			for (const { cap, score, coverage } of matched) {
				const tierBonus = connectedIssuers.has(config.issuer) ? 3 : 2;
				const boost = coverage * 100 + score * 10 + tierBonus;
				scored.push({
					cap: {
						...cap,
						provider: config.issuer,
						provider_name: config.provider_name,
						modes: config.modes,
					},
					boost,
				});
			}
		};

		const cachedConfigs = await storage.listProviderConfigs();

		const needsCaps = cachedConfigs.filter((c) => !c.capabilities?.length);
		if (needsCaps.length > 0) {
			const loaded = new Map<string, Capability[]>();
			await Promise.allSettled(
				needsCaps.map(async (config) => {
					loaded.set(
						config.issuer,
						await loadAllCapabilities(config.issuer, cache),
					);
				}),
			);
			const refreshed = cache
				? await storage.listProviderConfigs()
				: cachedConfigs.map((config) => ({
						...config,
						capabilities: config.capabilities?.length
							? config.capabilities
							: loaded.get(config.issuer),
					}));
			for (const config of refreshed) {
				scoreConfig(config);
			}
		} else {
			for (const config of cachedConfigs) {
				scoreConfig(config);
			}
		}

		scored.sort((a, b) => b.boost - a.boost);

		const seen = new Set<string>();
		const results: CapabilitySearchResult[] = [];
		for (const { cap } of scored) {
			const key = `${cap.provider}:${cap.name}`;
			if (seen.has(key)) continue;
			seen.add(key);
			results.push(cap);
			if (results.length >= limit) break;
		}

		return results;
	}

	// ─── Connection (§7.3) ──────────────────────────────────────

	async function connectAgent(opts: {
		provider: string;
		capabilities?: CapabilityRequestItem[];
		mode?: AgentMode;
		reason?: string;
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
		name?: string;
		/**
		 * Force the approval flow even if the agent would otherwise
		 * be auto-approved. Use this to switch the linked account:
		 * the existing host→user binding is reset during approval.
		 */
		forceApproval?: boolean;
		/**
		 * Per-call abort signal. When aborted, the approval polling
		 * loop exits immediately. Combined with the client-level
		 * abort controller.
		 */
		signal?: AbortSignal;
	}): Promise<{
		agentId: string;
		hostId: string;
		status: AgentStatus;
		capabilityGrants: CapabilityGrant[];
	}> {
		const config = await resolveConfig(opts.provider);

		const { regBody, host, agentKeypair } = await registerAgent(config, opts);

		const connection: AgentConnection = {
			agentId: regBody.agent_id,
			hostId: regBody.host_id,
			hostName: hostName,
			providerName: config.provider_name,
			issuer: config.issuer,
			mode: regBody.mode,
			agentKeypair,
			capabilityGrants: regBody.agent_capability_grants,
			createdAt: Date.now(),
		};

		await storage.setAgentConnection(regBody.agent_id, connection);

		if (regBody.status === "pending" && regBody.approval) {
			try {
				const finalStatus = await waitForApproval(
					config,
					host,
					regBody.agent_id,
					regBody.approval,
					{ signal: opts.signal },
				);

				connection.capabilityGrants = finalStatus.agent_capability_grants;
				await storage.setAgentConnection(regBody.agent_id, connection);

				return {
					agentId: regBody.agent_id,
					hostId: regBody.host_id,
					status: finalStatus.status,
					capabilityGrants: finalStatus.agent_capability_grants,
				};
			} catch (err) {
				if (
					err instanceof AgentAuthSDKError &&
					(err.code === "approval_timeout" ||
						err.code === "agent_rejected" ||
						err.code === "agent_revoked")
				) {
					throw new AgentAuthSDKError(
						err.code,
						err.message,
						err.status,
						regBody.agent_id,
					);
				}
				throw err;
			}
		}

		return {
			agentId: regBody.agent_id,
			hostId: regBody.host_id,
			status: regBody.status,
			capabilityGrants: regBody.agent_capability_grants,
		};
	}

	// ─── JWT Signing (§7.4) ─────────────────────────────────────

	async function signJwt(opts: {
		agentId: string;
		capabilities?: string[];
		/**
		 * Override the JWT `aud` claim (§4.3).
		 *
		 * For execution requests, set this to the resolved location URL.
		 * For non-execution requests (status, listing), omit to use issuer.
		 */
		audience?: string;
		/**
		 * The request the token is sent with: its absolute URL (query
		 * included), method and exact body. The token names them (`htu`,
		 * `htm`, `ath`, `htq`) and is refused with any other request.
		 */
		request: BoundRequest;
	}): Promise<{ token: string; expiresAt: number; expires_in: number }> {
		const conn = await storage.getAgentConnection(opts.agentId);
		if (!conn) {
			throw new AgentAuthSDKError(
				"agent_not_found",
				`No local connection for agent ${opts.agentId}. Call connectAgent first.`,
			);
		}

		if (opts.capabilities) {
			const granted = new Set(
				conn.capabilityGrants
					.filter((g) => g.status === "active")
					.map((g) => g.capability),
			);
			for (const id of opts.capabilities) {
				if (!granted.has(id)) {
					throw new AgentAuthSDKError(
						"capability_not_granted",
						`Capability "${id}" is not granted to agent ${opts.agentId}.`,
					);
				}
			}
		}

		const token = await signAgentJWT({
			agentKeypair: conn.agentKeypair,
			agentId: conn.agentId,
			audience: opts.audience ?? conn.issuer,
			capabilities: opts.capabilities,
			request: opts.request,
			expiresInSeconds: jwtExpirySeconds,
		});

		return {
			token,
			expiresAt: Math.floor(Date.now() / 1000) + jwtExpirySeconds,
			expires_in: jwtExpirySeconds,
		};
	}

	// ─── Capability Escalation (§7.5) ───────────────────────────

	async function requestCapability(opts: {
		agentId: string;
		capabilities: CapabilityRequestItem[];
		reason?: string;
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
		signal?: AbortSignal;
	}): Promise<{
		granted: string[];
		pending: string[];
		denied: string[];
	}> {
		const conn = await requireConnection(opts.agentId);
		const config = await requireConfig(conn.issuer);

		const url = resolveEndpoint(
			config,
			"request_capability",
			"/agent/request-capability",
		);

		const body: Record<string, CapabilityRequestItem[] | string> = {
			capabilities: opts.capabilities,
		};
		if (opts.reason) body.reason = opts.reason;
		if (opts.preferredMethod) body.preferred_method = opts.preferredMethod;
		if (opts.loginHint) body.login_hint = opts.loginHint;
		if (opts.bindingMessage) body.binding_message = opts.bindingMessage;
		const sent = JSON.stringify(body);
		const token = await signJwt({
			agentId: opts.agentId,
			request: { url, method: "POST", body: sent },
		});

		const res = await fetchProvider(fetchFn, url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${token.token}`,
			},
			body: sent,
		});

		if (!res.ok) {
			throw await toError(res, conn.issuer);
		}

		const resBody = (await res.json()) as RequestCapabilityResponse;

		if (resBody.status === "pending" && resBody.approval) {
			const host = await storage.getHostIdentity();
			if (host) {
				try {
					const finalStatus = await waitForApproval(
						config,
						host,
						opts.agentId,
						resBody.approval,
						{ signal: opts.signal },
					);
					conn.capabilityGrants = finalStatus.agent_capability_grants;
					await storage.setAgentConnection(opts.agentId, conn);
				} catch (err) {
					if (
						err instanceof AgentAuthSDKError &&
						(err.code === "approval_timeout" ||
							err.code === "agent_rejected" ||
							err.code === "agent_revoked")
					) {
						throw new AgentAuthSDKError(
							err.code,
							err.message,
							err.status,
							opts.agentId,
						);
					}
					throw err;
				}
			}
		} else {
			conn.capabilityGrants = resBody.agent_capability_grants;
			await storage.setAgentConnection(opts.agentId, conn);
		}

		const finalConn = await storage.getAgentConnection(opts.agentId);
		const grants =
			finalConn?.capabilityGrants ?? resBody.agent_capability_grants;

		return {
			granted: grants
				.filter((g) => g.status === "active")
				.map((g) => g.capability),
			pending: grants
				.filter((g) => g.status === "pending")
				.map((g) => g.capability),
			denied: grants
				.filter((g) => g.status === "denied" || g.status === "revoked")
				.map((g) => g.capability),
		};
	}

	// ─── Disconnect (§7.6) ──────────────────────────────────────

	async function disconnectAgent(
		agentId: string,
		opts?: { localOnly?: boolean },
	): Promise<void> {
		const conn = await requireConnection(agentId);
		if (opts?.localOnly) {
			await storage.deleteAgentConnection(agentId);
			return;
		}
		const config = await requireConfig(conn.issuer);
		const host = await requireHost();

		const url = resolveEndpoint(config, "revoke", "/agent/revoke");
		const body = JSON.stringify({ agent_id: agentId });
		const hostJWT = await signHostJWT({
			hostKeypair: host.keypair,
			audience: config.issuer,
			request: { url, method: "POST", body },
		});
		// A failed request throws: the connection is kept, so an agent still
		// active on the server is not forgotten here.
		const res = await fetchProvider(fetchFn, url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${hostJWT}`,
			},
			body,
		});
		// 404: the server has no such agent of this host, so nothing to revoke.
		if (!res.ok && res.status !== 404) {
			throw await toError(res);
		}

		await storage.deleteAgentConnection(agentId);
	}

	// ─── Reactivate (§7.7) ──────────────────────────────────────

	async function reactivateAgent(
		agentId: string,
		opts?: { signal?: AbortSignal },
	): Promise<{
		agentId: string;
		status: AgentStatus;
		capabilityGrants: CapabilityGrant[];
	}> {
		const conn = await requireConnection(agentId);
		const config = await requireConfig(conn.issuer);
		const host = await requireHost();

		const url = resolveEndpoint(config, "reactivate", "/agent/reactivate");
		const sent = JSON.stringify({ agent_id: agentId });
		const hostJWT = await signHostJWT({
			hostKeypair: host.keypair,
			audience: config.issuer,
			request: { url, method: "POST", body: sent },
		});

		const res = await fetchProvider(fetchFn, url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${hostJWT}`,
			},
			body: sent,
		});

		if (!res.ok) {
			throw await toError(res);
		}

		const body = (await res.json()) as RegisterResponse;

		if (body.status === "pending" && body.approval) {
			try {
				const finalStatus = await waitForApproval(
					config,
					host,
					agentId,
					body.approval,
					{
						signal: opts?.signal,
					},
				);

				conn.capabilityGrants = finalStatus.agent_capability_grants;
				await storage.setAgentConnection(agentId, conn);

				return {
					agentId,
					status: finalStatus.status,
					capabilityGrants: finalStatus.agent_capability_grants,
				};
			} catch (err) {
				if (
					err instanceof AgentAuthSDKError &&
					(err.code === "approval_timeout" ||
						err.code === "agent_rejected" ||
						err.code === "agent_revoked")
				) {
					throw new AgentAuthSDKError(
						err.code,
						err.message,
						err.status,
						agentId,
					);
				}
				throw err;
			}
		}

		conn.capabilityGrants = body.agent_capability_grants;
		await storage.setAgentConnection(agentId, conn);

		return {
			agentId,
			status: body.status,
			capabilityGrants: body.agent_capability_grants,
		};
	}

	// ─── Status (§7.8) ──────────────────────────────────────────

	async function agentStatus(agentId: string): Promise<StatusResponse> {
		const conn = await requireConnection(agentId);
		const config = await requireConfig(conn.issuer);
		const host = await requireHost();

		const url = new URL(resolveEndpoint(config, "status", "/agent/status"));
		url.searchParams.set("agent_id", agentId);
		const hostJWT = await signHostJWT({
			hostKeypair: host.keypair,
			audience: config.issuer,
			request: { url: url.toString(), method: "GET" },
		});

		const res = await fetchProvider(fetchFn, url.toString(), {
			method: "GET",
			headers: {
				accept: "application/json",
				authorization: `Bearer ${hostJWT}`,
			},
		});

		if (!res.ok) {
			throw await toError(res);
		}

		const status = (await res.json()) as StatusResponse;

		conn.capabilityGrants = status.agent_capability_grants;
		await storage.setAgentConnection(agentId, conn);

		return status;
	}

	// ─── Execute Capability (§7.9) ──────────────────────────────

	async function executeCapability(opts: {
		agentId: string;
		capability: string;
		arguments?: Record<string, unknown>;
	}): Promise<ExecuteCapabilityResponse> {
		const conn = await requireConnection(opts.agentId);
		const config = await requireConfig(conn.issuer);

		const capLocation = await resolveCapabilityLocation(
			config,
			opts.capability,
		);
		const executeLocation = resolveExecuteLocation(config, capLocation);
		const audience = executeAudience(config, executeLocation);
		const body = JSON.stringify({
			capability: opts.capability,
			...(opts.arguments ? { arguments: opts.arguments } : {}),
		});
		const sign = () =>
			signJwt({
				agentId: opts.agentId,
				capabilities: [opts.capability],
				audience,
				request: { url: executeLocation, method: "POST", body },
			});

		let token: { token: string; expiresAt: number; expires_in: number };
		try {
			token = await sign();
		} catch (err) {
			if (
				err instanceof AgentAuthSDKError &&
				err.code === "capability_not_granted"
			) {
				try {
					await agentStatus(opts.agentId);
				} catch {
					throw err;
				}
				token = await sign();
			} else {
				throw err;
			}
		}

		const res = await fetchProvider(fetchFn, executeLocation, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${token.token}`,
			},
			body,
		});

		if (!res.ok) {
			throw await toError(res);
		}

		const result = (await res.json()) as ExecuteCapabilityResponse;

		if (result.status === "pending" && result.status_url) {
			return pollAsyncResult(result.status_url, {
				agentId: opts.agentId,
				capabilities: [opts.capability],
				audience,
			});
		}

		return result;
	}

	// ─── Batch Execute Capabilities ────────────────────────────

	async function batchExecuteCapabilities(opts: {
		agentId: string;
		requests: BatchExecuteRequest[];
	}): Promise<BatchExecuteResponse> {
		if (opts.requests.length === 0) {
			return { responses: [] };
		}

		const conn = await requireConnection(opts.agentId);
		const config = await requireConfig(conn.issuer);

		const normalizedRequests = opts.requests.map((r, i) => ({
			...r,
			id: r.id ?? String(i),
		}));

		const locationGroups = new Map<
			string,
			Array<{
				id: string;
				capability: string;
				arguments?: Record<string, unknown>;
			}>
		>();

		for (const req of normalizedRequests) {
			const capLocation = await resolveCapabilityLocation(
				config,
				req.capability,
			);
			const executeLocation = resolveExecuteLocation(config, capLocation);
			const group = locationGroups.get(executeLocation) ?? [];
			group.push(req);
			locationGroups.set(executeLocation, group);
		}

		const allResponses: BatchExecuteResponseItem[] = [];

		const ownExecuteEndpoint = resolveEndpoint(
			config,
			"execute",
			"/capability/execute",
		);

		for (const [location, groupRequests] of locationGroups) {
			const groupCaps = [...new Set(groupRequests.map((r) => r.capability))];

			// The server's batch endpoint runs only what this server executes.
			// Capabilities at another location are sent there one by one.
			let useFallback = location !== ownExecuteEndpoint;

			if (!useFallback) {
				const batchEndpoint = resolveBatchEndpoint(config);
				const body = JSON.stringify({ requests: groupRequests });
				const token = await signJwt({
					agentId: opts.agentId,
					capabilities: groupCaps,
					audience: config.issuer,
					request: { url: batchEndpoint, method: "POST", body },
				});
				const res = await fetchProvider(fetchFn, batchEndpoint, {
					method: "POST",
					headers: {
						"content-type": "application/json",
						authorization: `Bearer ${token.token}`,
					},
					body,
				});

				if (res.status === 404 || res.status === 405) {
					useFallback = true;
				} else if (!res.ok) {
					throw await toError(res);
				} else {
					const result = (await res.json()) as BatchExecuteResponse;
					allResponses.push(...result.responses);
				}
			}

			if (useFallback) {
				const results = await Promise.allSettled(
					groupRequests.map(async (req) => {
						const result = await executeCapability({
							agentId: opts.agentId,
							capability: req.capability,
							arguments: req.arguments,
						});
						return { id: req.id, result };
					}),
				);

				for (const settled of results) {
					if (settled.status === "fulfilled") {
						const { id, result } = settled.value;
						allResponses.push({
							id,
							status: "completed",
							data: result.data,
						});
					} else {
						const err = settled.reason;
						const id = groupRequests[results.indexOf(settled)]?.id ?? "unknown";
						allResponses.push({
							id,
							status: "failed",
							error: {
								code:
									err instanceof AgentAuthSDKError
										? err.code
										: "internal_error",
								message: err instanceof Error ? err.message : "Unknown error",
							},
						});
					}
				}
			}
		}

		return { responses: allResponses };
	}

	// ─── Agent Key Rotation (§6.8) ──────────────────────────────

	async function rotateAgentKey(agentId: string): Promise<{
		agentId: string;
		status: AgentStatus;
	}> {
		const conn = await requireConnection(agentId);
		const config = await requireConfig(conn.issuer);
		const newKeypair = await generateKeypair({ algorithm: keyAlgorithm });

		const host = await requireHost();
		const url = resolveEndpoint(config, "rotate_key", "/agent/rotate-key");
		const body = JSON.stringify({
			agent_id: agentId,
			public_key: newKeypair.publicKey,
		});
		// The endpoint takes the agent's host JWT, bound to this request (body
		// included) and to the new key.
		const hostJWT = await signHostJWT({
			hostKeypair: host.keypair,
			audience: config.issuer,
			request: { url, method: "POST", body },
		});

		const res = await fetchProvider(fetchFn, url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${hostJWT}`,
			},
			body,
		});

		if (!res.ok) {
			throw await toError(res);
		}

		const result = (await res.json()) as {
			agent_id: string;
			status: AgentStatus;
		};

		conn.agentKeypair = newKeypair;
		await storage.setAgentConnection(agentId, conn);

		return { agentId: result.agent_id, status: result.status };
	}

	// ─── Host Key Rotation (§6.9) ───────────────────────────────

	async function rotateHostKey(issuer: string): Promise<{
		hostId: string;
		status: string;
	}> {
		const config = await requireConfig(issuer);
		const host = await requireHost();
		const newKeypair = await generateKeypair({ algorithm: keyAlgorithm });
		const url = resolveEndpoint(config, "rotate_host_key", "/host/rotate-key");

		// The JWT (current key) is bound to this request, body included, and
		// names the new key; the proof (new key) names that JWT. Neither works
		// for anything else.
		const jti = globalThis.crypto.randomUUID();
		const body = JSON.stringify({
			public_key: newKeypair.publicKey,
			proof: await signHostKeyProof({
				hostKeypair: newKeypair,
				audience: config.issuer,
				nonce: jti,
				htu: url,
			}),
		});
		const hostJWT = await signHostJWT({
			hostKeypair: host.keypair,
			audience: config.issuer,
			request: { url, method: "POST", body },
			jti,
		});

		const res = await fetchProvider(fetchFn, url, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${hostJWT}`,
			},
			body,
		});

		if (!res.ok) {
			throw await toError(res);
		}

		const result = (await res.json()) as { host_id: string; status: string };

		host.keypair = newKeypair;
		await storage.setHostIdentity(host);

		return { hostId: result.host_id, status: result.status };
	}

	// ─── Host Enrollment ────────────────────────────────────────

	async function enrollHost(opts: {
		provider: string;
		enrollmentToken: string;
		name?: string;
	}): Promise<EnrollHostResponse> {
		const config = await resolveConfig(opts.provider);
		const host = await resolveHost();

		const url = `${config.issuer}/host/enroll`;

		const res = await fetchProvider(fetchFn, url, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				token: opts.enrollmentToken,
				public_key: host.keypair.publicKey,
				proof: await signHostKeyProof({
					hostKeypair: host.keypair,
					audience: config.issuer,
					nonce: opts.enrollmentToken,
					htu: url,
				}),
				name: opts.name ?? hostName,
			}),
		});

		if (!res.ok) {
			throw await toError(res);
		}

		const body = (await res.json()) as EnrollHostResponse;

		await storage.setHostIdentity(host);

		return body;
	}

	async function createHostKeyProof(opts: {
		provider: string;
		userId: string;
	}) {
		const config = await resolveConfig(opts.provider);
		const host = await resolveHost();
		const endpoint = `${config.issuer.replace(/\/+$/, "")}/host/create`;
		const proof = await signHostKeyProof({
			hostKeypair: host.keypair,
			audience: config.issuer,
			nonce: opts.userId,
			htu: endpoint,
		});
		return { proof, issuer: config.issuer, endpoint, userId: opts.userId };
	}

	// ─── Claim Autonomous Agent ─────────────────────────────────

	async function claimAgent(opts: {
		provider: string;
		agentId: string;
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
		signal?: AbortSignal;
	}): Promise<{
		agentId: string;
		hostId: string;
		status: AgentStatus;
		capabilityGrants: CapabilityGrant[];
	}> {
		const config = await resolveConfig(opts.provider);
		const host = await resolveHost();

		const claimUrl = resolveEndpoint(config, "claim", "/agent/claim");

		const body: Record<string, string> = {
			agent_id: opts.agentId,
		};
		if (opts.preferredMethod) body.preferred_method = opts.preferredMethod;
		if (opts.loginHint) body.login_hint = opts.loginHint;
		if (opts.bindingMessage) body.binding_message = opts.bindingMessage;
		const sent = JSON.stringify(body);
		const hostJWT = await signHostJWT({
			hostKeypair: host.keypair,
			audience: config.issuer,
			request: { url: claimUrl, method: "POST", body: sent },
			hostName: hostName,
		});

		const res = await fetchProvider(fetchFn, claimUrl, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				authorization: `Bearer ${hostJWT}`,
			},
			body: sent,
		});

		if (!res.ok) {
			throw await toError(res, config.issuer);
		}

		const claimBody = (await res.json()) as RegisterResponse;

		const connection: AgentConnection = {
			agentId: claimBody.agent_id,
			hostId: claimBody.host_id,
			hostName: hostName,
			providerName: config.provider_name,
			issuer: config.issuer,
			mode: claimBody.mode as AgentMode,
			agentKeypair: await generateKeypair({ algorithm: keyAlgorithm }),
			capabilityGrants: claimBody.agent_capability_grants,
			createdAt: Date.now(),
		};

		await storage.setAgentConnection(claimBody.agent_id, connection);

		if (claimBody.approval) {
			try {
				const finalStatus = await waitForApproval(
					config,
					host,
					claimBody.agent_id,
					claimBody.approval,
					{ signal: opts.signal },
				);

				connection.capabilityGrants = finalStatus.agent_capability_grants;
				await storage.setAgentConnection(claimBody.agent_id, connection);

				return {
					agentId: claimBody.agent_id,
					hostId: claimBody.host_id,
					status: finalStatus.status,
					capabilityGrants: finalStatus.agent_capability_grants,
				};
			} catch (err) {
				if (
					err instanceof AgentAuthSDKError &&
					(err.code === "approval_timeout" ||
						err.code === "agent_rejected" ||
						err.code === "agent_revoked")
				) {
					throw new AgentAuthSDKError(
						err.code,
						err.message,
						err.status,
						claimBody.agent_id,
					);
				}
				throw err;
			}
		}

		return {
			agentId: claimBody.agent_id,
			hostId: claimBody.host_id,
			status: claimBody.status as AgentStatus,
			capabilityGrants: claimBody.agent_capability_grants,
		};
	}

	// ─── Agent Connection Accessors ─────────────────────────────

	async function getConnection(
		agentId: string,
	): Promise<AgentConnection | null> {
		return storage.getAgentConnection(agentId);
	}

	async function getProviderConfig(provider: string): Promise<ProviderConfig> {
		return resolveConfig(provider);
	}

	// ─── Internals ──────────────────────────────────────────────

	function resolveAgentName(): string {
		const tool = detectTool();
		if (tool) {
			return `${tool.name} on ${hostName}`;
		}
		return `AI Agent on ${hostName}`;
	}

	/**
	 * The provider `providerOrUrl` names:
	 *
	 * 1. a stored provider whose issuer is exactly `providerOrUrl`;
	 * 2. a URL, or anything that parses as a public host (`github.com`):
	 *    the origin's own document (`https://<host>` for a host), never a
	 *    stored name;
	 * 3. a `provider_name` that exactly one stored provider has, compared
	 *    after NFKC normalization and case-folding. A stored name that
	 *    itself looks like a host or URL never matches: such a provider is
	 *    selected only by its issuer or origin. Two matches select neither.
	 *
	 * Only providers the user chose are stored (discovered by URL, chosen
	 * from the directory, or configured), never a directory search result.
	 * With `persist: false`, a provider discovered here is not stored.
	 */
	async function resolveConfig(
		providerOrUrl: string,
		opts?: { persist?: boolean },
	): Promise<ProviderConfig> {
		const persist = opts?.persist !== false;
		const byIssuer = await storage.getProviderConfig(providerOrUrl);
		if (byIssuer) return byIssuer;

		const input = providerOrUrl.trim();
		if (/^https?:\/\//i.test(input)) {
			return discoverOrigin(input, persist);
		}
		const host = publicHostOf(input);
		if (host) return discoverOrigin(`https://${host}`, persist);

		const key = nameKey(input);
		const all = await storage.listProviderConfigs();
		const byName = all.filter(
			(c) =>
				!looksLikeAddress(c.provider_name) && nameKey(c.provider_name) === key,
		);
		if (byName.length === 1) return byName[0]!;
		if (byName.length > 1) {
			throw new AgentAuthSDKError(
				"provider_ambiguous",
				`More than one provider is named "${providerOrUrl}" (${byName.map((c) => c.issuer).join(", ")}). Names are self-declared: pass the issuer or URL.`,
			);
		}

		throw new AgentAuthSDKError(
			"provider_not_found",
			`Provider "${providerOrUrl}" not found. Discover it first or pass a URL.`,
		);
	}

	/**
	 * Send the registration request to the server.
	 * If a 401 is returned and we have a stale host ID, reset it and retry
	 * once so dynamic host registration can succeed with a fresh identity.
	 */
	async function registerAgent(
		config: ProviderConfig,
		opts: {
			capabilities?: CapabilityRequestItem[];
			mode?: AgentMode;
			reason?: string;
			preferredMethod?: string;
			loginHint?: string;
			bindingMessage?: string;
			name?: string;
			forceApproval?: boolean;
		},
	): Promise<{
		regBody: RegisterResponse;
		host: HostIdentity;
		agentKeypair: Keypair;
	}> {
		const registerUrl = resolveEndpoint(config, "register", "/agent/register");

		const buildBody = () => {
			const body: Record<string, CapabilityRequestItem[] | string | boolean> = {
				name: opts.name ?? resolveAgentName(),
				mode: opts.mode ?? "delegated",
			};
			if (opts.capabilities) body.capabilities = opts.capabilities;
			if (opts.reason) body.reason = opts.reason;
			if (opts.preferredMethod) body.preferred_method = opts.preferredMethod;
			if (opts.loginHint) body.login_hint = opts.loginHint;
			if (opts.bindingMessage) body.binding_message = opts.bindingMessage;
			body.host_name = hostName;
			if (opts.forceApproval) body.force_approval = true;
			return body;
		};

		const attempt = async (host: HostIdentity) => {
			const agentKeypair = await generateKeypair({ algorithm: keyAlgorithm });
			const body = JSON.stringify(buildBody());
			const hostJWT = await signHostJWT({
				hostKeypair: host.keypair,
				audience: config.issuer,
				request: { url: registerUrl, method: "POST", body },
				agentPublicKey: agentKeypair.publicKey,
				hostName: hostName,
			});

			const res = await fetchProvider(fetchFn, registerUrl, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					authorization: `Bearer ${hostJWT}`,
				},
				body,
			});

			return { res, agentKeypair };
		};

		const host = await resolveHost();
		const { res, agentKeypair } = await attempt(host);

		if (!res.ok) {
			throw await toError(res, config.issuer);
		}

		const regBody = (await res.json()) as RegisterResponse;
		return { regBody, host, agentKeypair };
	}

	async function resolveHost(): Promise<HostIdentity> {
		let host = await storage.getHostIdentity();
		if (!host) {
			const keypair = await generateKeypair({ algorithm: keyAlgorithm });
			host = { keypair, createdAt: Date.now() };
			await storage.setHostIdentity(host);
		}
		return host;
	}

	function resolveEndpoint(
		config: ProviderConfig,
		key: string,
		fallback: string,
	): string {
		const path = config.endpoints[key] ?? fallback;
		if (path.startsWith("http://") || path.startsWith("https://")) return path;
		const issuer = config.issuer.replace(/\/+$/, "");
		return `${issuer}${path.startsWith("/") ? path : `/${path}`}`;
	}

	/**
	 * Resolve the execution location for a capability (§2.15).
	 *
	 * Priority: capability `location` > provider `default_location`
	 * > `{issuer}{endpoints.execute}`.
	 */
	function resolveExecuteLocation(
		config: ProviderConfig,
		capabilityLocation?: string,
	): string {
		if (capabilityLocation) return capabilityLocation;
		if (config.default_location) return config.default_location;
		return resolveEndpoint(config, "execute", "/capability/execute");
	}

	/**
	 * A capability's `location`: from the cached capability list, or, when
	 * the capability is not cached, from the provider's description of it
	 * (not cached). `undefined` when it has none: the caller uses
	 * `default_location`. Refuses a location that is not https without
	 * credentials (see `assertCapabilityLocation`).
	 */
	async function resolveCapabilityLocation(
		config: ProviderConfig,
		capabilityName: string,
	): Promise<string | undefined> {
		let cap = config.capabilities?.find((c) => c.name === capabilityName);
		if (!cap) {
			cap = await describeCapability({
				provider: config.issuer,
				name: capabilityName,
				cache: false,
			}).catch(() => undefined);
		}
		const location = cap?.location || undefined;
		assertCapabilityLocation(location);
		return location;
	}

	/**
	 * The server's batch execute endpoint: the discovery `batch_execute`
	 * endpoint if advertised, otherwise `{issuer}/capability/batch-execute`.
	 */
	function resolveBatchEndpoint(config: ProviderConfig): string {
		return resolveEndpoint(
			config,
			"batch_execute",
			"/capability/batch-execute",
		);
	}

	/**
	 * The `aud` of an execution JWT (§4.3). For this server's own execute
	 * endpoint it is the issuer: the server accepts no other audience. For a
	 * capability `location` served elsewhere it is that location, and `htu`
	 * names it too; that service verifies the JWT itself (see
	 * `verifyAgentRequest` and `/agent/introspect` in `@entro-auth/agent-auth`).
	 */
	function executeAudience(
		config: ProviderConfig,
		executeLocation: string,
	): string {
		return executeLocation ===
			resolveEndpoint(config, "execute", "/capability/execute")
			? config.issuer
			: executeLocation;
	}

	async function waitForApproval(
		config: ProviderConfig,
		host: HostIdentity,
		agentId: string,
		approval: ApprovalInfo,
		opts?: { signal?: AbortSignal },
	): Promise<StatusResponse> {
		if (onApprovalRequired) {
			await onApprovalRequired(approval);
		}

		const signals = [abortController.signal];
		if (opts?.signal) signals.push(opts.signal);
		const [onlySignal] = signals;
		const signal =
			signals.length === 1 && onlySignal
				? onlySignal
				: AbortSignal.any(signals);

		if (approval.notification_url) {
			try {
				return await waitForApprovalSSE(
					config,
					host,
					agentId,
					approval.notification_url,
					signal,
				);
			} catch (err) {
				if (err instanceof AgentAuthSDKError && err.code !== "sse_failed") {
					throw err;
				}
				if (signal.aborted) throw err;
			}
		}

		return pollForApproval(config, host, agentId, approval, signal);
	}

	async function waitForApprovalSSE(
		config: ProviderConfig,
		host: HostIdentity,
		agentId: string,
		notificationUrl: string,
		signal: AbortSignal,
	): Promise<StatusResponse> {
		const deadline = Date.now() + approvalTimeoutMs;

		return new Promise<StatusResponse>((resolve, reject) => {
			if (signal.aborted) {
				reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
				return;
			}

			const eventSource = new EventSource(notificationUrl);
			let settled = false;

			const cleanup = () => {
				settled = true;
				eventSource.close();
			};

			const onAbort = () => {
				cleanup();
				reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
			};
			signal.addEventListener("abort", onAbort, { once: true });

			const timeoutId = setTimeout(
				() => {
					if (!settled) {
						cleanup();
						reject(
							new AgentAuthSDKError("approval_timeout", "Approval timed out."),
						);
					}
				},
				Math.max(0, deadline - Date.now()),
			);

			eventSource.addEventListener("status", async (event) => {
				if (settled) return;
				try {
					const data = JSON.parse(event.data) as StatusResponse;

					if (onApprovalStatusChange) {
						await onApprovalStatusChange(data.status);
					}

					if (data.status === "active" || data.status === "claimed") {
						cleanup();
						clearTimeout(timeoutId);
						resolve(data);
					} else if (data.status === "rejected" || data.status === "revoked") {
						cleanup();
						clearTimeout(timeoutId);
						reject(
							new AgentAuthSDKError(
								`agent_${data.status}`,
								`Agent was ${data.status} during approval.`,
							),
						);
					}
				} catch {
					// Malformed event — ignore, keep listening
				}
			});

			eventSource.onerror = () => {
				if (settled) return;
				cleanup();
				clearTimeout(timeoutId);
				signal.removeEventListener("abort", onAbort);
				reject(
					new AgentAuthSDKError(
						"sse_failed",
						"SSE connection failed, falling back to polling.",
					),
				);
			};
		});
	}

	async function pollForApproval(
		config: ProviderConfig,
		host: HostIdentity,
		agentId: string,
		approval: ApprovalInfo,
		signal: AbortSignal,
	): Promise<StatusResponse> {
		const interval = (approval.interval ?? 5) * 1000;
		const deadline =
			Date.now() +
			Math.min((approval.expires_in ?? 300) * 1000, approvalTimeoutMs);

		while (Date.now() < deadline) {
			await sleep(interval, signal);

			try {
				const url = new URL(resolveEndpoint(config, "status", "/agent/status"));
				url.searchParams.set("agent_id", agentId);
				const hostJWT = await signHostJWT({
					hostKeypair: host.keypair,
					audience: config.issuer,
					request: { url: url.toString(), method: "GET" },
				});

				const res = await fetchProvider(fetchFn, url.toString(), {
					method: "GET",
					headers: {
						accept: "application/json",
						authorization: `Bearer ${hostJWT}`,
					},
					signal,
				});

				if (!res.ok) continue;

				const status = (await res.json()) as StatusResponse;

				if (onApprovalStatusChange) {
					await onApprovalStatusChange(status.status);
				}

				if (status.status === "active" || status.status === "claimed")
					return status;
				if (status.status === "rejected" || status.status === "revoked") {
					throw new AgentAuthSDKError(
						`agent_${status.status}`,
						`Agent was ${status.status} during approval.`,
					);
				}
			} catch (err) {
				if (err instanceof AgentAuthSDKError) throw err;
				if (signal.aborted) throw err;
			}
		}

		throw new AgentAuthSDKError("approval_timeout", "Approval timed out.");
	}

	/**
	 * Polls an async execution's `status_url` (§5.11). Each GET carries a new
	 * agent JWT bound to it, with the audience of the execution.
	 */
	async function pollAsyncResult(
		statusUrl: string,
		jwt: { agentId: string; capabilities: string[]; audience: string },
	): Promise<ExecuteCapabilityResponse> {
		const signal = abortController.signal;
		const maxAttempts = 60;
		let interval = 2000;

		for (let i = 0; i < maxAttempts; i++) {
			await sleep(interval, signal);

			const token = await signJwt({
				...jwt,
				request: { url: statusUrl, method: "GET" },
			});
			const res = await fetchProvider(fetchFn, statusUrl, {
				method: "GET",
				headers: {
					accept: "application/json",
					authorization: `Bearer ${token.token}`,
				},
				signal,
			});

			if (!res.ok) {
				throw await toError(res);
			}

			const body = (await res.json()) as ExecuteCapabilityResponse;

			if (body.status === "completed" || body.status === "failed") {
				return body;
			}

			const retryAfter = res.headers.get("retry-after");
			if (retryAfter) {
				interval = Number.parseInt(retryAfter, 10) * 1000;
			}
		}

		throw new AgentAuthSDKError(
			"async_timeout",
			"Async capability execution timed out.",
		);
	}

	async function requireConnection(agentId: string): Promise<AgentConnection> {
		const conn = await storage.getAgentConnection(agentId);
		if (!conn) {
			throw new AgentAuthSDKError(
				"agent_not_found",
				`No local connection for agent ${agentId}.`,
			);
		}
		return conn;
	}

	async function requireConfig(issuer: string): Promise<ProviderConfig> {
		const config = await storage.getProviderConfig(issuer);
		if (!config) {
			throw new AgentAuthSDKError(
				"provider_not_found",
				`No cached config for issuer ${issuer}.`,
			);
		}
		return config;
	}

	async function requireHost(): Promise<HostIdentity> {
		const host = await storage.getHostIdentity();
		if (!host) {
			throw new AgentAuthSDKError(
				"host_not_found",
				"No host identity found. Call connectAgent first.",
			);
		}
		return host;
	}

	async function toError(
		res: Response,
		issuer?: string,
	): Promise<AgentAuthSDKError> {
		try {
			const body = (await res.json()) as Record<string, string>;
			const err = AgentAuthSDKError.fromResponse(body, res.status);

			if (err.code === "invalid_capabilities" && issuer) {
				const hint = await getAvailableCapabilityHint(issuer);
				if (hint) {
					return new AgentAuthSDKError(
						err.code,
						`${err.message} ${hint}`,
						err.status,
					);
				}
			}

			return err;
		} catch {
			return new AgentAuthSDKError(
				"request_failed",
				`Request failed: ${res.status} ${res.statusText}`,
				res.status,
			);
		}
	}

	async function getAvailableCapabilityHint(
		issuer: string,
	): Promise<string | null> {
		try {
			const config = await storage.getProviderConfig(issuer);
			if (config?.capabilities && config.capabilities.length > 0) {
				const names = config.capabilities.map((c) => c.name);
				return `Available capabilities: ${names.join(", ")}`;
			}
		} catch {
			// Best-effort — don't fail if storage lookup errors
		}
		return "Call list_capabilities to see available capabilities for this provider.";
	}

	return {
		init,
		get isUrlMode() {
			return urls !== null && urls.length > 0;
		},
		destroy,
		listProviders,
		searchProviders,
		getDirectoryListing,
		discoverFromDirectory,
		discoverProvider,
		listCapabilities,
		describeCapability,
		search,
		connectAgent,
		signJwt,
		requestCapability,
		disconnectAgent,
		reactivateAgent,
		agentStatus,
		executeCapability,
		batchExecuteCapabilities,
		rotateAgentKey,
		rotateHostKey,
		enrollHost,
		createHostKeyProof,
		claimAgent,
		getConnection,
		getProviderConfig,
	};
}
