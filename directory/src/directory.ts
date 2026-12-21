/**
 * The directory's request handler and refresh job (see index.ts for the
 * Worker entry). Kept out of the entry module because the Workers runtime
 * treats every named export of that module as an entrypoint.
 */

import { DEFAULT_LIMITS, readCapped, refuseUrl } from "./fetch";
import type { FetchFn, FetchLimits } from "./fetch";
import { LANDING_PAGE } from "./page";
import { search } from "./search";
import {
	countHit,
	getListing,
	listDue,
	listEvents,
	pruneRateLimits,
	saveFailure,
	saveVerified,
} from "./store";
import type {
	Listing,
	ListingEvent,
	SqlDatabase,
	VerifiedListing,
} from "./store";
import { verifyOrigin } from "./verify";

export interface DirectoryOptions {
	db: SqlDatabase;
	/** Every outgoing request goes through this. */
	fetch: FetchFn;
	/** Unix milliseconds. */
	now: () => number;
	directoryHost: string;
	limits?: FetchLimits;
}

const RATE_WINDOW_MS = 60 * 60 * 1000;
/** Submissions per client address (an IPv6 /64 counts as one) per hour. */
export const SUBMISSIONS_PER_CLIENT = 20;
/** Submissions per submitted host per hour: bounds what a submitter can make the directory fetch. */
export const SUBMISSIONS_PER_HOST = 6;

/** How long a listing goes unchecked before the Cron Trigger re-checks it. */
export const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;
/**
 * How long a stale listing waits for its next check. Shorter, so a provider
 * that was down for a moment is back in search within the hour.
 */
export const STALE_RETRY_MS = 30 * 60 * 1000;
/**
 * Listings re-checked per Cron Trigger run. Each check makes at most four
 * outgoing requests (two discovery paths, `jwks_uri`, capability list), so
 * ten stay under the 50 external subrequests a Workers Free invocation gets.
 */
export const REFRESH_BATCH = 10;
/** Consecutive failed checks after which a listing is removed. */
export const FAILURES_BEFORE_REMOVAL = 3;

const MAX_SUBMISSION_BYTES = 4096;
const MAX_INTENT = 200;
const DEFAULT_RESULTS = 10;
const MAX_RESULTS = 50;
const HISTORY_ENTRIES = 50;

const CORS = { "access-control-allow-origin": "*" };
const NO_STORE = { "cache-control": "no-store" };

function json(
	body: unknown,
	status: number,
	headers: Record<string, string>,
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"x-content-type-options": "nosniff",
			...headers,
		},
	});
}

function failure(
	status: number,
	error: string,
	message: string,
	headers: Record<string, string> = {},
): Response {
	return json({ error, message }, status, { ...NO_STORE, ...headers });
}

function methodNotAllowed(
	allow: string,
	headers: Record<string, string> = {},
): Response {
	return failure(405, "method_not_allowed", `Use ${allow}.`, {
		allow,
		...headers,
	});
}

function preflight(): Response {
	return new Response(null, {
		status: 204,
		headers: {
			...CORS,
			"access-control-allow-methods": "GET",
			"access-control-allow-headers": "accept",
			"access-control-max-age": "86400",
		},
	});
}

/**
 * The rate-limit bucket of a client address: the address itself for IPv4,
 * its /64 prefix for IPv6 (one subscriber usually holds a whole /64). An
 * unknown address shares one bucket rather than going uncounted.
 */
export function clientBucket(address: string | null): string {
	if (!address) return "unknown";
	if (!address.includes(":")) return address;
	const [head = "", tail] = address.toLowerCase().split("::");
	const headGroups = head === "" ? [] : head.split(":");
	const tailGroups = tail === undefined || tail === "" ? [] : tail.split(":");
	const groups =
		tail === undefined
			? headGroups
			: [
					...headGroups,
					...Array.from(
						{ length: Math.max(0, 8 - headGroups.length - tailGroups.length) },
						() => "0",
					),
					...tailGroups,
				];
	const prefix = groups
		.slice(0, 4)
		.map((group) => group.replace(/^0+(?=.)/, ""));
	return `${prefix.join(":")}::/64`;
}

/** A search result: the provider's document fields and its origin as `url`. */
function providerResult(listing: Listing) {
	return { ...listing.provider, url: listing.origin };
}

function iso(time: number): string {
	return new Date(time).toISOString();
}

/** The events a successful check adds to a listing's history. */
function changeEvents(
	previous: Listing | null,
	next: VerifiedListing,
): ListingEvent[] {
	if (!previous) {
		return [
			{
				kind: "listed",
				detail: {
					issuer: next.provider.issuer,
					discovery_url: next.discoveryUrl,
					jwk_thumbprints: next.jwkThumbprints,
				},
			},
		];
	}
	const events: ListingEvent[] = [];
	if (previous.state !== "verified") {
		events.push({ kind: "restored", detail: { from: previous.state } });
	}
	const before: Record<string, unknown> = {
		...previous.provider,
		discovery_url: previous.discoveryUrl,
	};
	const after: Record<string, unknown> = {
		...next.provider,
		discovery_url: next.discoveryUrl,
	};
	const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])]
		.filter(
			(field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]),
		)
		.sort();
	if (fields.length > 0) {
		events.push({ kind: "document_changed", detail: { fields } });
	}
	if (
		JSON.stringify(previous.jwkThumbprints) !==
		JSON.stringify(next.jwkThumbprints)
	) {
		events.push({
			kind: "keys_changed",
			detail: { before: previous.jwkThumbprints, after: next.jwkThumbprints },
		});
	}
	return events;
}

