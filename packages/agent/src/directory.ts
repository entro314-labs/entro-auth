import { discoverProvider } from "./discovery";
import type { FetchFn, ProviderConfig } from "./types";
import { AgentAuthSDKError } from "./types";

/**
 * Reading an agent directory (such as https://directory.entroauth.com).
 *
 * A directory listing is a pointer, never an authority: its name and
 * description are the provider's own words, and its copy of the discovery
 * document may be stale or wrong. The SDK takes only the listing's host from
 * it; to use a provider it fetches that origin's own
 * `/.well-known/agent-configuration` and checks it, and it refuses a listing
 * whose state is not `verified` or whose issuer differs from the origin's.
 *
 * A directory that is unreachable, slow, or answers anything but the
 * documented JSON is "unavailable": the functions here return `null` for it
 * and never throw, so direct discovery by URL is never broken by it.
 */

/** The directory the SDK reads unless `directoryUrl` says otherwise. */
export const DEFAULT_DIRECTORY_URL = "https://directory.entroauth.com";

/** One deadline over a directory request, body included. */
const DIRECTORY_TIMEOUT_MS = 5_000;
/** The largest directory answer read (50 listings at their largest fit). */
const MAX_DIRECTORY_BYTES = 2 * 1024 * 1024;
/** How long a change to a listing's keys or connection details is warned about. */
const DIRECTORY_CHANGE_WARNING_MS = 7 * 24 * 60 * 60 * 1000;

/** A listing's state in the directory. Only `verified` listings are used. */
export type DirectoryListingState = "verified" | "stale" | "removed";

/** A recent change to a listing that a caller should confirm before trusting it. */
export interface DirectoryWarning {
	/** `keys_changed`: the key thumbprints at `jwks_uri`; `document_changed`: where or how to connect. */
	kind: "keys_changed" | "document_changed";
	/** When the directory saw the change (ISO time). */
	at: string;
	message: string;
}

/**
 * A directory listing, as a pointer: what the directory says about a host.
 * `name` and `description` are self-declared by the provider and prove
 * nothing; `host` is the only identity the directory checked.
 */
