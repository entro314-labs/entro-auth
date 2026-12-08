import type {
	AgentConnection,
	HostIdentity,
	ProviderConfig,
	Storage,
} from "./types";

/**
 * Minimal key-value store interface.
 *
 * Implement this with Redis, Vercel KV, Cloudflare KV,
 * DynamoDB, a `Map`, or anything that can store strings by key.
 *
 * ```ts
 * import Redis from "ioredis";
 * const redis = new Redis();
 * const kv: KVStore = {
 *   get: (key) => redis.get(key),
 *   set: (key, value) => redis.set(key, value, "EX", 86400).then(() => {}),
 *   del: (key) => redis.del(key).then(() => {}),
 * };
 * ```
 */
export interface KVStore {
	get(key: string): Promise<string | null>;
	set(key: string, value: string): Promise<void>;
	del(key: string): Promise<void>;
}

export interface KVStorageOptions {
	/** Key prefix to namespace all storage keys. @default "agent-auth" */
	prefix?: string;
}

/**
 * Creates a storage adapter backed by any key-value store.
 *
 * Uses index keys to support listing without prefix scanning,
 * making it compatible with every KV backend.
 *
 * ```ts
 * import { createAgentAuthClient, createKVStorage } from "@entro314labs/entro-auth-agent";
 * import Redis from "ioredis";
 *
 * const redis = new Redis();
 * const storage = createKVStorage({
 *   get: (key) => redis.get(key),
 *   set: (key, value) => redis.set(key, value, "EX", 86400).then(() => {}),
 *   del: (key) => redis.del(key).then(() => {}),
 * });
 *
 * const client = createAgentAuthClient({ storage });
 * ```
 */
export function createKVStorage(kv: KVStore, opts?: KVStorageOptions): Storage {
	const prefix = opts?.prefix ?? "agent-auth";

	function k(...parts: string[]): string {
		return [prefix, ...parts].join(":");
	}

	async function getJSON<T>(key: string): Promise<T | null> {
		const raw = await kv.get(key);
		if (!raw) return null;
		return JSON.parse(raw) as T;
	}

	async function setJSON(key: string, value: unknown): Promise<void> {
		await kv.set(key, JSON.stringify(value));
	}

	async function getIndex(key: string): Promise<string[]> {
		return (await getJSON<string[]>(key)) ?? [];
	}

	async function addToIndex(key: string, id: string): Promise<void> {
		const ids = await getIndex(key);
		if (!ids.includes(id)) {
			ids.push(id);
			await setJSON(key, ids);
		}
	}

	async function removeFromIndex(key: string, id: string): Promise<void> {
		const ids = await getIndex(key);
		const filtered = ids.filter((i) => i !== id);
		if (filtered.length !== ids.length) {
			await setJSON(key, filtered);
		}
	}

	async function getAgentConnection(
		agentId: string,
	): Promise<AgentConnection | null> {
		return getJSON<AgentConnection>(k("agent", agentId));
	}

	async function getProviderConfig(
		issuer: string,
	): Promise<ProviderConfig | null> {
		return getJSON<ProviderConfig>(k("provider", encodeURIComponent(issuer)));
	}

	return {
		async getHostIdentity(): Promise<HostIdentity | null> {
			return getJSON<HostIdentity>(k("host"));
		},

		async setHostIdentity(host: HostIdentity): Promise<void> {
			await setJSON(k("host"), host);
		},

		async deleteHostIdentity(): Promise<void> {
			await kv.del(k("host"));
		},

		getAgentConnection,

		async setAgentConnection(
			agentId: string,
			conn: AgentConnection,
		): Promise<void> {
			await setJSON(k("agent", agentId), conn);
			await addToIndex(k("agents"), agentId);
		},

		async deleteAgentConnection(agentId: string): Promise<void> {
			await kv.del(k("agent", agentId));
			await removeFromIndex(k("agents"), agentId);
		},

		async listAgentConnections(): Promise<AgentConnection[]> {
			const ids = await getIndex(k("agents"));
			const results = await Promise.all(
				ids.map((id) => getAgentConnection(id)),
			);
			return results.filter((c): c is AgentConnection => c !== null);
		},

		getProviderConfig,

		async setProviderConfig(
			issuer: string,
			config: ProviderConfig,
		): Promise<void> {
			await setJSON(k("provider", encodeURIComponent(issuer)), config);
			await addToIndex(k("providers"), issuer);
		},

		async listProviderConfigs(): Promise<ProviderConfig[]> {
			const issuers = await getIndex(k("providers"));
			const results = await Promise.all(
				issuers.map((issuer) => getProviderConfig(issuer)),
			);
			return results.filter((c): c is ProviderConfig => c !== null);
		},
	};
}
