import type { SecondaryStorage } from "@entro-auth/core/db";
import { isPublicRoutableHost } from "@entro-auth/core/utils/host";
import { isRecord } from "@entro-auth/core/utils/is-record";
import type { AgentJWK } from "../types";

const DEFAULT_TTL_MS = 5 * 60 * 1000;
/** A key id the cached set lacks triggers a refetch at most this often. */
const MIN_REFETCH_MS = 60_000;
const MAX_URL_LENGTH = 2048;
/** One deadline over the whole exchange: redirects, headers and body. */
const FETCH_TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 1_048_576;
const MAX_REDIRECTS = 3;

/** What a JWKS URL must be, for error messages. */
export const JWKS_URL_RULE =
	"A JWKS URL must be an HTTPS URL on a public host.";

export interface JwksCacheStore {
	getKeyByKid(jwksUrl: string, kid: string): Promise<AgentJWK | null>;
	clear(): void | Promise<void>;
}

/**
 * Whether the server may fetch a JWKS from `url`: HTTPS, at most 2048
 * characters, on a host that is publicly routable by the framework's own
 * check (no loopback, private, link-local, shared, reserved or metadata
 * address, IPv4-mapped IPv6 included). The check is on the name as written:
 * a public name that resolves to a private address is not caught here.
 */
export function isFetchableJwksUrl(url: string): boolean {
	if (url.length > MAX_URL_LENGTH) return false;
	try {
		const parsed = new URL(url);
		const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
		return (
			parsed.protocol === "https:" &&
			isPublicRoutableHost(hostname) &&
			// mDNS and other local-only names the framework's check accepts.
			!hostname.endsWith(".local") &&
			!hostname.endsWith(".localhost")
		);
	} catch {
		return false;
	}
}

/**
 * Reads a body up to `max` bytes, as it streams; null past that, or when
 * `signal` aborts first.
 */
async function readLimited(
	res: Response,
	max: number,
	signal: AbortSignal,
): Promise<string | null> {
	if (!res.body) return "";
	const reader = res.body.getReader();
	const onAbort = () => {
		void reader.cancel().catch(() => {});
	};
	signal.addEventListener("abort", onAbort, { once: true });
	try {
		const chunks: Uint8Array[] = [];
		let total = 0;
		for (;;) {
			const { done, value } = await reader.read();
			if (signal.aborted) return null;
			if (done) break;
			total += value.byteLength;
			if (total > max) {
				await reader.cancel().catch(() => {});
				return null;
			}
			chunks.push(value);
		}
		const all = new Uint8Array(total);
		let at = 0;
		for (const chunk of chunks) {
			all.set(chunk, at);
			at += chunk.byteLength;
		}
		return new TextDecoder().decode(all);
	} finally {
		signal.removeEventListener("abort", onAbort);
	}
}

async function fetchKeys(url: string): Promise<AgentJWK[] | null> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
	try {
		let currentUrl = url;

		for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
			// Every hop, the first included, must be a public HTTPS host.
			if (!isFetchableJwksUrl(currentUrl)) return null;

			const res = await fetch(currentUrl, {
				signal: controller.signal,
				headers: { Accept: "application/json" },
				redirect: "manual",
			});

			if (
				res.type === "opaqueredirect" ||
				(res.status >= 300 && res.status < 400)
			) {
				await res.body?.cancel().catch(() => {});
				const location = res.headers.get("location");
				if (!location || redirects === MAX_REDIRECTS) return null;
				currentUrl = new URL(location, currentUrl).href;
				continue;
			}

			if (!res.ok) {
				await res.body?.cancel().catch(() => {});
				console.error(
					`[agent-auth] JWKS fetch failed: ${currentUrl} responded with status ${res.status}`,
				);
				return null;
			}

			const contentLength = res.headers.get("content-length");
			if (contentLength && Number(contentLength) > MAX_RESPONSE_BYTES) {
				await res.body?.cancel().catch(() => {});
				return null;
			}

			const text = await readLimited(
				res,
				MAX_RESPONSE_BYTES,
				controller.signal,
			);
			if (text === null) return null;

			const body = JSON.parse(text) as { keys?: AgentJWK[] };
			if (!body.keys || !Array.isArray(body.keys)) return null;

			return body.keys;
		}

		return null;
	} catch (err) {
		console.error("[agent-auth] JWKS fetch error:", err);
		return null;
	} finally {
		clearTimeout(timer);
	}
}

/** A JWKS cache kept in process memory. */
export interface MemoryJwksCache extends JwksCacheStore {
	clear(): void;
}

