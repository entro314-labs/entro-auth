import type { SecondaryStorage } from "@entro-auth/core/db";

/**
 * Abstract JTI cache contract used throughout the plugin.
 * Both `has` and `add` may return promises when backed by
 * secondary storage.
 */
export interface JtiCacheStore {
	has(jti: string): boolean | Promise<boolean>;
	add(jti: string, maxAgeSec: number): void | Promise<void>;
}

/** A replay cache kept in process memory. */
export interface MemoryJtiCache extends JtiCacheStore {
	has(jti: string): boolean;
	add(jti: string, maxAgeSec: number): void;
	/** Number of entries held, expired ones included until the next sweep. */
	readonly size: number;
	destroy(): void;
}

/** The replay cache the plugin holds, moved to secondary storage by `init`. */
export interface JtiCacheProxy extends JtiCacheStore {
	useSecondaryStorage(storage: JtiStorage): void;
}

/** How often {@link createMemoryJtiCache} drops expired entries. */
const SWEEP_INTERVAL_MS = 30_000;

/**
 * Replay cache kept in process memory.
 *
 * Expired entries are dropped as new ones are added, not on a timer:
 * Cloudflare Workers allow no timers outside a request, and the plugin builds
 * this cache when the auth instance is created.
 */
export function createMemoryJtiCache(): MemoryJtiCache {
	const seen = new Map<string, number>();
	let sweptAt = Date.now();

	return {
		get size() {
			return seen.size;
		},
		has(jti) {
			const expiry = seen.get(jti);
			if (expiry === undefined) return false;
			if (Date.now() > expiry) {
				seen.delete(jti);
				return false;
			}
			return true;
		},
		add(jti, maxAgeSec) {
			const now = Date.now();
			if (now - sweptAt >= SWEEP_INTERVAL_MS) {
				sweptAt = now;
				for (const [seenJti, expiry] of seen) {
					if (now > expiry) seen.delete(seenJti);
				}
			}
			seen.set(jti, now + maxAgeSec * 1000);
		},
		destroy() {
			seen.clear();
		},
	};
}

const JTI_PREFIX = "agent-auth:jti:";

/** The part of a secondary storage the replay cache uses. */
type JtiStorage = Pick<SecondaryStorage, "get" | "set">;

/** Replay cache kept in the configured secondary storage. */
export function createSecondaryStorageJtiCache(
	storage: JtiStorage,
): JtiCacheStore {
	return {
		async has(jti) {
			const val = await storage.get(`${JTI_PREFIX}${jti}`);
			return val != null;
		},
		async add(jti, maxAgeSec) {
			await storage.set(`${JTI_PREFIX}${jti}`, "1", maxAgeSec);
		},
	};
}

/**
 * Replay cache that starts in memory and moves to secondary storage when
 * {@link JtiCacheProxy.useSecondaryStorage} is called.
 */
export function createJtiCacheProxy(): JtiCacheProxy {
	let memory: MemoryJtiCache | null = createMemoryJtiCache();
	let inner: JtiCacheStore = memory;

	return {
		useSecondaryStorage(storage) {
			memory?.destroy();
			memory = null;
			inner = createSecondaryStorageJtiCache(storage);
		},
		has(jti) {
			return inner.has(jti);
		},
		add(jti, maxAgeSec) {
			return inner.add(jti, maxAgeSec);
		},
	};
}
