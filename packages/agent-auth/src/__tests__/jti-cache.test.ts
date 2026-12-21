import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createJtiCacheProxy,
	createMemoryJtiCache,
	createSecondaryStorageJtiCache,
} from "../utils/jti-cache";

describe("MemoryJtiCache", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	/**
	 * Cloudflare Workers reject timers outside a request, and the plugin
	 * builds this cache when the auth instance is created at module scope.
	 */
	it("starts no timer when it is constructed", () => {
		const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
		const cache = createMemoryJtiCache();
		expect(setIntervalSpy).not.toHaveBeenCalled();
		cache.destroy();
	});

	it("drops expired entries as new ones arrive", () => {
		const cache = createMemoryJtiCache();
		cache.add("old", 10);
		vi.advanceTimersByTime(60_000);
		cache.add("new", 10);
		expect(cache.size).toBe(1);
		cache.destroy();
	});

	it("returns false for unseen JTI", () => {
		const cache = createMemoryJtiCache();
		expect(cache.has("abc")).toBe(false);
		cache.destroy();
	});

	it("returns true after add", () => {
		const cache = createMemoryJtiCache();
		cache.add("abc", 60);
		expect(cache.has("abc")).toBe(true);
		cache.destroy();
	});

	it("returns false after TTL expires", () => {
		const cache = createMemoryJtiCache();
		cache.add("abc", 60);
		vi.advanceTimersByTime(61_000);
		expect(cache.has("abc")).toBe(false);
		cache.destroy();
	});

	it("returns true within TTL", () => {
		const cache = createMemoryJtiCache();
		cache.add("abc", 60);
		vi.advanceTimersByTime(30_000);
		expect(cache.has("abc")).toBe(true);
		cache.destroy();
	});

	it("destroy clears all entries", () => {
		const cache = createMemoryJtiCache();
		cache.add("abc", 60);
		cache.destroy();
		expect(cache.has("abc")).toBe(false);
	});
});

describe("JtiCacheProxy", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it("starts with memory cache", async () => {
		const proxy = createJtiCacheProxy();
		await proxy.add("test", 60);
		expect(proxy.has("test")).toBe(true);
	});

	it("switches to secondary storage", async () => {
		const storage = new Map<string, { value: string; expiresAt: number }>();
		const secondaryStorage = {
			get: async (key: string) => {
				const entry = storage.get(key);
				if (!entry) return null;
				if (Date.now() > entry.expiresAt) {
					storage.delete(key);
					return null;
				}
				return entry.value;
			},
			set: async (key: string, value: string, ttl?: number) => {
				storage.set(key, {
					value,
					expiresAt: Date.now() + (ttl ?? 60) * 1000,
				});
			},
			delete: async (key: string) => {
				storage.delete(key);
			},
			increment: async (key: string, ttl: number) => {
				const next = Number(storage.get(key)?.value ?? 0) + 1;
				storage.set(key, {
					value: String(next),
					expiresAt: Date.now() + ttl * 1000,
				});
				return next;
			},
		};

		const proxy = createJtiCacheProxy();
		await proxy.add("old-key", 60);
		expect(proxy.has("old-key")).toBe(true);

		proxy.useSecondaryStorage(secondaryStorage);

		// Old memory cache entries are gone
		await expect(proxy.has("old-key")).resolves.toBe(false);

		// New entries go to secondary storage
		await proxy.add("new-key", 60);
		expect(await proxy.has("new-key")).toBe(true);
	});
});

describe("SecondaryStorageJtiCache", () => {
	it("stores and retrieves JTI via secondary storage", async () => {
		const storage = new Map<string, string>();
		const secondaryStorage = {
			get: async (key: string) => storage.get(key) ?? null,
			set: async (key: string, value: string) => {
				storage.set(key, value);
			},
			delete: async (key: string) => {
				storage.delete(key);
			},
			increment: async (key: string) => {
				const next = Number(storage.get(key) ?? 0) + 1;
				storage.set(key, String(next));
				return next;
			},
		};

		const cache = createSecondaryStorageJtiCache(secondaryStorage);
		expect(await cache.has("jti-1")).toBe(false);
		await cache.add("jti-1", 60);
		expect(await cache.has("jti-1")).toBe(true);
	});
});
