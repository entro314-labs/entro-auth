import type { SecondaryStorage } from "@entro314labs/entro-auth-core/db";

/**
 * Abstract JTI cache contract used throughout the plugin.
 * Both `has` and `add` may return promises when backed by
 * secondary storage.
 */
export interface JtiCacheStore {
	has(jti: string): boolean | Promise<boolean>;
	add(jti: string, maxAgeSec: number): void | Promise<void>;
}

/** How often {@link MemoryJtiCache} drops expired entries. */
const SWEEP_INTERVAL_MS = 30_000;

/**
 * Replay cache kept in process memory.
 *
 * Expired entries are dropped as new ones are added, not on a timer:
 * Cloudflare Workers allow no timers outside a request, and the plugin builds
 * this cache when the auth instance is created.
 */
export class MemoryJtiCache implements JtiCacheStore {
	private seen = new Map<string, number>();
	private sweptAt = Date.now();

	/** Number of entries held, expired ones included until the next sweep. */
	get size(): number {
		return this.seen.size;
	}

	has(jti: string): boolean {
		const expiry = this.seen.get(jti);
		if (expiry === undefined) return false;
		if (Date.now() > expiry) {
			this.seen.delete(jti);
			return false;
		}
		return true;
	}

	add(jti: string, maxAgeSec: number): void {
		const now = Date.now();
		if (now - this.sweptAt >= SWEEP_INTERVAL_MS) {
			this.sweptAt = now;
			for (const [seenJti, expiry] of this.seen) {
				if (now > expiry) this.seen.delete(seenJti);
			}
		}
		this.seen.set(jti, now + maxAgeSec * 1000);
	}

	destroy(): void {
		this.seen.clear();
	}
}

const JTI_PREFIX = "agent-auth:jti:";

/** The part of a secondary storage the replay cache uses. */
type JtiStorage = Pick<SecondaryStorage, "get" | "set">;

export class SecondaryStorageJtiCache implements JtiCacheStore {
	constructor(private storage: JtiStorage) {}

	async has(jti: string): Promise<boolean> {
		const val = await this.storage.get(`${JTI_PREFIX}${jti}`);
		return val != null;
	}

	async add(jti: string, maxAgeSec: number): Promise<void> {
		await this.storage.set(`${JTI_PREFIX}${jti}`, "1", maxAgeSec);
	}
}

export class JtiCacheProxy implements JtiCacheStore {
	inner: JtiCacheStore;

	constructor() {
		this.inner = new MemoryJtiCache();
	}

	useSecondaryStorage(storage: JtiStorage): void {
		if (this.inner instanceof MemoryJtiCache) {
			this.inner.destroy();
		}
		this.inner = new SecondaryStorageJtiCache(storage);
	}

	has(jti: string): boolean | Promise<boolean> {
		return this.inner.has(jti);
	}

	add(jti: string, maxAgeSec: number): void | Promise<void> {
		return this.inner.add(jti, maxAgeSec);
	}
}
