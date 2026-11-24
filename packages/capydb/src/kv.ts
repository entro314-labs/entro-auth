import { createKv } from "@capydb/kv";
import type { SecondaryStorage } from "@entro314labs/entro-auth-core/db";
import type { Redis } from "@upstash/redis";

export interface CapydbKvStorageConfig {
	/**
	 * The K/V client. By default one is created from `CAPYKV_REST_URL` and
	 * `CAPYKV_REST_TOKEN`, with automatic JSON deserialization off so values
	 * come back exactly as Entro Auth stored them.
	 */
	client?: Redis | undefined;
	/**
	 * Prefix for every key this storage writes.
	 * @default "entro-auth:"
	 */
	keyPrefix?: string | undefined;
}

/**
 * Entro Auth secondary storage on CapyDB K/V, for sessions, verification
 * values and rate limiting.
 *
 * @example
 * ```ts
 * import { capydbKvStorage } from "@entro314labs/entro-auth-capydb/kv";
 *
 * export const auth = entroAuth({
 *   secondaryStorage: capydbKvStorage(),
 * });
 * ```
 */
export function capydbKvStorage(
	config: CapydbKvStorageConfig = {},
): SecondaryStorage {
	const client = config.client ?? createKv({ automaticDeserialization: false });
	const keyPrefix = config.keyPrefix ?? "entro-auth:";
	const prefixed = (key: string) => keyPrefix + key;

	/**
	 * A client with automatic deserialization on parses JSON values; hand them
	 * back as the strings Entro Auth stored.
	 */
	const asStored = (value: unknown) =>
		value === null || typeof value === "string" ? value : JSON.stringify(value);

	return {
		async get(key) {
			return asStored(await client.get(prefixed(key)));
		},
		async getAndDelete(key) {
			return asStored(await client.getdel(prefixed(key)));
		},
		async increment(key, ttl) {
			if (!Number.isInteger(ttl) || ttl <= 0) {
				throw new TypeError(
					`capydbKvStorage: increment needs a positive whole number of seconds as ttl, got ${ttl}`,
				);
			}
			// One transaction: the counter is created with its TTL only when it
			// is absent, so later increments never extend the window.
			const [, count] = await client
				.multi()
				.set(prefixed(key), 0, { ex: ttl, nx: true })
				.incr(prefixed(key))
				.exec<[unknown, number]>();
			return count;
		},
		async set(key, value, ttl) {
			if (ttl !== undefined && ttl > 0) {
				await client.set(prefixed(key), value, { ex: Math.ceil(ttl) });
			} else {
				await client.set(prefixed(key), value);
			}
		},
		async delete(key) {
			await client.del(prefixed(key));
		},
	};
}
