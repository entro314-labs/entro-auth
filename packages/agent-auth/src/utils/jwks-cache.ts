import type { SecondaryStorage } from "@entro-auth/core/db";
import { isPublicRoutableHost } from "@entro-auth/core/utils/host";
import { isRecord } from "@entro-auth/core/utils/is-record";
import type { AgentJWK } from "../types";

const DEFAULT_TTL_MS = 5 * 60 * 1000;
/** A key id the cached set lacks triggers a refetch at most this often. */
const MIN_REFETCH_MS = 60_000;
/**
 * Key sets never fetched before are fetched from one origin (scheme, host and
 * port) at most this many times a minute for one requester (the signed-in
 * user, or the host whose URL it is), whatever their paths: enough for a
 * host's key set and its agents' on the same origin, and a bound on what one
 * requester can make the server fetch by varying its URLs. A requester's
 * junk URLs spend its own budget, not another's.
 */
const MAX_NEW_FETCHES_PER_REQUESTER = 4;
/**
 * And at most this many for an origin, whoever asks: a ceiling no single
 * requester can reach alone. A key set fetched before is refreshed under the
 * per-URL limit only, so new URLs never keep a known one from refreshing.
 */
const MAX_NEW_FETCHES_PER_ORIGIN = 60;
/** How long secondary storage keeps a key set, stale or not, as "known". */
const KNOWN_SET_TTL_SEC = 24 * 60 * 60;
const MAX_URL_LENGTH = 2048;
/** One deadline over the whole exchange: redirects, headers and body. */
const FETCH_TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 1_048_576;
const MAX_REDIRECTS = 3;

/** What a JWKS URL must be, for error messages. */
export const JWKS_URL_RULE =
	"A JWKS URL must be an HTTPS URL on a public host.";

/**
 * Who a fetch is made for: `user:<id>` for a signed-in user setting a URL,
 * `host:<id>` for a host's own or its agents' key sets. A URL never fetched
 * before is charged to it.
 */
export type JwksRequester = `user:${string}` | `host:${string}`;

export interface JwksCacheStore {
	getKeyByKid(
		jwksUrl: string,
		kid: string,
		requester: JwksRequester,
	): Promise<AgentJWK | null>;
	/** The keys served at `jwksUrl`, from the cache or a fetch the limits allow. */
	getKeys(
		jwksUrl: string,
		requester: JwksRequester,
	): Promise<AgentJWK[] | null>;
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
	// When each URL was last fetched, whatever came of it: a failed fetch
	// counts against the once-a-minute limit too.
	const attempts = new Map<string, number>();
	// Fetches of new key sets in the current minute, per origin and per
	// requester on an origin.
	const newFetches = new Map<string, { since: number; count: number }>();

	/** Counts one more in `key`'s window; whether it stays within `max`. */
	function within(key: string, max: number, now: number): boolean {
		const window = newFetches.get(key);
		if (!window || now - window.since >= MIN_REFETCH_MS) {
			newFetches.set(key, { since: now, count: 1 });
			return true;
		}
		window.count++;
		return window.count <= max;
	}

	function newFetchAllowed(
		jwksUrl: string,
		requester: JwksRequester,
		now: number,
	): boolean {
		const origin = new URL(jwksUrl).origin;
		return (
			within(`${origin} ${requester}`, MAX_NEW_FETCHES_PER_REQUESTER, now) &&
			within(origin, MAX_NEW_FETCHES_PER_ORIGIN, now)
		);
	}

	/** Cached keys, or a fetch when they are stale (or `refresh`) and allowed. */
	async function load(
		jwksUrl: string,
		refresh: boolean,
		requester: JwksRequester,
	) {
		const entry = cache.get(jwksUrl);
		const now = Date.now();
		if (entry && !refresh && now - entry.fetchedAt <= ttlMs) return entry.keys;
		const last = attempts.get(jwksUrl);
		if (
			(last !== undefined && now - last < MIN_REFETCH_MS) ||
			(!entry && !newFetchAllowed(jwksUrl, requester, now))
		) {
			return entry && now - entry.fetchedAt <= ttlMs ? entry.keys : null;
		}
		attempts.set(jwksUrl, now);
		const keys = await fetchKeys(jwksUrl);
		if (!keys) return null;
		cache.set(jwksUrl, { keys, fetchedAt: now });
		return keys;
	}