/** The JWKS cache the plugin holds, moved to secondary storage by `init`. */
export interface JwksCacheProxy extends JwksCacheStore {
	useSecondaryStorage(storage: SecondaryStorage): void;
}

/** JWKS cache kept in process memory, each URL's keys held for `ttlMs`. */
export function createMemoryJwksCache(ttlMs = DEFAULT_TTL_MS): MemoryJwksCache {
	const cache = new Map<string, { keys: AgentJWK[]; fetchedAt: number }>();

	return {
		async getKeyByKid(jwksUrl, kid) {
			if (!isFetchableJwksUrl(jwksUrl)) return null;

			let entry = cache.get(jwksUrl);
			const now = Date.now();

			if (!entry || now - entry.fetchedAt > ttlMs) {
				const keys = await fetchKeys(jwksUrl);
				if (!keys) return null;
				entry = { keys, fetchedAt: now };
				cache.set(jwksUrl, entry);
			}

			const match = entry.keys.find((k) => k.kid === kid);
			if (match) return match;

			// An unknown key id refetches (the host may have rotated), but at
			// most once a minute per URL, so it cannot be used to hammer it.
			if (Date.now() - entry.fetchedAt < MIN_REFETCH_MS) return null;
			const freshKeys = await fetchKeys(jwksUrl);
			if (!freshKeys) return null;
			entry = { keys: freshKeys, fetchedAt: Date.now() };
			cache.set(jwksUrl, entry);

			return entry.keys.find((k) => k.kid === kid) ?? null;
		},
		clear() {
			cache.clear();
		},
	};
}

const JWKS_PREFIX = "agent-auth:jwks:";

/**
 * A key set read back from secondary storage: `{ keys, fetchedAt }`, or a
 * bare array written by an earlier version (treated as fetched long ago).
 */
function readCachedKeySet(
	cached: unknown,
): { keys: AgentJWK[]; fetchedAt: number } | null {
	let value: unknown = cached;
	if (typeof cached === "string") {
		try {
			value = JSON.parse(cached);
		} catch {
			return null;
		}
	}
	if (Array.isArray(value)) return { keys: value as AgentJWK[], fetchedAt: 0 };
	if (
		isRecord(value) &&
		Array.isArray(value.keys) &&
		typeof value.fetchedAt === "number"
	) {
		return { keys: value.keys as AgentJWK[], fetchedAt: value.fetchedAt };
	}
	return null;
}

function createSecondaryStorageJwksCache(
	storage: SecondaryStorage,
	ttlMs = DEFAULT_TTL_MS,
): JwksCacheStore {
	const ttlSec = Math.ceil(ttlMs / 1000);

	return {
		async getKeyByKid(jwksUrl, kid) {
			if (!isFetchableJwksUrl(jwksUrl)) return null;

			const cacheKey = `${JWKS_PREFIX}${jwksUrl}`;
			const cached = readCachedKeySet(await storage.get(cacheKey));
			const store = (keys: AgentJWK[]) =>
				storage.set(
					cacheKey,
					JSON.stringify({ keys, fetchedAt: Date.now() }),
					ttlSec,
				);

			let entry = cached;
			if (!entry) {
				const keys = await fetchKeys(jwksUrl);
				if (!keys) return null;
				await store(keys);
				entry = { keys, fetchedAt: Date.now() };
			}

			const match = entry.keys.find((k) => k.kid === kid);
			if (match) return match;

			// An unknown key id refetches at most once a minute per URL.
			if (Date.now() - entry.fetchedAt < MIN_REFETCH_MS) return null;
			const freshKeys = await fetchKeys(jwksUrl);
			if (!freshKeys) return null;
			await store(freshKeys);

			return freshKeys.find((k) => k.kid === kid) ?? null;
		},
		async clear() {
			// Secondary storage doesn't support prefix deletion;
			// entries expire via TTL.
		},
	};
}

/**
 * JWKS cache that starts in memory and moves to secondary storage when
 * {@link JwksCacheProxy.useSecondaryStorage} is called.
 */
export function createJwksCacheProxy(ttlMs = DEFAULT_TTL_MS): JwksCacheProxy {
	let memory: MemoryJwksCache | null = createMemoryJwksCache(ttlMs);
	let inner: JwksCacheStore = memory;

	return {
		useSecondaryStorage(storage) {
			memory?.clear();
			memory = null;
			inner = createSecondaryStorageJwksCache(storage);
		},
		getKeyByKid(jwksUrl, kid) {
			return inner.getKeyByKid(jwksUrl, kid);
		},
		clear() {
			return inner.clear();
		},
	};
}
