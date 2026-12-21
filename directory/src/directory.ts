/**
 * The directory's request handler and refresh job (see index.ts for the
 * Worker entry). Kept out of the entry module because the Workers runtime
 * treats every named export of that module as an entrypoint.
 */

import { DEFAULT_LIMITS, readCapped, refuseUrl } from "./fetch";
import type { FetchFn, FetchLimits } from "./fetch";
import { registrableDomain } from "./hosts";
import { search } from "./search";
import {
	claimDue,
	countDomainListings,
	countHit,
	countListedSince,
	getListing,
	listEvents,
	pruneRateLimits,
	readHits,
	recentVerified,
	saveFailure,
	saveVerified,
} from "./store";
import type {
	Listing,
	ListingEvent,
	ListingSummary,
	SqlDatabase,
	VerifiedListing,
} from "./store";
import { verifyOrigin } from "./verify";

/**
 * A Workers Rate Limiting binding (`ratelimits` in wrangler.jsonc): counts
 * per key at each Cloudflare location, approximately, without touching D1.
 */
export interface RateLimiter {
	limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface DirectoryOptions {
	db: SqlDatabase;
	/** Every outgoing request goes through this. */
	fetch: FetchFn;
	/** Unix milliseconds. */
	now: () => number;
	limits?: FetchLimits;
	/** Limits submissions per client; without it a D1 counter does. */
	submitLimiter?: RateLimiter;
	/** Limits searches per client; without it searches are not limited. */
	searchLimiter?: RateLimiter;
	/** Where operational alarms go (the Worker's log by default). */
	alarm?: (message: string) => void;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Submissions per client address (an IPv6 /64 counts as one) per hour, when no Rate Limiting binding is configured. */
export const SUBMISSIONS_PER_CLIENT = 20;
/**
 * Failed verifications per host per hour. Only failures count: a third
 * party cannot use up a live host's allowance, because its submissions
 * succeed and are not counted.
 */
export const FAILED_CHECKS_PER_HOST = 6;
/**
 * A listing verified this recently is returned as it is on submission,
 * without fetching again: bounds how often submissions make the directory
 * fetch a live host (at most once per this interval, plus failures).
 */
export const RECHECK_COOLDOWN_MS = 10 * 60 * 1000;
/**
 * Listings per registrable domain (not counting removed ones). A provider
 * rarely runs more than a few separate services on subdomains (`api.`,
 * `auth.`, a region or two); five leaves room for that while one domain
 * cannot fill a page of results with look-alike listings.
 */
export const MAX_LISTINGS_PER_DOMAIN = 5;
/**
 * New listings per client per day. Under a platform suffix such as
 * `pages.dev` every tenant is its own registrable domain, so the domain cap
 * does not bound one person with many tenants; this does, per address.
 */
export const NEW_LISTINGS_PER_CLIENT = 10;
/**
 * New listings per day across the directory. Reaching it raises an alarm
 * in the Worker's log and refuses further new listings until the day's
 * count falls; refreshes of existing listings go on.
 */
export const NEW_LISTINGS_PER_DAY = 500;

/** How long a verified listing waits for its next check. */
export const REFRESH_INTERVAL_MS = 6 * HOUR;
/**
 * The first retry of a failing listing; each further failure doubles the
 * wait, up to {@link REFRESH_INTERVAL_MS}.
 */
export const STALE_RETRY_MS = 30 * 60 * 1000;
/** A listing failing every check for this long is removed. */
export const REMOVE_AFTER_FAILING_MS = 7 * DAY;
/**
 * Checks claimed per Cron Trigger run. On Workers Paid an invocation may make
 * 1,000 D1 queries and 10,000 subrequests (developers.cloudflare.com/d1/
 * platform/limits/, /workers/platform/limits/). A check makes at most four
 * outgoing requests and one D1 batch, and a run needs a few queries of its
 * own, so 900 stays inside both.
 */
export const MAX_CHECKS_PER_RUN = 900;
/** Checks in flight at once: Workers allow six open connections per invocation. */
const CHECK_CONCURRENCY = 5;
/** A claimed check that never finished is due again after this. */
const CLAIM_MS = HOUR;
/** No new check starts after this much of a run (Cron Triggers get 15 minutes). */
const RUN_BUDGET_MS = 12 * 60 * 1000;

const MAX_SUBMISSION_BYTES = 4096;
const MAX_INTENT = 200;
const DEFAULT_RESULTS = 10;
const MAX_RESULTS = 50;
const DEFAULT_RECENT = 12;
const HISTORY_ENTRIES = 50;

const CORS = { "access-control-allow-origin": "*" };
const NO_STORE = { "cache-control": "no-store" };
const PUBLIC_CACHE = { "cache-control": "public, max-age=60" };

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
 * A search result: the provider's document fields, its origin as `url`, and
 * the directory's own record of it under `directory` (clients that only
 * know the document fields ignore it).
 */
function providerResult(listing: ListingSummary) {
	return {
		...listing.provider,
		url: listing.origin,
		directory: {
			host: listing.host,
			state: listing.state,
			listed_at: iso(listing.listedAt),
			verified_at: iso(listing.verifiedAt),
			checked_at: iso(listing.checkedAt),
		},
	};
}

/** The wait before the next check of a listing that has failed `failures` times in a row. */
export function retryDelay(failures: number): number {
	return Math.min(
		STALE_RETRY_MS * 2 ** Math.max(0, failures - 1),
		REFRESH_INTERVAL_MS,
	);
}

function windowStart(now: number, size: number): number {
	return now - (now % size);
}

function parseLimit(value: string | null, fallback: number): number {
	const requested = Number.parseInt(value ?? "", 10);
	return Number.isNaN(requested)
		? fallback
		: Math.min(Math.max(requested, 1), MAX_RESULTS);
}

/**
 * The directory's request handler and refresh job over the given storage,
 * outgoing `fetch` and clock.
 */
export function createDirectory(options: DirectoryOptions) {
	const { db } = options;
	const fetchOptions = {
		fetch: options.fetch,
		limits: options.limits ?? DEFAULT_LIMITS,
	};
	const alarm = options.alarm ?? ((message: string) => console.error(message));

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
			next_check_at: iso(listing.nextCheckAt),
			consecutive_failures: listing.failures,
			failing_since:
				listing.failingSince === null ? null : iso(listing.failingSince),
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

	function rateLimited(message: string, retryAfterSeconds: number): Response {
		return failure(429, "rate_limited", message, {
			"retry-after": String(Math.max(1, Math.ceil(retryAfterSeconds))),
		});
	}

	async function handleSearch(request: Request, url: URL): Promise<Response> {
		if (options.searchLimiter) {
			const { success } = await options.searchLimiter.limit({
				key: `search:${clientBucket(request.headers.get("cf-connecting-ip"))}`,
			});
			if (!success) {
				return failure(429, "rate_limited", "Too many searches; slow down.", {
					...CORS,
					"retry-after": "60",
				});
			}
		}
		const intent = url.searchParams.get("intent")?.trim() ?? "";
		if (intent === "" || intent.length > MAX_INTENT) {
			return failure(
				400,
				"invalid_request",
				`"intent" is required and at most ${MAX_INTENT} characters.`,
				CORS,
			);
		}
		const limit = parseLimit(url.searchParams.get("limit"), DEFAULT_RESULTS);
		const listings = await search(db, intent, limit);
		return json({ providers: listings.map(providerResult) }, 200, {
			...CORS,
			...PUBLIC_CACHE,
		});
	}

	async function handleRecent(url: URL): Promise<Response> {
		const limit = parseLimit(url.searchParams.get("limit"), DEFAULT_RECENT);
		const listings = await recentVerified(db, limit);
		return json({ providers: listings.map(providerResult) }, 200, {
			...CORS,
			...PUBLIC_CACHE,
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
			...PUBLIC_CACHE,
		});
	}

	/** Whether a client may submit now: the Rate Limiting binding if configured, else a D1 counter. */
	async function clientAllowed(client: string, now: number): Promise<boolean> {
		if (options.submitLimiter) {
			const { success } = await options.submitLimiter.limit({
				key: `submit:${client}`,
			});
			return success;
		}
		const count = await countHit(
			db,
			`client:${client}`,
			windowStart(now, HOUR),
		);
		return count <= SUBMISSIONS_PER_CLIENT;
	}

	/** Why a new listing may not be created now, or `null`. */
	async function refuseNewListing(
		host: string,
		client: string,
		now: number,
	): Promise<Response | null> {
		const domain = registrableDomain(host);
		if (domain === null) throw new Error(`${host} has no registrable domain.`);
		if (
			(await countDomainListings(db, domain, host)) >= MAX_LISTINGS_PER_DOMAIN
		) {
			return failure(
				409,
				"domain_limit",
				`${domain} already has ${MAX_LISTINGS_PER_DOMAIN} listings; a domain can have at most ${MAX_LISTINGS_PER_DOMAIN}.`,
			);
		}
		const dayStart = windowStart(now, DAY);
		if (
			(await readHits(db, `new:client:${client}`, dayStart)) >=
			NEW_LISTINGS_PER_CLIENT
		) {
			return rateLimited(
				`At most ${NEW_LISTINGS_PER_CLIENT} new listings a day from one address; refreshing existing listings is not limited by this.`,
				(dayStart + DAY - now) / 1000,
			);
		}
		const listedToday = await countListedSince(db, now - DAY);
		if (listedToday >= NEW_LISTINGS_PER_DAY) {
			alarm(
				`directory growth alarm: ${listedToday} listings created in the last 24 hours (limit ${NEW_LISTINGS_PER_DAY}); new listings are refused until the count falls`,
			);
			return failure(
				503,
				"not_accepting",
				"The directory is not accepting new listings right now; try again later.",
				{ "retry-after": "3600" },
			);
		}
		return null;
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
		const client = clientBucket(request.headers.get("cf-connecting-ip"));
		if (!(await clientAllowed(client, options.now()))) {
			return rateLimited("Too many submissions; try again later.", 3600);
		}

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
		const refused = refuseUrl(url);
		if (refused) return failure(400, "invalid_url", refused);
		if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
			return failure(
				400,
				"invalid_url",
				"Submit the origin only, such as https://service.example.",
			);
		}

		const host = url.hostname;
		const now = options.now();
		const failKey = `fail:host:${host}`;
		const hourStart = windowStart(now, HOUR);
		if ((await readHits(db, failKey, hourStart)) >= FAILED_CHECKS_PER_HOST) {
			return rateLimited(
				`${host} failed verification ${FAILED_CHECKS_PER_HOST} times in the last hour; fix the document and try again later.`,
				(hourStart + HOUR - now) / 1000,
			);
		}

		const existing = await getListing(db, host);
		if (
			existing?.state === "verified" &&
			now - existing.verifiedAt < RECHECK_COOLDOWN_MS
		) {
			return json(await listingDetail(existing), 200, NO_STORE);
		}
		if (!existing) {
			const refusedNew = await refuseNewListing(host, client, now);
			if (refusedNew) return refusedNew;
		}

		const result = await verifyOrigin(url.origin, fetchOptions);
		const finished = options.now();
		switch (result.kind) {
			case "failed":
				// A failed submission leaves an existing listing as it is; only the
				// scheduled re-check demotes listings.
				await countHit(db, failKey, hourStart);
				return failure(422, "verification_failed", result.message);
			case "opted_out":
				// The origin's own answer: an existing listing is removed now.
				if (existing && existing.state !== "removed") {
					await saveFailure(
						db,
						host,
						{
							state: "removed",
							failures: existing.failures,
							failingSince: existing.failingSince,
							nextCheckAt: existing.nextCheckAt,
							error: "The origin opted out with X-Robots-Tag.",
						},
						finished,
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
				if (!existing) {
					await countHit(db, `new:client:${client}`, windowStart(now, DAY));
				}
				await saveVerified(
					db,
					result.listing,
					{ now: finished, nextCheckAt: finished + REFRESH_INTERVAL_MS },
					changeEvents(existing, result.listing),
				);
				const saved = await getListing(db, host);
				if (!saved) throw new Error(`The listing on ${host} was not saved.`);
				return json(await listingDetail(saved), existing ? 200 : 201, NO_STORE);
			}
		}
	}

	/** Answers one request to the API. Everything else is static assets. */
	async function handle(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const { pathname } = url;
		const method = request.method;

		if (pathname === "/healthz") {
			if (method !== "GET") return methodNotAllowed("GET");
			return new Response("ok", {
				headers: { "content-type": "text/plain; charset=utf-8", ...NO_STORE },
			});
		}
		if (pathname === "/api/search") {
			if (method === "OPTIONS") return preflight();
			if (method !== "GET") return methodNotAllowed("GET", CORS);
			return handleSearch(request, url);
		}
		if (pathname === "/api/providers") {
			if (method === "POST") return handleSubmission(request);
			if (method === "GET") return handleRecent(url);
			return methodNotAllowed("GET, POST");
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

	/** Checks one claimed listing and records the outcome. */
	async function check(listing: Listing): Promise<void> {
		const result = await verifyOrigin(listing.origin, fetchOptions);
		const now = options.now();
		let error: string;
		if (result.kind === "verified") {
			if (result.listing.provider.issuer === listing.provider.issuer) {
				await saveVerified(
					db,
					result.listing,
					{ now, nextCheckAt: now + REFRESH_INTERVAL_MS },
					changeEvents(listing, result.listing),
				);
				return;
			}
			error = `The issuer changed from ${listing.provider.issuer} to ${result.listing.provider.issuer}; submit the origin again to accept it.`;
		} else if (result.kind === "opted_out") {
			await saveFailure(
				db,
				listing.host,
				{
					state: "removed",
					failures: listing.failures,
					failingSince: listing.failingSince,
					nextCheckAt: now,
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
			return;
		} else {
			error = result.message;
		}
		const failures = listing.failures + 1;
		const failingSince = listing.failingSince ?? now;
		const state =
			now - failingSince >= REMOVE_AFTER_FAILING_MS ? "removed" : "stale";
		await saveFailure(
			db,
			listing.host,
			{
				state,
				failures,
				failingSince,
				nextCheckAt: now + retryDelay(failures),
				error,
			},
			now,
			state === listing.state ? [] : [{ kind: state, detail: { error } }],
		);
	}

	/**
	 * Re-checks every due listing, up to {@link MAX_CHECKS_PER_RUN}, oldest
	 * first, {@link CHECK_CONCURRENCY} at a time. Each listing is claimed
	 * before it is checked (see `claimDue`), so a run that is cut short does
	 * not keep retrying the same listing first.
	 *
	 * A failed check, or a document whose `issuer` changed, makes the listing
	 * `stale` (out of search, re-checked after {@link retryDelay}); a listing
	 * that has failed every check for {@link REMOVE_AFTER_FAILING_MS} becomes
	 * `removed`. An opt-out removes it at once. A successful check makes it
	 * `verified` again.
	 */
	async function refresh(): Promise<{ checked: number }> {
		const started = options.now();
		const due = await claimDue(
			db,
			{ now: started, claimUntil: started + CLAIM_MS },
			MAX_CHECKS_PER_RUN,
		);
		// RETURNING gives no order; check the longest-unchecked first.
		due.sort(
			(a, b) =>
				a.checkedAt - b.checkedAt ||
				(a.host < b.host ? -1 : a.host > b.host ? 1 : 0),
		);
		let next = 0;
		let checked = 0;
		async function worker(): Promise<void> {
			for (;;) {
				if (options.now() - started > RUN_BUDGET_MS) return;
				const listing = due[next++];
				if (!listing) return;
				try {
					await check(listing);
					checked++;
				} catch (error) {
					// One failing check (a D1 error, say) must not end the run: the
					// listing stays claimed and is tried again when its claim ends.
					alarm(
						`directory refresh: the check of ${listing.host} failed: ${error instanceof Error ? error.message : String(error)}`,
					);
				}
			}
		}
		await Promise.all(
			Array.from({ length: CHECK_CONCURRENCY }, () => worker()),
		);
		await pruneRateLimits(db, started - 2 * DAY);
		return { checked };
	}

	return { handle, refresh };
}
