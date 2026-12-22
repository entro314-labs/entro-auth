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
	countNetworkListings,
	getListing,
	listEvents,
	listKeySets,
	pruneRateLimits,
	recentVerified,
	release,
	reserve,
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

/** The part of the Workers Cache API (`caches.default`) the directory uses. */
export interface EdgeCache {
	match(request: Request): Promise<Response | undefined>;
	put(request: Request, response: Response): Promise<void>;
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
	/** Limits reads (search, the recent list, a listing) per client; without it reads are not limited. */
	searchLimiter?: RateLimiter;
	/**
	 * The network a request comes from: on Workers its autonomous system
	 * number (`request.cf.asn`), which the client cannot set. `null` when
	 * unknown (local development), which skips the per-network cap.
	 */
	networkOf?: (request: Request) => string | null;
	/** Caches successful reads at the edge; without it nothing is cached by the Worker. */
	edgeCache?: EdgeCache;
	/** Keeps work going after the response (`ctx.waitUntil`); without it the work is awaited. */
	waitUntil?: (promise: Promise<unknown>) => void;
	/** Where operational alarms and errors go (the Worker's log by default). */
	alarm?: (message: string) => void;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Submissions per client address (an IPv6 /64 counts as one) per hour, when no Rate Limiting binding is configured. */
export const SUBMISSIONS_PER_CLIENT = 20;
/**
 * The window of the `SUBMIT_LIMITER` Rate Limiting binding, in seconds. Keep
 * it equal to that binding's `period` in `wrangler.jsonc`.
 */
const SUBMIT_LIMITER_PERIOD_SECONDS = 60;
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
 * New listings per day from one address block: an IPv4 /24 or an IPv6
 * /48, the blocks one customer usually gets. Bounds what one actor with
 * many addresses can add before the per-network and global caps.
 */
export const NEW_LISTINGS_PER_BLOCK = 20;
/**
 * New listings per day from one network (autonomous system), applied only
 * once the day's total is under pressure (see
 * {@link NETWORK_CAP_FROM_DAILY_TOTAL}). Ten networks' worth reach the
 * daily total, so one actor cannot use it up and stop new listings for
 * everyone.
 */
export const NEW_LISTINGS_PER_NETWORK = 50;
/**
 * The day's total (half of {@link NEW_LISTINGS_PER_DAY}) from which the
 * per-network cap applies. Below it the total is far from being used up,
 * and a cap would only stop everyone on a large cloud or carrier because one
 * customer there listed 50; above it, what is left is shared out.
 */
export const NETWORK_CAP_FROM_DAILY_TOTAL = 250;
/**
 * How long a removed listing still guards its host: for 90 days after the
 * removal, a listing of the host must name the issuer the removed one had.
 * 90 days outlasts the cycle in which a lapsed gTLD domain can pass to
 * someone else (up to 45 days of auto-renew grace, 30 of redemption, 5 of
 * pending delete), and more than ten times the 7 days of failed checks
 * after which a listing is removed, so opting out, or letting checks fail,
 * is no quicker a way to a new issuer than waiting. It is not forever,
 * because hosts do change hands for good; a listing made after the guard
 * still shows its keys and connection details as changed against the
 * removed one.
 */
export const REMOVED_GUARD_MS = 90 * DAY;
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
 * Checks per Cron Trigger run. On Workers Paid an invocation may make 1,000
 * D1 queries and 10,000 subrequests (developers.cloudflare.com/d1/platform/
 * limits/, /workers/platform/limits/). A check reads its listing (one query)
 * and saves the result in one batch (one query) and makes at most three
 * outgoing requests; a run adds one claim per round and one prune. 400
 * checks are about 820 queries and at most 1,200 subrequests.
 */
export const MAX_CHECKS_PER_RUN = 400;
/** Checks in flight at once: Workers allow six open connections per invocation. */
const CHECK_CONCURRENCY = 5;
/** Listings claimed per round; a round is checked before the next is claimed. */
const CLAIM_BATCH = 20;
/** A claimed listing whose run died is due again after this. */
const CLAIM_MS = 15 * 60 * 1000;
/** No round starts once less than its worst case is left of this (Cron Triggers get 15 minutes of wall time). */
const RUN_BUDGET_MS = 12 * 60 * 1000;

const MAX_SUBMISSION_BYTES = 4096;
const MAX_INTENT = 200;
const DEFAULT_RESULTS = 10;
const MAX_RESULTS = 50;
const DEFAULT_RECENT = 12;

const CORS = { "access-control-allow-origin": "*" };
const NO_STORE = { "cache-control": "no-store" };
/**
 * Reads are public and the same for everyone (CORS is `*`, no cookies), so
 * the edge keeps them for a minute; browsers do not keep them. A change or
 * a removal therefore reaches readers within 60 seconds. Errors and
 * rate-limit answers are `no-store` and never cached.
 */
const PUBLIC_CACHE = { "cache-control": "public, s-maxage=60" };
/**
 * What a client is told about a successful read: do not keep it. The edge
 * copy carries {@link PUBLIC_CACHE}, and Cloudflare's cache rewrites the
 * copy it hands back with the zone's Browser Cache TTL (hours), which would
 * let a browser show a removed listing long after the edge dropped it.
 */
const CLIENT_CACHE = "public, max-age=0, must-revalidate";

/** A successful read as the client gets it: the same answer, not to be kept. */
function forClient(response: Response): Response {
	const headers = new Headers(response.headers);
	headers.set("cache-control", CLIENT_CACHE);
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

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
	// An IPv4 address carried in IPv6 (::ffff:a.b.c.d) is that IPv4 address.
	const dotted = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(address);
	const hex = dotted
		? `${dotted[1]}${((Number(dotted[2]) << 8) | Number(dotted[3])).toString(16)}:${((Number(dotted[4]) << 8) | Number(dotted[5])).toString(16)}`
		: address;
	const [head = "", tail] = hex.toLowerCase().split("::");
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
	const values = groups.map((group) => Number.parseInt(group, 16) || 0);
	if (
		values.length === 8 &&
		values.slice(0, 5).every((v) => v === 0) &&
		values[5] === 0xffff
	) {
		const [high = 0, low = 0] = values.slice(6);
		return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
	}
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
	const listed: ListingEvent = {
		kind: "listed",
		detail: {
			issuer: next.provider.issuer,
			discovery_url: next.discoveryUrl,
			jwk_thumbprints: next.jwkThumbprints,
		},
	};
	if (!previous) return [listed];
	const events: ListingEvent[] = [];
	// A removed listing comes back as a new one, compared with what it was.
	if (previous.state === "removed") events.push(listed);
	else if (previous.state !== "verified") {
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
			keys_changed_at:
				listing.keysChangedAt === null ? null : iso(listing.keysChangedAt),
			document_changed_at:
				listing.documentChangedAt === null
					? null
					: iso(listing.documentChangedAt),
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

/**
 * The address block a client address belongs to, for the per-block cap:
 * the /24 of an IPv4 address, the /48 of an IPv6 one (from its /64 bucket).
 */
export function addressBlock(client: string): string {
	if (client.endsWith("::/64")) {
		return `${client.split(":").slice(0, 3).join(":")}::/48`;
	}
	const octets = client.split(".");
	return octets.length === 4 ? `${octets.slice(0, 3).join(".")}.0/24` : client;
}

/**
 * The network to count a request against when Cloudflare gives no
 * autonomous system: the IPv4 /16 or IPv6 /32 around the client, about the
 * size a network operator holds, so a missing ASN never skips the cap.
 */
export function addressNetwork(client: string): string {
	if (client.endsWith("::/64")) {
		return `${client.split(":").slice(0, 2).join(":")}::/32`;
	}
	const octets = client.split(".");
	return octets.length === 4
		? `${octets.slice(0, 2).join(".")}.0.0/16`
		: client;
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
	const later = (work: Promise<unknown>) =>
		options.waitUntil ? options.waitUntil(work) : work;

	async function listingDetail(listing: Listing) {
		const history = await listEvents(db, listing.host);
		const keySets = await listKeySets(db, listing.host);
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
			key_sets: keySets.map((set) => ({
				thumbprints: set.thumbprints,
				first_seen: iso(set.firstSeen),
				last_seen: iso(set.lastSeen),
			})),
			history: history.map((event) => ({
				at: iso(event.at),
				kind: event.kind,
				detail: event.detail,
			})),
		};
	}

	function rateLimited(
		message: string,
		retryAfterSeconds: number,
		headers: Record<string, string> = {},
	): Response {
		return failure(429, "rate_limited", message, {
			"retry-after": String(Math.max(1, Math.ceil(retryAfterSeconds))),
			...headers,
		});
	}

	/** A refusal when the client has read too much, or `null`. */
	async function readLimited(request: Request): Promise<Response | null> {
		if (!options.searchLimiter) return null;
		const { success } = await options.searchLimiter.limit({
			key: `search:${clientBucket(request.headers.get("cf-connecting-ip"))}`,
		});
		return success
			? null
			: rateLimited("Too many requests; slow down.", 60, CORS);
	}

	/**
	 * Answers a read from the edge cache when it can; otherwise rate-limits,
	 * answers, and keeps a successful answer for the next reader. Only 200
	 * answers are kept, so errors and refusals never are.
	 */
	async function cachedRead(
		request: Request,
		answer: () => Promise<Response>,
	): Promise<Response> {
		const cached = await options.edgeCache?.match(request);
		if (cached) return forClient(cached);
		const limited = await readLimited(request);
		if (limited) return limited;
		const response = await answer();
		if (response.status !== 200) return response;
		if (options.edgeCache) {
			await later(options.edgeCache.put(request, response.clone()));
		}
		return forClient(response);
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
	/**
	 * Counts a submission against its client. Answers `null` when it may go
	 * on, otherwise the seconds until the limit that refused it lets the
	 * client in again: the binding's one-minute window, or the rest of the
	 * hour the D1 count covers.
	 */
	async function clientRetryAfter(
		client: string,
		now: number,
	): Promise<number | null> {
		if (options.submitLimiter) {
			const { success } = await options.submitLimiter.limit({
				key: `submit:${client}`,
			});
			return success ? null : SUBMIT_LIMITER_PERIOD_SECONDS;
		}
		const hour = windowStart(now, HOUR);
		const count = await countHit(db, `client:${client}`, hour);
		if (count <= SUBMISSIONS_PER_CLIENT) return null;
		return Math.max(1, Math.ceil((hour + HOUR - now) / 1000));
	}

	/** Units of allowance a submission took, to give back if it lists nothing. */
	type Reservation = { key: string; windowStart: number }[];

	/** Gives back what a submission took, once. */
	async function releaseAll(reserved: Reservation): Promise<void> {
		const taken = reserved.splice(0);
		for (const unit of taken) await release(db, unit.key, unit.windowStart);
	}

	/**
	 * Takes, before the verification starts, one new listing from each daily
	 * allowance the submission counts against: the address, its block (an
	 * IPv4 /24 or IPv6 /48) and its network (the autonomous system, or the
	 * IPv4 /16 or IPv6 /32 when there is none). Each is taken with
	 * {@link reserve}, so concurrent submissions cannot together pass a cap;
	 * the network's count is kept always but capped only once the day's
	 * total is under pressure. The per-domain and daily totals, and the
	 * network's cap under pressure, are checked here for an early answer and
	 * again, atomically, when the listing is inserted (so submissions that
	 * started before the day's total reached the threshold are held to it
	 * too). Returns the refusal, or what was taken and the network's key.
	 */
	async function reserveNewListing(
		host: string,
		client: string,
		network: string | null,
		now: number,
	): Promise<
		{ refusal: Response } | { reserved: Reservation; networkKey: string }
	> {
		const domain = registrableDomain(host);
		if (domain === null) throw new Error(`${host} has no registrable domain.`);
		if (
			(await countDomainListings(db, domain, host)) >= MAX_LISTINGS_PER_DOMAIN
		) {
			return { refusal: domainLimit(domain) };
		}
		const listedToday = await countListedSince(db, now - DAY);
		if (listedToday >= NEW_LISTINGS_PER_DAY) {
			return { refusal: notAccepting(listedToday) };
		}
		const underPressure = listedToday >= NETWORK_CAP_FROM_DAILY_TOTAL;
		const dayStart = windowStart(now, DAY);
		const networkKey = `new:network:${network ?? addressNetwork(client)}`;
		const buckets = [
			{
				key: `new:client:${client}`,
				cap: NEW_LISTINGS_PER_CLIENT,
				what: "one address",
			},
			{
				key: `new:block:${addressBlock(client)}`,
				cap: NEW_LISTINGS_PER_BLOCK,
				what: "one address block (an IPv4 /24 or IPv6 /48)",
			},
			{
				key: networkKey,
				cap: underPressure ? NEW_LISTINGS_PER_NETWORK : Number.MAX_SAFE_INTEGER,
				what: "one network while many new listings are coming in",
			},
		];
		const reserved: Reservation = [];
		for (const bucket of buckets) {
			if (!(await reserve(db, bucket.key, dayStart, bucket.cap))) {
				await releaseAll(reserved);
				if (bucket.key === networkKey) {
					return { refusal: await networkLimited(networkKey, now) };
				}
				return {
					refusal: rateLimited(
						`At most ${bucket.cap} new listings a day from ${bucket.what}; refreshing existing listings is not limited by this.`,
						(dayStart + DAY - now) / 1000,
					),
				};
			}
			reserved.push({ key: bucket.key, windowStart: dayStart });
		}
		return { reserved, networkKey };
	}

	/**
	 * The refusal when a network's allowance is used up under pressure. The
	 * count includes reservations of checks still in progress; when settled
	 * listings alone do not fill it, those checks end within one
	 * verification deadline and may give their reservations back, so the
	 * answer says to retry then rather than the next day.
	 */
	async function networkLimited(
		networkKey: string,
		now: number,
	): Promise<Response> {
		const dayStart = windowStart(now, DAY);
		const settled = await countNetworkListings(db, networkKey, dayStart);
		if (settled < NEW_LISTINGS_PER_NETWORK) {
			return rateLimited(
				`At most ${NEW_LISTINGS_PER_NETWORK} new listings a day from one network while many new listings are coming in, and checks in progress from this network hold the rest of today's allowance; try again in a moment.`,
				Math.ceil(fetchOptions.limits.totalMs / 1000),
			);
		}
		return rateLimited(
			`At most ${NEW_LISTINGS_PER_NETWORK} new listings a day from one network while many new listings are coming in; refreshing existing listings is not limited by this.`,
			(dayStart + DAY - now) / 1000,
		);
	}

	function domainLimit(domain: string): Response {
		return failure(
			409,
			"domain_limit",
			`${domain} already has ${MAX_LISTINGS_PER_DOMAIN} listings; a domain can have at most ${MAX_LISTINGS_PER_DOMAIN}.`,
		);
	}

	function notAccepting(listedToday: number): Response {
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

	/**
	 * Records a failed check of an existing listing: `stale` at once, `removed`
	 * after {@link REMOVE_AFTER_FAILING_MS} of failures, the next check after
	 * {@link retryDelay}.
	 */
	/**
	 * Records a failed check of `listing` as it was read before the check;
	 * nothing is written when the listing changed meanwhile.
	 */
	async function recordFailure(listing: Listing, error: string, now: number) {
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
			listing.writeId,
		);
	}

	/**
	 * Removes a listing the origin opted out of, whatever was read before:
	 * the origin's own answer, never undone by a check that started earlier.
	 */
	async function recordOptOut(
		host: string,
		discoveryUrl: string,
		now: number,
	): Promise<void> {
		await saveFailure(
			db,
			host,
			{
				state: "removed",
				failures: 0,
				failingSince: null,
				nextCheckAt: now,
				error: "The origin opted out with X-Robots-Tag.",
			},
			now,
			[{ kind: "opted_out", detail: { discovery_url: discoveryUrl } }],
			null,
		);
	}

	/**
	 * Why a listing cannot take the issuer a verified document names. The
	 * issuer is what agents trust a listing for, so a new one is never
	 * accepted on anyone's say-so: the listing keeps the issuer it was
	 * verified with, goes `stale` while the origin serves another, and is
	 * removed after 7 days of that; a new listing of the host may name the
	 * new issuer once the removed one stops guarding it
	 * ({@link REMOVED_GUARD_MS}).
	 */
	function issuerChanged(listing: Listing, issuer: string): string {
		return `The document names the issuer ${issuer}; this host is listed with ${listing.provider.issuer}. A listing keeps the issuer it was verified with. If the change is intended, keep serving the new document: the listing is removed after 7 days of failed checks, and the host can be listed with the new issuer 90 days after that.`;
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
		const network = options.networkOf?.(request) ?? null;
		const retryAfter = await clientRetryAfter(client, options.now());
		if (retryAfter !== null) {
			return rateLimited("Too many submissions; try again later.", retryAfter);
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
		const stored = await getListing(db, host);
		if (
			stored?.state === "verified" &&
			now - stored.verifiedAt < RECHECK_COOLDOWN_MS
		) {
			return json(await listingDetail(stored), 200, NO_STORE);
		}

		// Every fetch of the host takes one of its hourly allowance before it
		// starts, and gives it back unless the check failed: so failures are
		// counted, and concurrent submissions cannot pass the limit together.
		const failKey = `fail:host:${host}`;
		const hourStart = windowStart(now, HOUR);
		if (!(await reserve(db, failKey, hourStart, FAILED_CHECKS_PER_HOST))) {
			return rateLimited(
				`${FAILED_CHECKS_PER_HOST} checks of ${host} failed or are in progress this hour; fix the document and try again later.`,
				(hourStart + HOUR - now) / 1000,
			);
		}
		let failed = false;

		// A removed listing comes back under the rules for a new one.
		const existing = stored?.state === "removed" ? null : stored;
		let reserved: Reservation = [];
		let networkKey = "";
		// What was reserved is given back, once, unless a listing was made:
		// on a refusal, a failed check, or an error.
		let kept = false;
		try {
			if (!existing) {
				const reservation = await reserveNewListing(host, client, network, now);
				if ("refusal" in reservation) return reservation.refusal;
				reserved = reservation.reserved;
				networkKey = reservation.networkKey;
			}
			const result = await verifyOrigin(url.origin, fetchOptions);
			const finished = options.now();
			switch (result.kind) {
				case "failed":
					// A failed submission leaves an existing listing as it is; only the
					// scheduled re-check demotes listings.
					failed = true;
					return failure(422, "verification_failed", result.message);
				case "opted_out":
					// The origin's own answer: a listing is removed now, whatever
					// was read before the check.
					await recordOptOut(host, result.discoveryUrl, finished);
					return failure(
						422,
						"opted_out",
						`${result.discoveryUrl} is served with X-Robots-Tag: noindex, so the origin is not listed.`,
					);
				case "verified": {
					const issuer = result.listing.provider.issuer;
					// The same rule as a scheduled check: a new issuer is not accepted
					// on anyone's say-so.
					if (existing && issuer !== existing.provider.issuer) {
						const message = issuerChanged(existing, issuer);
						failed = true;
						await recordFailure(existing, message, finished);
						return failure(422, "issuer_changed", message);
					}
					// A removed listing keeps guarding its host for a while.
					// A removed row with no removal time (none is written so) guards
					// as if just removed.
					const removedAt = stored?.removedAt ?? finished;
					if (
						stored?.state === "removed" &&
						issuer !== stored.provider.issuer &&
						finished - removedAt < REMOVED_GUARD_MS
					) {
						failed = true;
						const from = new Date(removedAt + REMOVED_GUARD_MS)
							.toISOString()
							.slice(0, 10);
						return failure(
							422,
							"issuer_changed",
							`The document names the issuer ${issuer}; this host was listed with ${stored.provider.issuer}. A listing of this host can name a different issuer from ${from}, 90 days after the last one was removed.`,
						);
					}
					const saved = await saveVerified(
						db,
						result.listing,
						{ now: finished, nextCheckAt: finished + REFRESH_INTERVAL_MS },
						changeEvents(stored, result.listing),
						stored?.writeId ?? null,
						existing
							? undefined
							: {
									perDomain: MAX_LISTINGS_PER_DOMAIN,
									perDay: NEW_LISTINGS_PER_DAY,
									perNetwork: {
										key: networkKey,
										windowStart: windowStart(now, DAY),
										cap: NEW_LISTINGS_PER_NETWORK,
										from: NETWORK_CAP_FROM_DAILY_TOTAL,
									},
								},
					);
					kept = saved;
					if (!saved) {
						const current = await getListing(db, host);
						if ((current?.writeId ?? null) !== (stored?.writeId ?? null)) {
							return failure(
								409,
								"changed_during_check",
								`The listing on ${host} changed while it was being checked (another check, a removal or an opt-out finished first); submit again to check it as it is now.`,
							);
						}
						const domain = registrableDomain(host) ?? host;
						if (
							(await countDomainListings(db, domain, host)) >=
							MAX_LISTINGS_PER_DOMAIN
						) {
							return domainLimit(domain);
						}
						const listedToday = await countListedSince(db, finished - DAY);
						return listedToday >= NEW_LISTINGS_PER_DAY
							? notAccepting(listedToday)
							: await networkLimited(networkKey, now);
					}
					const listing = await getListing(db, host);
					if (!listing)
						throw new Error(`The listing on ${host} was not saved.`);
					return json(
						await listingDetail(listing),
						existing ? 200 : 201,
						NO_STORE,
					);
				}
			}
		} finally {
			if (!kept) await releaseAll(reserved);
			if (!failed) await release(db, failKey, hourStart);
		}
	}

	async function route(request: Request): Promise<Response> {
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
			return cachedRead(request, () => handleSearch(url));
		}
		if (pathname === "/api/providers") {
			if (method === "POST") return handleSubmission(request);
			if (method === "GET") return cachedRead(request, () => handleRecent(url));
			return methodNotAllowed("GET, POST");
		}
		if (pathname.startsWith("/api/providers/")) {
			const segment = pathname.slice("/api/providers/".length);
			if (method === "OPTIONS") return preflight();
			if (method !== "GET") return methodNotAllowed("GET", CORS);
			if (segment.includes("/")) {
				return failure(404, "not_found", "No listing on that host.", CORS);
			}
			return cachedRead(request, () => handleListing(segment));
		}
		return failure(404, "not_found", "Not found.");
	}

	/**
	 * Answers one request to the API (everything else is static assets). A
	 * failure inside (a D1 error, say) is logged and answered in the API's
	 * own JSON shape, with CORS, and without internals.
	 */
	async function handle(request: Request): Promise<Response> {
		try {
			return await route(request);
		} catch (error) {
			alarm(
				`directory error on ${request.method} ${new URL(request.url).pathname}: ${error instanceof Error ? error.message : String(error)}`,
			);
			return failure(
				500,
				"internal",
				"The directory could not answer just now; try again.",
				CORS,
			);
		}
	}

	/** Checks one claimed listing, read as the check starts, and records the outcome. */
	async function check(host: string): Promise<void> {
		const listing = await getListing(db, host);
		if (!listing || listing.state === "removed") return;
		const result = await verifyOrigin(listing.origin, fetchOptions);
		const now = options.now();
		if (result.kind === "verified") {
			if (result.listing.provider.issuer === listing.provider.issuer) {
				// Saved only when the listing is still as read: a check that ends
				// after an opt-out or another check does not undo it.
				await saveVerified(
					db,
					result.listing,
					{ now, nextCheckAt: now + REFRESH_INTERVAL_MS },
					changeEvents(listing, result.listing),
					listing.writeId,
				);
				return;
			}
			await recordFailure(
				listing,
				issuerChanged(listing, result.listing.provider.issuer),
				now,
			);
			return;
		}
		if (result.kind === "opted_out") {
			await recordOptOut(listing.host, result.discoveryUrl, now);
			return;
		}
		await recordFailure(listing, result.message, now);
	}

	/**
	 * Re-checks due listings, the longest-unchecked first, in rounds: claim
	 * {@link CLAIM_BATCH} listings, check them {@link CHECK_CONCURRENCY} at a
	 * time, repeat. A round starts only while its worst case (every check
	 * running to the whole-check deadline) still fits in
	 * {@link RUN_BUDGET_MS}, and the run stops at {@link MAX_CHECKS_PER_RUN},
	 * so nothing is claimed that the run cannot check. A check that throws is
	 * logged and does not end the run.
	 *
	 * A failed check, or a document whose `issuer` changed, makes the listing
	 * `stale` (out of search, re-checked after {@link retryDelay}); a listing
	 * that has failed every check for {@link REMOVE_AFTER_FAILING_MS} becomes
	 * `removed`. An opt-out removes it at once. A successful check makes it
	 * `verified` again.
	 */
	async function refresh(): Promise<{ checked: number }> {
		const started = options.now();
		const roundWorstCase =
			Math.ceil(CLAIM_BATCH / CHECK_CONCURRENCY) * fetchOptions.limits.totalMs;
		let claimed = 0;
		let checked = 0;
		while (
			claimed < MAX_CHECKS_PER_RUN &&
			options.now() - started + roundWorstCase <= RUN_BUDGET_MS
		) {
			const now = options.now();
			const hosts = await claimDue(
				db,
				{ now, claimUntil: now + CLAIM_MS },
				Math.min(CLAIM_BATCH, MAX_CHECKS_PER_RUN - claimed),
			);
			if (hosts.length === 0) break;
			let next = 0;
			const worker = async () => {
				for (;;) {
					const host = hosts[next++];
					if (host === undefined) return;
					try {
						await check(host);
						checked++;
					} catch (error) {
						// The listing stays claimed and is tried again when its claim ends.
						alarm(
							`directory refresh: the check of ${host} failed: ${error instanceof Error ? error.message : String(error)}`,
						);
					}
				}
			};
			await Promise.all(
				Array.from({ length: CHECK_CONCURRENCY }, () => worker()),
			);
			claimed += hosts.length;
		}
		await pruneRateLimits(db, started - 2 * DAY);
		return { checked };
	}

	return { handle, refresh };
}