/**
 * The directory's request handler and refresh job over the given storage,
 * outgoing `fetch` and clock.
 */
export function createDirectory(options: DirectoryOptions) {
	const { db, directoryHost } = options;
	const fetchOptions = {
		fetch: options.fetch,
		limits: options.limits ?? DEFAULT_LIMITS,
		directoryHost,
	};

	async function listingDetail(listing: Listing) {
		const history = await listEvents(db, listing.host, HISTORY_ENTRIES);
		return {
			host: listing.host,
			url: listing.origin,
			state: listing.state,
			discovery_url: listing.discoveryUrl,
			listed_at: iso(listing.listedAt),
			verified_at: iso(listing.verifiedAt),
			checked_at: iso(listing.checkedAt),
			consecutive_failures: listing.failures,
			last_error: listing.lastError,
			provider: providerResult(listing),
			capabilities: listing.capabilities,
			jwk_thumbprints: listing.jwkThumbprints,
			history: history.map((event) => ({
				at: iso(event.at),
				kind: event.kind,
				detail: event.detail,
			})),
		};
	}

	async function handleSearch(url: URL): Promise<Response> {
		const intent = url.searchParams.get("intent")?.trim() ?? "";
		if (intent === "" || intent.length > MAX_INTENT) {
			return failure(
				400,
				"invalid_request",
				`"intent" is required and at most ${MAX_INTENT} characters.`,
				CORS,
			);
		}
		const requested = Number.parseInt(url.searchParams.get("limit") ?? "", 10);
		const limit = Number.isNaN(requested)
			? DEFAULT_RESULTS
			: Math.min(Math.max(requested, 1), MAX_RESULTS);
		const listings = await search(db, intent, limit);
		return json({ providers: listings.map(providerResult) }, 200, {
			...CORS,
			"cache-control": "public, max-age=60",
		});
	}

	async function handleListing(hostSegment: string): Promise<Response> {
		let host: string;
		try {
			host = decodeURIComponent(hostSegment).toLowerCase();
		} catch {
			return failure(404, "not_found", "No listing on that host.", CORS);
		}
		const listing = host === "" ? null : await getListing(db, host);
		if (!listing)
			return failure(404, "not_found", "No listing on that host.", CORS);
		return json(await listingDetail(listing), 200, {
			...CORS,
			"cache-control": "public, max-age=60",
		});
	}

	/** Counts a submission against `key`; a response when the limit is passed. */
	async function overLimit(
		key: string,
		limit: number,
	): Promise<Response | null> {
		const now = options.now();
		const windowStart = now - (now % RATE_WINDOW_MS);
		if ((await countHit(db, key, windowStart)) <= limit) return null;
		const retryAfter = Math.ceil((windowStart + RATE_WINDOW_MS - now) / 1000);
		return failure(
			429,
			"rate_limited",
			"Too many submissions; try again later.",
			{
				"retry-after": String(retryAfter),
			},
		);
	}

	async function handleSubmission(request: Request): Promise<Response> {
		const contentType = request.headers.get("content-type") ?? "";
		if (!/^application\/json\s*(;|$)/i.test(contentType)) {
			return failure(
				415,
				"unsupported_media_type",
				'Send a JSON body: {"url": "https://service.example"}.',
			);
		}
		const clientLimited = await overLimit(
			`client:${clientBucket(request.headers.get("cf-connecting-ip"))}`,
			SUBMISSIONS_PER_CLIENT,
		);
		if (clientLimited) return clientLimited;

		const bytes = await readCapped(request.body, MAX_SUBMISSION_BYTES);
		if (bytes === null) {
			return failure(
				413,
				"too_large",
				`The body is larger than ${MAX_SUBMISSION_BYTES} bytes.`,
			);
		}
		let body: unknown;
		try {
			body = JSON.parse(new TextDecoder().decode(bytes));
		} catch {
			return failure(400, "invalid_request", "The body is not JSON.");
		}
		// Only `url` is read. Nothing else in a submission reaches storage:
		// every stored field comes from what the directory fetches.
		const submitted =
			typeof body === "object" && body !== null && "url" in body
				? body.url
				: undefined;
		if (typeof submitted !== "string" || submitted.length > 2048) {
			return failure(
				400,
				"invalid_request",
				'"url" must be a string such as "https://service.example".',
			);
		}
		let url: URL;
		try {
			url = new URL(submitted);
		} catch {
			return failure(400, "invalid_url", '"url" is not a URL.');
		}
		const refused = refuseUrl(url, directoryHost);
		if (refused) return failure(400, "invalid_url", refused);
		if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
			return failure(
				400,
				"invalid_url",
				"Submit the origin only, such as https://service.example.",
			);
		}

		const host = url.hostname;
		const hostLimited = await overLimit(`host:${host}`, SUBMISSIONS_PER_HOST);
		if (hostLimited) return hostLimited;

		const existing = await getListing(db, host);
		const result = await verifyOrigin(url.origin, fetchOptions);
		const now = options.now();
		switch (result.kind) {
			case "failed":
				// A failed submission leaves an existing listing as it is; only the
				// scheduled re-check demotes listings.
				return failure(422, "verification_failed", result.message);
			case "opted_out":
				if (existing && existing.state !== "removed") {
					await saveFailure(
						db,
						host,
						{
							state: "removed",
							failures: existing.failures,
							error: "The origin opted out with X-Robots-Tag.",
						},
						now,
						[
							{
								kind: "opted_out",
								detail: { discovery_url: result.discoveryUrl },
							},
						],
					);
				}
				return failure(
					422,
					"opted_out",
					`${result.discoveryUrl} is served with X-Robots-Tag: noindex, so the origin is not listed.`,
				);
			case "verified": {
				await saveVerified(
					db,
					result.listing,
					now,
					changeEvents(existing, result.listing),
				);
				const saved = await getListing(db, host);
				if (!saved) throw new Error(`The listing on ${host} was not saved.`);
				return json(await listingDetail(saved), existing ? 200 : 201, NO_STORE);
			}
		}
	}

	/** Answers one request. */
	async function handle(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const { pathname } = url;
		const method = request.method;

		if (pathname === "/") {
			if (method !== "GET") return methodNotAllowed("GET");
			return new Response(LANDING_PAGE, {
				headers: {
					"content-type": "text/html; charset=utf-8",
					"content-security-policy":
						"default-src 'none'; style-src 'unsafe-inline'",
					"x-content-type-options": "nosniff",
					"cache-control": "public, max-age=300",
				},
			});
		}
		if (pathname === "/healthz") {
			if (method !== "GET") return methodNotAllowed("GET");
			return new Response("ok", {
				headers: { "content-type": "text/plain; charset=utf-8", ...NO_STORE },
			});
		}
		if (pathname === "/api/search") {
			if (method === "OPTIONS") return preflight();
			if (method !== "GET") return methodNotAllowed("GET", CORS);
			return handleSearch(url);
		}
		if (pathname === "/api/providers") {
			if (method !== "POST") return methodNotAllowed("POST");
			return handleSubmission(request);
		}
		if (pathname.startsWith("/api/providers/")) {
			const segment = pathname.slice("/api/providers/".length);
			if (method === "OPTIONS") return preflight();
			if (method !== "GET") return methodNotAllowed("GET", CORS);
			if (segment.includes("/")) {
				return failure(404, "not_found", "No listing on that host.", CORS);
			}
			return handleListing(segment);
		}
		return failure(404, "not_found", "Not found.");
	}

	/**
	 * Re-checks the listings checked longest ago, at most
	 * {@link REFRESH_BATCH}, one at a time. A failed check, or a document
	 * whose `issuer` changed, makes the listing `stale` (out of search,
	 * re-checked after {@link STALE_RETRY_MS} rather than
	 * {@link REFRESH_INTERVAL_MS}); {@link FAILURES_BEFORE_REMOVAL} in a row
	 * make it `removed`. An opt-out
	 * removes it at once. A successful check makes it `verified` again.
	 */
	async function refresh(): Promise<void> {
		const started = options.now();
		const due = await listDue(
			db,
			{
				verifiedBefore: started - REFRESH_INTERVAL_MS,
				staleBefore: started - STALE_RETRY_MS,
			},
			REFRESH_BATCH,
		);
		for (const listing of due) {
			const result = await verifyOrigin(listing.origin, fetchOptions);
			const now = options.now();
			let error: string;
			if (result.kind === "verified") {
				if (result.listing.provider.issuer === listing.provider.issuer) {
					await saveVerified(
						db,
						result.listing,
						now,
						changeEvents(listing, result.listing),
					);
					continue;
				}
				error = `The issuer changed from ${listing.provider.issuer} to ${result.listing.provider.issuer}; submit the origin again to accept it.`;
			} else if (result.kind === "opted_out") {
				await saveFailure(
					db,
					listing.host,
					{
						state: "removed",
						failures: listing.failures,
						error: "The origin opted out with X-Robots-Tag.",
					},
					now,
					[
						{
							kind: "opted_out",
							detail: { discovery_url: result.discoveryUrl },
						},
					],
				);
				continue;
			} else {
				error = result.message;
			}
			const failures = listing.failures + 1;
			const state = failures >= FAILURES_BEFORE_REMOVAL ? "removed" : "stale";
			await saveFailure(
				db,
				listing.host,
				{ state, failures, error },
				now,
				state === listing.state ? [] : [{ kind: state, detail: { error } }],
			);
		}
		await pruneRateLimits(db, started - (started % RATE_WINDOW_MS));
	}

	return { handle, refresh };
}