	return {
		async getKeyByKid(jwksUrl, kid, requester) {
			if (!isFetchableJwksUrl(jwksUrl)) return null;
			const match = (await load(jwksUrl, false, requester))?.find(
				(k) => k.kid === kid,
			);
			if (match) return match;
			// An unknown key id refetches (the host may have rotated), at most
			// once a minute per URL.
			return (
				(await load(jwksUrl, true, requester))?.find((k) => k.kid === kid) ??
				null
			);
		},
		async getKeys(jwksUrl, requester) {
			if (!isFetchableJwksUrl(jwksUrl)) return null;
			return load(jwksUrl, false, requester);
		},
		clear() {
			cache.clear();
			attempts.clear();
			newFetches.clear();
		},
	};
}

const JWKS_PREFIX = "agent-auth:jwks:";
const JWKS_ATTEMPT_PREFIX = "agent-auth:jwks-attempt:";
const JWKS_ORIGIN_PREFIX = "agent-auth:jwks-origin:";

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

	async function load(
		jwksUrl: string,
		refresh: boolean,
		requester: JwksRequester,
	) {
		const cacheKey = `${JWKS_PREFIX}${jwksUrl}`;
		const attemptKey = `${JWKS_ATTEMPT_PREFIX}${jwksUrl}`;
		const entry = readCachedKeySet(await storage.get(cacheKey));
		const now = Date.now();
		if (entry && !refresh && now - entry.fetchedAt <= ttlMs) return entry.keys;
		// One fetch a minute per URL, and a few new URLs per requester and
		// per origin, across instances, whatever their outcome.
		const origin = `${JWKS_ORIGIN_PREFIX}${new URL(jwksUrl).origin}`;
		const windowSec = MIN_REFETCH_MS / 1000;
		if (
			(await storage.increment(attemptKey, windowSec)) > 1 ||
			(!entry &&
				((await storage.increment(`${origin} ${requester}`, windowSec)) >
					MAX_NEW_FETCHES_PER_REQUESTER ||
					(await storage.increment(origin, windowSec)) >
						MAX_NEW_FETCHES_PER_ORIGIN))
		) {
			return entry && now - entry.fetchedAt <= ttlMs ? entry.keys : null;
		}
		const keys = await fetchKeys(jwksUrl);
		if (!keys) return null;
		// Kept for a day: fresh for `ttlMs` (by fetchedAt), and known after, so
		// its refresh is not counted against the origin.
		await storage.set(
			cacheKey,
			JSON.stringify({ keys, fetchedAt: Date.now() }),
			Math.max(ttlSec, KNOWN_SET_TTL_SEC),
		);
		return keys;
	}

	return {
		async getKeyByKid(jwksUrl, kid, requester) {
			if (!isFetchableJwksUrl(jwksUrl)) return null;
			const match = (await load(jwksUrl, false, requester))?.find(
				(k) => k.kid === kid,
			);
			if (match) return match;
			return (
				(await load(jwksUrl, true, requester))?.find((k) => k.kid === kid) ??
				null
			);
		},
		async getKeys(jwksUrl, requester) {
			if (!isFetchableJwksUrl(jwksUrl)) return null;
			return load(jwksUrl, false, requester);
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
		getKeyByKid(jwksUrl, kid, requester) {
			return inner.getKeyByKid(jwksUrl, kid, requester);
		},
		getKeys(jwksUrl, requester) {
			return inner.getKeys(jwksUrl, requester);
		},
		clear() {
			return inner.clear();
		},
	};
}