export interface DirectoryListing {
	/** The exact host the listing is for (`www.example.com` and `example.com` differ). */
	host: string;
	/** `https://<host>`: where the SDK fetches the provider's own document. */
	url: string;
	/** The provider's self-declared name. */
	name: string;
	/** The provider's self-declared description. */
	description: string;
	/** The issuer the directory last verified for this host. */
	issuer: string;
	state: DirectoryListingState;
	listedAt: string;
	verifiedAt: string;
	checkedAt: string;
	/** When the key thumbprints last changed; `null` when they never did. */
	keysChangedAt: string | null;
	/** When where or how to connect last changed; `null` when it never did. */
	documentChangedAt: string | null;
	/** Changes in the last 7 days, to confirm with the user. */
	warnings: DirectoryWarning[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoTime(value: unknown): value is string {
	return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function shortText(value: unknown, max: number): string | null {
	return typeof value === "string" && value.length <= max ? value : null;
}

/** The host a URL or bare domain names, as the URL parser reads it, nothing dropped. */
export function hostOf(input: string): string | null {
	const trimmed = input.trim();
	if (!trimmed) return null;
	try {
		const url = new URL(
			/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
		);
		return url.hostname ? url.host : null;
	} catch {
		return null;
	}
}

function warningsOf(
	keysChangedAt: string | null,
	documentChangedAt: string | null,
	now: number,
): DirectoryWarning[] {
	const warnings: DirectoryWarning[] = [];
	const recent = (at: string | null): at is string =>
		at !== null && now - Date.parse(at) < DIRECTORY_CHANGE_WARNING_MS;
	if (recent(keysChangedAt)) {
		warnings.push({
			kind: "keys_changed",
			at: keysChangedAt,
			message: `The provider's keys changed on ${keysChangedAt}. A key rotation looks the same as a takeover: confirm with the user before trusting it.`,
		});
	}
	if (recent(documentChangedAt)) {
		warnings.push({
			kind: "document_changed",
			at: documentChangedAt,
			message: `Where or how to connect to the provider changed on ${documentChangedAt}. Confirm with the user before trusting it.`,
		});
	}
	return warnings;
}

/**
 * Reads one listing from a directory answer, or `null` when it does not
 * have the documented shape. `provider` is the search-result shape: the
 * document fields, `url` and the `directory` block.
 */
function parseListing(provider: unknown, now: number): DirectoryListing | null {
	if (!isRecord(provider) || !isRecord(provider.directory)) return null;
	const record = provider.directory;
	const host = shortText(record.host, 253);
	const name = shortText(provider.provider_name, 200);
	const description =
		provider.description === undefined
			? ""
			: shortText(provider.description, 1000);
	const issuer = shortText(provider.issuer, 2048);
	const url = shortText(provider.url, 2048);
	const state = record.state;
	if (
		!host ||
		name === null ||
		description === null ||
		!issuer ||
		!url ||
		(state !== "verified" && state !== "stale" && state !== "removed") ||
		!isIsoTime(record.listed_at) ||
		!isIsoTime(record.verified_at) ||
		!isIsoTime(record.checked_at) ||
		(record.keys_changed_at !== null && !isIsoTime(record.keys_changed_at)) ||
		(record.document_changed_at !== null &&
			!isIsoTime(record.document_changed_at))
	) {
		return null;
	}
	// The listing is for its host's origin, and its issuer is on it.
	const origin = `https://${host}`;
	try {
		if (
			hostOf(host) !== host ||
			new URL(url).origin !== origin ||
			new URL(issuer).origin !== origin
		) {
			return null;
		}
	} catch {
		return null;
	}
	const keysChangedAt = record.keys_changed_at;
	const documentChangedAt = record.document_changed_at;
	return {
		host,
		url: origin,
		name,
		description,
		issuer,
		state,
		listedAt: record.listed_at,
		verifiedAt: record.verified_at,
		checkedAt: record.checked_at,
		keysChangedAt,
		documentChangedAt,
		warnings: warningsOf(keysChangedAt, documentChangedAt, now),
	};
}

/** Whether `url` may be a directory: https, or http on a loopback host for local development. */
function directoryBase(directoryUrl: string): URL | null {
	try {
		const url = new URL(directoryUrl);
		if (url.username || url.password) return null;
		if (url.protocol === "https:") return url;
		const loopback =
			url.hostname === "localhost" ||
			url.hostname.endsWith(".localhost") ||
			url.hostname === "127.0.0.1" ||
			url.hostname === "[::1]";
		return url.protocol === "http:" && loopback ? url : null;
	} catch {
		return null;
	}
}

/** Reads a body up to `max` bytes, or `null` past it. */
async function readCapped(res: Response, max: number): Promise<string | null> {
	const length = Number(res.headers.get("content-length"));
	if (Number.isFinite(length) && length > max) return null;
	if (!res.body) return "";
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > max) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/**
 * GETs `path` from the directory and returns its JSON, `"not_found"` for a
 * 404, or `null` when the directory is unavailable: not https, unreachable,
 * past the deadline, a redirect, another status, not JSON, or too large.
 * Nothing it answers is an error for the caller.
 */
async function readDirectory(
	directoryUrl: string,
	path: string,
	fetchFn: FetchFn,
): Promise<unknown> {
	const base = directoryBase(directoryUrl);
	if (!base) return null;
	const signal = AbortSignal.timeout(DIRECTORY_TIMEOUT_MS);
	try {
		const res = await fetchFn(new URL(path, base).toString(), {
			method: "GET",
			headers: { accept: "application/json" },
			redirect: "manual",
			signal,
		});
		if (res.status === 404) return "not_found";
		const type = res.headers.get("content-type") ?? "";
		if (
			res.status !== 200 ||
			!/^application\/([\w.+-]+\+)?json\b/i.test(type)
		) {
			return null;
		}
		const text = await Promise.race([
			readCapped(res, MAX_DIRECTORY_BYTES),
			new Promise<null>((resolve) => {
				signal.addEventListener("abort", () => resolve(null), { once: true });
			}),
		]);
		return text === null ? null : JSON.parse(text);
	} catch {
		return null;
	}
}

/**
 * Searches a directory by intent. Returns the listings in the directory's
 * order (only `verified` ones, each a valid pointer), or `null` when the
 * directory is unavailable.
 */
export async function searchDirectory(
	directoryUrl: string,
	intent: string,
	opts?: { limit?: number; fetchFn?: FetchFn; now?: number },
): Promise<DirectoryListing[] | null> {
	const params = new URLSearchParams({
		intent,
		limit: String(opts?.limit ?? 10),
	});
	const body = await readDirectory(
		directoryUrl,
		`/api/search?${params}`,
		opts?.fetchFn ?? globalThis.fetch,
	);
	if (!isRecord(body) || !Array.isArray(body.providers)) return null;
	const now = opts?.now ?? Date.now();
	const listings: DirectoryListing[] = [];
	for (const provider of body.providers) {
		const listing = parseListing(provider, now);
		if (listing?.state === "verified") listings.push(listing);
	}
	return listings;
}

/**
 * The directory's listing for exactly `host` (in any state), `null` when
 * it has none or answers for another host, and `undefined` when the
 * directory is unavailable.
 */
export async function getDirectoryListing(
	directoryUrl: string,
	host: string,
	opts?: { fetchFn?: FetchFn; now?: number },
): Promise<DirectoryListing | null | undefined> {
	const asked = hostOf(host);
	if (!asked) return null;
	const body = await readDirectory(
		directoryUrl,
		`/api/providers/${encodeURIComponent(asked)}`,
		opts?.fetchFn ?? globalThis.fetch,
	);
	if (body === "not_found") return null;
	if (!isRecord(body)) return undefined;
	const listing = parseListing(body.provider, opts?.now ?? Date.now());
	if (!listing) return undefined;
	// A listing for another host never answers for this one.
	if (listing.host !== asked || body.host !== asked) return null;
	if (
		body.state === "verified" ||
		body.state === "stale" ||
		body.state === "removed"
	) {
		listing.state = body.state;
	}
	return listing;
}

/**
 * The directory's listing for the exact host of `serviceUrl` (a URL or a
 * bare domain; `www.` is part of the host), or `null` when there is none or
 * the directory is unavailable.
 *
 * @internal Used by the directory's tests of the SDK contract.
 */
export async function lookupByUrl(
	directoryUrl: string,
	serviceUrl: string,
	opts?: { fetchFn?: FetchFn; now?: number },
): Promise<DirectoryListing | null> {
	const host = hostOf(serviceUrl);
	if (!host) return null;
	return (await getDirectoryListing(directoryUrl, host, opts)) ?? null;
}

/** A trailing slash does not make two issuers different. */
function sameIssuer(a: string, b: string): boolean {
	const normalize = (url: string) => {
		try {
			return new URL(url).toString().replace(/\/+$/, "");
		} catch {
			return url;
		}
	};
	return normalize(a) === normalize(b);
}

/**
 * Uses a listing: refuses it unless it is `verified`, then fetches the
 * origin's own `/.well-known/agent-configuration` through the discovery
 * path (with its same-origin checks) and returns that document. Refuses
 * when the origin's document names another issuer than the listing.
 */
export async function configFromListing(
	listing: DirectoryListing,
	fetchFn: FetchFn,
): Promise<ProviderConfig> {
	if (listing.state !== "verified") {
		throw new AgentAuthSDKError(
			"directory_listing_not_verified",
			`The directory's listing for ${listing.host} is ${listing.state}: the directory could not verify it lately. Pass the provider's URL to use it directly.`,
		);
	}
	const config = await discoverProvider(listing.url, fetchFn, {
		wellKnownOnly: true,
	});
	if (!sameIssuer(config.issuer, listing.issuer)) {
		throw new AgentAuthSDKError(
			"directory_listing_mismatch",
			`${listing.host} serves a discovery document with issuer ${config.issuer}, but the directory lists it with issuer ${listing.issuer}. The listing does not describe what the origin serves.`,
		);
	}
	return config;
}
