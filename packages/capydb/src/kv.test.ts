import type { Redis } from "@upstash/redis";
import { describe, expect, it } from "vitest";
import { capydbKvStorage } from "./kv";

/** The slice of the K/V client the storage uses, kept in memory. */
function fakeClient(options: { deserialize?: boolean } = {}) {
	const store = new Map<string, { value: unknown; ex?: number }>();
	const read = (key: string) => {
		const value = store.get(key)?.value ?? null;
		if (!options.deserialize || typeof value !== "string") return value;
		try {
			return JSON.parse(value);
		} catch {
			return value;
		}
	};
	const set = (
		key: string,
		value: unknown,
		config?: { ex?: number; nx?: boolean },
	) => {
		if (config?.nx && store.has(key)) return null;
		store.set(key, { value, ex: config?.ex });
		return "OK";
	};
	const incr = (key: string) => {
		const next = Number(store.get(key)?.value ?? 0) + 1;
		store.set(key, { ...store.get(key), value: next });
		return next;
	};
	const client = {
		get: async (key: string) => read(key),
		getdel: async (key: string) => {
			const value = read(key);
			store.delete(key);
			return value;
		},
		set: async (...args: Parameters<typeof set>) => set(...args),
		del: async (key: string) => Number(store.delete(key)),
		multi: () => {
			const queued: Array<() => unknown> = [];
			const pipeline = {
				set: (...args: Parameters<typeof set>) => {
					queued.push(() => set(...args));
					return pipeline;
				},
				incr: (key: string) => {
					queued.push(() => incr(key));
					return pipeline;
				},
				exec: async () => queued.map((command) => command()),
			};
			return pipeline;
		},
	};
	return { client: client as unknown as Redis, store };
}

describe("capydbKvStorage", () => {
	it("prefixes every key", async () => {
		const { client, store } = fakeClient();
		const storage = capydbKvStorage({ client });

		await storage.set("session-token", "value");
		expect([...store.keys()]).toEqual(["entro-auth:session-token"]);
		await expect(storage.get("session-token")).resolves.toBe("value");
		await storage.delete("session-token");
		expect(store.size).toBe(0);
	});

	it("uses the configured prefix", async () => {
		const { client, store } = fakeClient();
		await capydbKvStorage({ client, keyPrefix: "app:" }).set("key", "value");
		expect([...store.keys()]).toEqual(["app:key"]);
	});

	it("stores a time to live in whole seconds, and none when it is absent", async () => {
		const { client, store } = fakeClient();
		const storage = capydbKvStorage({ client });

		await storage.set("short", "value", 1.2);
		await storage.set("forever", "value");
		expect(store.get("entro-auth:short")?.ex).toBe(2);
		expect(store.get("entro-auth:forever")?.ex).toBeUndefined();
	});

	it("reads a value once with getAndDelete", async () => {
		const { client } = fakeClient();
		const storage = capydbKvStorage({ client });

		await storage.set("once", "value");
		await expect(storage.getAndDelete("once")).resolves.toBe("value");
		await expect(storage.getAndDelete("once")).resolves.toBeNull();
	});

	it("sets the counter's time to live only when it creates it", async () => {
		const { client, store } = fakeClient();
		const storage = capydbKvStorage({ client });

		await expect(storage.increment("hits", 60)).resolves.toBe(1);
		await expect(storage.increment("hits", 600)).resolves.toBe(2);
		expect(store.get("entro-auth:hits")?.ex).toBe(60);
	});

	it("rejects a time to live that is not a positive whole number", async () => {
		const { client } = fakeClient();
		const storage = capydbKvStorage({ client });

		await expect(storage.increment("hits", 0)).rejects.toThrow(TypeError);
		await expect(storage.increment("hits", 1.5)).rejects.toThrow(TypeError);
	});

	it("returns the stored string from a client that parses JSON", async () => {
		const { client } = fakeClient({ deserialize: true });
		const storage = capydbKvStorage({ client });
		const stored = JSON.stringify({ session: { token: "abc" } });

		await storage.set("session", stored);
		await expect(storage.get("session")).resolves.toBe(stored);
	});
});
