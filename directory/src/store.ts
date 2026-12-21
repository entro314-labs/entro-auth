import type { CapabilitySummary, ProviderDocument } from "./document";
import { cleanText } from "./document";
import { registrableDomain } from "./hosts";
import { significantWords, wordsOf } from "./words";

/** A value bound to a statement parameter. */
export type SqlValue = string | number | null;
/** A result row; columns are checked by the readers below. */
export type SqlRow = Record<string, unknown>;

/** The part of a D1 prepared statement this Worker uses. */
export interface SqlStatement {
	bind(...values: SqlValue[]): SqlStatement;
	first(): Promise<SqlRow | null>;
	all(): Promise<{ results: SqlRow[] }>;
	run(): Promise<unknown>;
}

/**
 * The part of the D1 API this Worker uses. A `D1Database` binding provides
 * it; the tests provide it over an in-memory SQLite database that enforces
 * D1's documented limits.
 */
export interface SqlDatabase {
	prepare(query: string): SqlStatement;
	/** Runs the statements in order, in one transaction; one result per statement. */
	batch(statements: SqlStatement[]): Promise<{ results: SqlRow[] }[]>;
}

export type ListingState = "verified" | "stale" | "removed";

export type EventKind =
	| "listed"
	| "restored"
	| "document_changed"
	| "keys_changed"
	| "stale"
	| "removed"
	| "opted_out";

export interface ListingEvent {
	kind: EventKind;
	detail: JsonValue | null;
}

type JsonValue =
	| string
	| number
	| boolean
	| null
	| JsonValue[]
	| { [key: string]: JsonValue };

/** What search and the recent list return for a listing. Times are Unix milliseconds. */
export interface ListingSummary {
	host: string;
	origin: string;
	state: ListingState;
	provider: ProviderDocument;
	listedAt: number;
	verifiedAt: number;
	checkedAt: number;
	/** When the key thumbprints last changed; `null`: not since it was listed. */
	keysChangedAt: number | null;
	/**
	 * When a field that tells an agent where or how to connect last changed
	 * (see `CONNECTION_FIELDS`); `null`: not since it was listed.
	 */
	documentChangedAt: number | null;
}

/** A stored listing. */
export interface Listing extends ListingSummary {
	discoveryUrl: string;
	jwkThumbprints: string[];
	capabilities: CapabilitySummary[];
	nextCheckAt: number;
	failures: number;
	failingSince: number | null;
	lastError: string | null;
	/** When it was removed; `null` unless its state is `removed`. */
	removedAt: number | null;
	/** Changes on every write of the listing's state; see {@link saveVerified}. */
	writeId: string;
}

/** The longest `last_error` kept. */
const MAX_ERROR = 500;

function text(row: SqlRow, column: string): string {
	const value = row[column];
	if (typeof value !== "string") {
		throw new Error(`Column "${column}" is not text.`);
	}
	return value;
}

function optionalText(row: SqlRow, column: string): string | null {
	const value = row[column];
	return value === null || value === undefined ? null : text(row, column);
}

function integer(row: SqlRow, column: string): number {
	const value = row[column];
	if (typeof value !== "number" || !Number.isInteger(value)) {
		throw new Error(`Column "${column}" is not an integer.`);
	}
	return value;
}

function optionalInteger(row: SqlRow, column: string): number | null {
	const value = row[column];
	return value === null || value === undefined ? null : integer(row, column);
}

function stringArray(row: SqlRow, column: string): string[] {
	const value: unknown = JSON.parse(text(row, column));
	if (
		!Array.isArray(value) ||
		!value.every((item) => typeof item === "string")
	) {
		throw new Error(`Column "${column}" is not a JSON array of strings.`);
	}
	return value.map(String);
}

function stringRecord(row: SqlRow, column: string): Record<string, string> {
	const value: unknown = JSON.parse(text(row, column));
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		throw new Error(`Column "${column}" is not a JSON object.`);
	}
	const record: Record<string, string> = {};
	for (const [key, item] of Object.entries(value)) {
		if (typeof item !== "string") {
			throw new Error(`Column "${column}" holds a value that is not a string.`);
		}
		record[key] = item;
	}
	return record;
}

function capabilityList(row: SqlRow, column: string): CapabilitySummary[] {
	const value: unknown = JSON.parse(text(row, column));
	if (!Array.isArray(value)) {
		throw new Error(`Column "${column}" is not a JSON array.`);
	}
	return value.map((item: unknown) => {
		if (typeof item !== "object" || item === null) {
			throw new Error(
				`Column "${column}" holds an entry that is not an object.`,
			);
		}
		const entry: SqlRow = { ...item };
		return {
			name: text(entry, "name"),
			description: text(entry, "description"),
		};
	});
}

function listingState(row: SqlRow): ListingState {
	const state = text(row, "state");
	if (state === "verified" || state === "stale" || state === "removed") {
		return state;
	}
	throw new Error(`Unknown listing state "${state}".`);
}

/** The columns {@link readSummary} reads: what search and the recent list select. */
const SUMMARY_COLUMNS = `host, origin, state, version, provider_name, description, issuer,
	algorithms, modes, approval_methods, endpoints, jwks_uri, listed_at, verified_at, checked_at,
	keys_changed_at, document_changed_at`;

function readSummary(row: SqlRow): ListingSummary {
	const provider: ProviderDocument = {
		version: text(row, "version"),
		provider_name: text(row, "provider_name"),
		description: text(row, "description"),
		issuer: text(row, "issuer"),
		algorithms: stringArray(row, "algorithms"),
		modes: stringArray(row, "modes"),
		approval_methods: stringArray(row, "approval_methods"),
		endpoints: stringRecord(row, "endpoints"),
	};
	const jwksUri = optionalText(row, "jwks_uri");
	if (jwksUri !== null) provider.jwks_uri = jwksUri;
	return {
		host: text(row, "host"),
		origin: text(row, "origin"),
		state: listingState(row),
		provider,
		listedAt: integer(row, "listed_at"),
		verifiedAt: integer(row, "verified_at"),
		checkedAt: integer(row, "checked_at"),
		keysChangedAt: optionalInteger(row, "keys_changed_at"),
		documentChangedAt: optionalInteger(row, "document_changed_at"),
	};
}

function readListing(row: SqlRow): Listing {
	return {
		...readSummary(row),
		discoveryUrl: text(row, "discovery_url"),
		jwkThumbprints: stringArray(row, "jwk_thumbprints"),
		capabilities: capabilityList(row, "capabilities"),
		nextCheckAt: integer(row, "next_check_at"),
		failures: integer(row, "failures"),
		failingSince: optionalInteger(row, "failing_since"),
		lastError: optionalText(row, "last_error"),
		removedAt: optionalInteger(row, "removed_at"),
		writeId: text(row, "write_id"),
	};
}

/** Events kept per host; older ones are dropped as new ones arrive. */
const MAX_EVENTS = 50;
/** How far back an event may be merged into an earlier one of its kind. */
const COALESCE_MS = 24 * 60 * 60 * 1000;
/** Kinds that repeat and are merged; `listed`, `removed` and `opted_out` always get their own row. */
const MERGED_KINDS = new Set<EventKind>([
	"document_changed",
	"keys_changed",
	"stale",
	"restored",
]);

/**
 * The statements that record events and keep the history bounded, run in
 * the same batch as the change they describe (no extra round trip).
 *
 * A change, a failure or a recovery is merged into the latest event of its
 * kind from the last 24 hours, whatever happened in between: that event
 * takes the new time and detail, counts `repeats`, and keeps `first_at` and,
 * for a key change, the first `before` (every key set itself is kept in
 * `listing_key_sets`, see {@link keySetStatements}). Then the latest
 * {@link MAX_EVENTS} events are kept, and never dropped are the first
 * `listed` event, the first key change and the latest key change.
 */
function eventStatements(
	db: SqlDatabase,
	host: string,
	at: number,
	events: ListingEvent[],
	writeId: string,
): SqlStatement[] {
	if (events.length === 0) return [];
	const statements = events.flatMap((event) => {
		const detail = event.detail === null ? null : JSON.stringify(event.detail);
		const insert = db
			.prepare(
				`INSERT INTO listing_events (host, at, kind, detail)
				SELECT ?1, ?2, ?3, ?4
				WHERE NOT EXISTS (SELECT 1 FROM listing_events WHERE host = ?1 AND kind = ?3 AND at = ?2)
					AND ${WRITTEN("?5")}`,
			)
			.bind(host, at, event.kind, detail, writeId);
		if (!MERGED_KINDS.has(event.kind)) return [insert];
		const merge = db
			.prepare(
				`UPDATE listing_events SET
					detail = CASE WHEN kind = 'keys_changed'
						THEN json_set(
							coalesce(?4, '{}'),
							'$.repeats', coalesce(json_extract(detail, '$.repeats'), 1) + 1,
							'$.first_at', coalesce(json_extract(detail, '$.first_at'), at),
							'$.before', json(coalesce(json_extract(detail, '$.before'), '[]'))
						)
						ELSE json_set(
							coalesce(?4, '{}'),
							'$.repeats', coalesce(json_extract(detail, '$.repeats'), 1) + 1,
							'$.first_at', coalesce(json_extract(detail, '$.first_at'), at)
						) END,
					at = ?2
				WHERE id = (
					SELECT id FROM listing_events
					WHERE host = ?1 AND kind = ?3 AND at >= ?5
					ORDER BY at DESC, id DESC LIMIT 1
				) AND ${WRITTEN("?6")}`,
			)
			.bind(host, at, event.kind, detail, at - COALESCE_MS, writeId);
		// The insert adds a row only when nothing was merged: a merged event
		// now has this kind and this time.
		return [merge, insert];
	});
	const prune = db
		.prepare(
			`DELETE FROM listing_events WHERE host = ?1
				AND id NOT IN (
					SELECT id FROM listing_events WHERE host = ?1 ORDER BY at DESC, id DESC LIMIT ?2
				)
				AND id IS NOT (SELECT min(id) FROM listing_events WHERE host = ?1 AND kind = 'listed')
				AND id IS NOT (SELECT min(id) FROM listing_events WHERE host = ?1 AND kind = 'keys_changed')
				AND id IS NOT (
					SELECT id FROM listing_events WHERE host = ?1 AND kind = 'keys_changed'
					ORDER BY at DESC, id DESC LIMIT 1
				)`,
		)
		.bind(host, MAX_EVENTS);
	return [...statements, prune];
}

/**
 * True in a statement bound with the host as ?1 when the listing's write id
 * is the one in `param`: in the batch of a conditional write, the events and
 * key set of a write are recorded only when that write happened.
 */
function WRITTEN(param: string): string {
	return `EXISTS (SELECT 1 FROM listings WHERE host = ?1 AND write_id = ${param})`;
}

/** Key sets kept per host. */
const MAX_KEY_SETS = 20;

/**
 * The statements that record the key set a check saw (or refresh when it
 * was last seen) and keep at most {@link MAX_KEY_SETS} per host, never
 * dropping the first one seen or the latest. Run in the batch that saves
 * the listing, and only record when it was saved.
 */
function keySetStatements(
	db: SqlDatabase,
	host: string,
	at: number,
	thumbprints: string[],
	writeId: string,
): SqlStatement[] {
	if (thumbprints.length === 0) return [];
	return [
		db
			.prepare(
				`INSERT INTO listing_key_sets (host, thumbprints, first_seen, last_seen)
				SELECT ?1, ?3, ?2, ?2 WHERE ${WRITTEN("?4")}
				ON CONFLICT (host, thumbprints) DO UPDATE SET last_seen = excluded.last_seen`,
			)
			.bind(host, at, JSON.stringify(thumbprints), writeId),
		db
			.prepare(
				`DELETE FROM listing_key_sets WHERE host = ?1
					AND thumbprints NOT IN (
						SELECT thumbprints FROM listing_key_sets WHERE host = ?1 ORDER BY last_seen DESC LIMIT ?2
					)
					AND thumbprints IS NOT (
						SELECT thumbprints FROM listing_key_sets WHERE host = ?1 ORDER BY first_seen ASC LIMIT 1
					)`,
			)
			.bind(host, MAX_KEY_SETS - 1),
	];
}

export interface KeySet {
	thumbprints: string[];
	firstSeen: number;
	lastSeen: number;
}

/** Every key set kept for a host, first seen first. */
export async function listKeySets(
	db: SqlDatabase,
	host: string,
): Promise<KeySet[]> {
	const { results } = await db
		.prepare(
			"SELECT thumbprints, first_seen, last_seen FROM listing_key_sets WHERE host = ?1 ORDER BY first_seen, thumbprints",
		)
		.bind(host)
		.all();
	return results.map((row) => ({
		thumbprints: stringArray(row, "thumbprints"),
		firstSeen: integer(row, "first_seen"),
		lastSeen: integer(row, "last_seen"),
	}));
}

/**
 * Takes one unit of a bucket's allowance in a fixed window, only while the
 * bucket is under `cap`, in one statement: the upsert updates only when the
 * window is new or the count is under the cap, and `RETURNING` reports
 * whether it did. Concurrent requests cannot both take the last unit.
 *
 * ```sql
 * INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
 * ON CONFLICT (key) DO UPDATE SET
 *   count = CASE WHEN rate_limits.window_start = excluded.window_start
 *     THEN rate_limits.count + 1 ELSE 1 END,
 *   window_start = excluded.window_start
 * WHERE rate_limits.window_start != excluded.window_start OR rate_limits.count < ?3
 * RETURNING count
 * ```
 */
export async function reserve(
	db: SqlDatabase,
	key: string,
	windowStart: number,
	cap: number,
): Promise<boolean> {
	const row = await db
		.prepare(
			`INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
			ON CONFLICT (key) DO UPDATE SET
				count = CASE WHEN rate_limits.window_start = excluded.window_start
					THEN rate_limits.count + 1 ELSE 1 END,
				window_start = excluded.window_start
			WHERE rate_limits.window_start != excluded.window_start OR rate_limits.count < ?3
			RETURNING count`,
		)
		.bind(key, windowStart, cap)
		.first();
	return row !== null;
}

/**
 * Gives back one unit taken by {@link reserve} in the same window. The
 * caller gives back only what it took, once; a unit from an earlier window
 * is not given back (that window's count no longer applies).
 */
export async function release(
	db: SqlDatabase,
	key: string,
	windowStart: number,
): Promise<void> {
	await db
		.prepare(
			"UPDATE rate_limits SET count = count - 1 WHERE key = ?1 AND window_start = ?2 AND count > 0",
		)
		.bind(key, windowStart)
		.run();
}

/**
 * Counts one event against a fixed window and returns the count so far in
 * that window, in one statement, so concurrent requests cannot both read a
 * stale count.
 */
export async function countHit(
	db: SqlDatabase,
	key: string,
	windowStart: number,
): Promise<number> {
	const row = await db
		.prepare(
			`INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
			ON CONFLICT (key) DO UPDATE SET
				count = CASE WHEN rate_limits.window_start = excluded.window_start
					THEN rate_limits.count + 1 ELSE 1 END,
				window_start = excluded.window_start
			RETURNING count`,
		)
		.bind(key, windowStart)
		.first();
	if (!row) throw new Error("The rate-limit counter returned no row.");
	return integer(row, "count");
}

/** Drops counters of windows that started before `before`. */
export async function pruneRateLimits(
	db: SqlDatabase,
	before: number,
): Promise<void> {
	await db
		.prepare("DELETE FROM rate_limits WHERE window_start < ?1")
		.bind(before)
		.run();
}

export async function getListing(
	db: SqlDatabase,
	host: string,
): Promise<Listing | null> {
	const row = await db
		.prepare("SELECT * FROM listings WHERE host = ?1")
		.bind(host)
		.first();
	return row ? readListing(row) : null;
}

/** Listings in a registrable domain that are not removed, other than `host`. */
export async function countDomainListings(
	db: SqlDatabase,
	domain: string,
	host: string,
): Promise<number> {
	const row = await db
		.prepare(
			"SELECT count(*) AS n FROM listings WHERE domain = ?1 AND host != ?2 AND state != 'removed'",
		)
		.bind(domain, host)
		.first();
	return row ? integer(row, "n") : 0;
}

/** Listings first listed at or after `since`. */
/**
 * How many listings made since `since` were counted against `networkKey`
 * (settled listings, as opposed to reservations of checks in progress).
 */
export async function countNetworkListings(
	db: SqlDatabase,
	networkKey: string,
	since: number,
): Promise<number> {
	const row = await db
		.prepare(
			"SELECT count(*) AS n FROM listings WHERE network_key = ?1 AND listed_at >= ?2",
		)
		.bind(networkKey, since)
		.first();
	return row === null ? 0 : integer(row, "n");
}

export async function countListedSince(
	db: SqlDatabase,
	since: number,
): Promise<number> {
	const row = await db
		.prepare("SELECT count(*) AS n FROM listings WHERE listed_at >= ?1")
		.bind(since)
		.first();
	return row ? integer(row, "n") : 0;
}

/** The fields of a listing that a successful verification sets. */
export interface VerifiedListing {
	host: string;
	origin: string;
	discoveryUrl: string;
	provider: ProviderDocument;
	jwkThumbprints: string[];
	capabilities: CapabilitySummary[];
}

/** Caps a new listing must fit under, checked in the statement that inserts it. */
export interface NewListingCaps {
	/** Listings per registrable domain, not counting removed ones. */
	perDomain: number;
	/** Listings first listed in the 24 hours up to `now`. */
	perDay: number;
	/**
	 * The network's daily count (a `rate_limits` row, this submission's
	 * reservation included) may be at most `cap` once `from` listings were
	 * made in the 24 hours up to `now`.
	 */
	perNetwork: { key: string; windowStart: number; cap: number; from: number };
}

/**
 * Inserts or refreshes a listing as `verified`, clearing its failures and
 * scheduling its next check, then records the events and the key set seen.
 * Returns `false`, having stored nothing, when the listing is no longer as
 * the caller read it, or when `caps` is given and it would not fit under
 * them.
 *
 * `expectedWriteId` is the listing's `write_id` when the caller read it
 * before verifying, or `null` when there was no listing: a row is updated
 * only when its `write_id` still matches, and inserted only when there is
 * none. So a check that finishes after another write (an opt-out, a
 * removal, another check) saves nothing, and the decisions the caller made
 * from what it read (refresh or new listing, the issuer rules) still hold
 * when it saves.
 *
 * The caps are a condition of the insert itself (`INSERT … SELECT … WHERE
 * (count) < cap`, and for the network, `(listed today) < from OR (network
 * count) <= cap`), so concurrent submissions cannot together pass a cap:
 * SQLite and D1 run one statement at a time. The listing, its events and
 * its key set are saved in one batch (one transaction), and the events and
 * key set only when the listing was.
 *
 * The change times compare the new document with the stored row, a removed
 * row included: `keys_changed_at` when the thumbprints differ,
 * `document_changed_at` when a field that tells an agent where or how to
 * connect differs (the issuer, endpoints, `jwks_uri`, algorithms, modes,
 * approval methods or the name; not the description or capabilities). A
 * removed listing coming back is a new listing: `listed_at` starts again.
 */
export async function saveVerified(
	db: SqlDatabase,
	listing: VerifiedListing,
	times: { now: number; nextCheckAt: number },
	events: ListingEvent[],
	expectedWriteId: string | null,
	caps?: NewListingCaps,
): Promise<boolean> {
	const p = listing.provider;
	const writeId = crypto.randomUUID();
	const domain = registrableDomain(listing.host);
	if (domain === null) {
		throw new Error(`${listing.host} has no registrable domain.`);
	}
	const capabilityText = listing.capabilities
		.map((c) => `${c.name} ${c.description}`)
		.join(" ");
	const unlimited = Number.MAX_SAFE_INTEGER;
	const upsert = db
		.prepare(
			`INSERT INTO listings (
				host, origin, domain, state, discovery_url, version, provider_name,
				description, issuer, algorithms, modes, approval_methods, endpoints, jwks_uri,
				jwk_thumbprints, capabilities, name_search, name_phrase, description_search, capability_search,
				listed_at, verified_at, checked_at, next_check_at, failures, failing_since, last_error,
				keys_changed_at, document_changed_at, removed_at, write_id, network_key
			)
			SELECT ?1, ?2, ?3, 'verified', ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15,
				?16, ?17, ?18, ?19, ?20, ?20, ?20, ?21, 0, NULL, NULL, NULL, NULL, NULL, ?28, ?25
			WHERE (?29 IS NULL OR EXISTS (SELECT 1 FROM listings WHERE host = ?1))
				AND (SELECT count(*) FROM listings
					WHERE domain = ?3 AND host != ?1 AND state != 'removed') < ?22
				AND (SELECT count(*) FROM listings
					WHERE listed_at > ?20 - 86400000 AND host != ?1) < ?23
				AND ((SELECT count(*) FROM listings
						WHERE listed_at > ?20 - 86400000 AND host != ?1) < ?24
					OR coalesce((SELECT count FROM rate_limits
						WHERE key = ?25 AND window_start = ?26), 0) <= ?27)
			ON CONFLICT (host) DO UPDATE SET
				origin = excluded.origin,
				domain = excluded.domain,
				state = 'verified',
				discovery_url = excluded.discovery_url,
				version = excluded.version,
				provider_name = excluded.provider_name,
				description = excluded.description,
				issuer = excluded.issuer,
				algorithms = excluded.algorithms,
				modes = excluded.modes,
				approval_methods = excluded.approval_methods,
				endpoints = excluded.endpoints,
				jwks_uri = excluded.jwks_uri,
				jwk_thumbprints = excluded.jwk_thumbprints,
				capabilities = excluded.capabilities,
				name_search = excluded.name_search,
				name_phrase = excluded.name_phrase,
				description_search = excluded.description_search,
				capability_search = excluded.capability_search,
				listed_at = CASE WHEN listings.state = 'removed'
					THEN excluded.listed_at ELSE listings.listed_at END,
				verified_at = excluded.verified_at,
				checked_at = excluded.checked_at,
				next_check_at = excluded.next_check_at,
				failures = 0,
				failing_since = NULL,
				last_error = NULL,
				removed_at = NULL,
				write_id = excluded.write_id,
				network_key = CASE WHEN listings.state = 'removed'
					THEN excluded.network_key ELSE listings.network_key END,
				keys_changed_at = CASE
					WHEN listings.jwk_thumbprints IS NOT excluded.jwk_thumbprints THEN excluded.verified_at
					ELSE listings.keys_changed_at END,
				document_changed_at = CASE
					WHEN listings.issuer IS NOT excluded.issuer
						OR listings.endpoints IS NOT excluded.endpoints
						OR listings.jwks_uri IS NOT excluded.jwks_uri
						OR listings.algorithms IS NOT excluded.algorithms
						OR listings.modes IS NOT excluded.modes
						OR listings.approval_methods IS NOT excluded.approval_methods
						OR listings.provider_name IS NOT excluded.provider_name
						THEN excluded.verified_at
					ELSE listings.document_changed_at END
			WHERE listings.write_id = ?29
			RETURNING host`,
		)
		.bind(
			listing.host,
			listing.origin,
			domain,
			listing.discoveryUrl,
			p.version,
			p.provider_name,
			p.description,
			p.issuer,
			JSON.stringify(p.algorithms),
			JSON.stringify(p.modes),
			JSON.stringify(p.approval_methods),
			JSON.stringify(p.endpoints),
			p.jwks_uri ?? null,
			JSON.stringify(listing.jwkThumbprints),
			JSON.stringify(listing.capabilities),
			wordsOf(p.provider_name).join(" "),
			significantWords(p.provider_name).join(" "),
			wordsOf(p.description).join(" "),
			wordsOf(capabilityText).join(" "),
			times.now,
			times.nextCheckAt,
			caps?.perDomain ?? unlimited,
			caps?.perDay ?? unlimited,
			caps?.perNetwork.from ?? unlimited,
			caps?.perNetwork.key ?? null,
			caps?.perNetwork.windowStart ?? null,
			caps?.perNetwork.cap ?? unlimited,
			writeId,
			expectedWriteId,
		);
	const [saved] = await db.batch([
		upsert,
		...eventStatements(db, listing.host, times.now, events, writeId),
		...keySetStatements(
			db,
			listing.host,
			times.now,
			listing.jwkThumbprints,
			writeId,
		),
	]);
	if (!saved || saved.results.length === 0) return false;
	return true;
}

/**
 * Records a failed check or an opt-out: the new state, the failure count,
 * since when it has been failing, when to check next and the reason
 * (cleaned and capped: it can carry origin-supplied text), plus any events,
 * in one transaction. Returns whether it wrote.
 *
 * `expectedWriteId` is the listing's `write_id` as the caller read it: the
 * write happens only when it still matches (see {@link saveVerified}).
 * `null` writes whatever the listing is now unless it is already removed:
 * for an opt-out, the origin's own word, which is never undone by a check
 * that started before it.
 */
export async function saveFailure(
	db: SqlDatabase,
	host: string,
	update: {
		state: ListingState;
		failures: number;
		failingSince: number | null;
		nextCheckAt: number;
		error: string;
	},
	now: number,
	events: ListingEvent[],
	expectedWriteId: string | null,
): Promise<boolean> {
	const writeId = crypto.randomUUID();
	const statement = db
		.prepare(
			`UPDATE listings SET state = ?2, failures = ?3, failing_since = ?4, next_check_at = ?5,
				last_error = ?6, checked_at = ?7,
				removed_at = CASE WHEN ?2 = 'removed' THEN coalesce(removed_at, ?7) ELSE NULL END,
				write_id = ?8
			WHERE host = ?1
				AND (CASE WHEN ?9 IS NULL THEN state != 'removed' ELSE write_id = ?9 END)
			RETURNING host`,
		)
		.bind(
			host,
			update.state,
			update.failures,
			update.failingSince,
			update.nextCheckAt,
			cleanText(update.error, MAX_ERROR),
			now,
			writeId,
			expectedWriteId,
		);
	const [written] = await db.batch([
		statement,
		...eventStatements(db, host, now, events, writeId),
	]);
	return written !== undefined && written.results.length > 0;
}

/**
 * Claims up to `limit` listings that are due (verified or stale, with
 * `next_check_at` reached), most overdue first, by moving their
 * `next_check_at` to `claimUntil` in one statement, and returns their hosts
 * only: each listing is read when its check starts, so a claim's result
 * stays small however large rows are. A run that dies after claiming leaves
 * them to be retried at `claimUntil` instead of being picked first again,
 * and two overlapping runs never take the same listing.
 */
export async function claimDue(
	db: SqlDatabase,
	times: { now: number; claimUntil: number },
	limit: number,
): Promise<string[]> {
	const { results } = await db
		.prepare(
			`UPDATE listings SET next_check_at = ?2
			WHERE id IN (
				SELECT id FROM listings
				WHERE state IN ('verified', 'stale') AND next_check_at <= ?1
				ORDER BY next_check_at, id LIMIT ?3
			)
			RETURNING host, checked_at`,
		)
		.bind(times.now, times.claimUntil, limit)
		.all();
	// RETURNING gives no order; the longest-unchecked go first.
	return results
		.map((row) => ({
			host: text(row, "host"),
			checkedAt: integer(row, "checked_at"),
		}))
		.sort((a, b) => a.checkedAt - b.checkedAt || (a.host < b.host ? -1 : 1))
		.map((row) => row.host);
}

/** The verified listing on exactly `host`, if any. */
export async function hostCandidates(
	db: SqlDatabase,
	host: string,
): Promise<ListingSummary[]> {
	const { results } = await db
		.prepare(
			`SELECT ${SUMMARY_COLUMNS} FROM listings
			WHERE state = 'verified' AND host = ?1`,
		)
		.bind(host)
		.all();
	return results.map(readSummary);
}

/**
 * Ranked verified listings for search words, best first, limited after
 * ranking. Candidates come from the full-text index over the listing's own
 * text (name, description, capabilities; never its host), each word as a
 * prefix, any word matching. The ranking is done in SQL, matching each word
 * at the start of a word of the field (so "book" matches "booking" but not
 * "facebook"): per word, its best field (name 4, description 2,
 * capabilities 1), plus 8 when the query's significant words appear, in
 * order and as whole words, among the name's (stopwords and single letters
 * are left out of both, so "Book a flight" gets it for "book a flight" as
 * "Book flight" does); then the older listing, then the host.
 *
 * `excludeSuffix`, when given, drops listings whose host ends with
 * `.<excludeSuffix>`: see `search` in search.ts.
 */
export async function textCandidates(
	db: SqlDatabase,
	words: string[],
	limit: number,
	excludeSuffix: string | null,
): Promise<ListingSummary[]> {
	if (words.length === 0) return [];
	// Words are letters and digits only (see words.ts), so quoting them is
	// enough to keep them from being read as FTS5 syntax.
	const match = words.map((word) => `"${word}"*`).join(" OR ");
	const wordParams = words.map((_, i) => `?${i + 2}`);
	const phraseParam = `?${words.length + 2}`;
	const limitParam = `?${words.length + 3}`;
	const suffixParam = `?${words.length + 4}`;
	const startsAWord = (column: string, param: string) =>
		`instr(' ' || ${column}, ' ' || ${param}) > 0`;
	const score = wordParams
		.map(
			(param) => `(CASE
				WHEN ${startsAWord("name_search", param)} THEN 4
				WHEN ${startsAWord("description_search", param)} THEN 2
				WHEN ${startsAWord("capability_search", param)} THEN 1
				ELSE 0 END)`,
		)
		.join(" + ");
	const { results } = await db
		.prepare(
			`SELECT ${SUMMARY_COLUMNS} FROM listings
			WHERE state = 'verified'
				AND id IN (SELECT rowid FROM listings_fts WHERE listings_fts MATCH ?1)
				AND (${suffixParam} IS NULL OR substr(host, -(length(${suffixParam}) + 1)) != '.' || ${suffixParam})
			ORDER BY
				(${score} + (CASE WHEN instr(' ' || name_phrase || ' ', ' ' || ${phraseParam} || ' ') > 0 THEN 8 ELSE 0 END)) DESC,
				listed_at ASC,
				host ASC
			LIMIT ${limitParam}`,
		)
		.bind(match, ...words, words.join(" "), limit, excludeSuffix)
		.all();
	return results.map(readSummary);
}

/** The most recently verified listings. */
export async function recentVerified(
	db: SqlDatabase,
	limit: number,
): Promise<ListingSummary[]> {
	const { results } = await db
		.prepare(
			`SELECT ${SUMMARY_COLUMNS} FROM listings WHERE state = 'verified'
			ORDER BY verified_at DESC, host LIMIT ?1`,
		)
		.bind(limit)
		.all();
	return results.map(readSummary);
}

export interface StoredEvent {
	at: number;
	kind: string;
	detail: unknown;
}

/**
 * Every event kept for a listing, newest first: at most {@link MAX_EVENTS}
 * plus the three that are never dropped (see `eventStatements`), so the
 * protected oldest events are shown too.
 */
export async function listEvents(
	db: SqlDatabase,
	host: string,
): Promise<StoredEvent[]> {
	const { results } = await db
		.prepare(
			"SELECT at, kind, detail FROM listing_events WHERE host = ?1 ORDER BY at DESC, id DESC",
		)
		.bind(host)
		.all();
	return results.map((row) => {
		const detail = optionalText(row, "detail");
		const parsed: unknown = detail === null ? null : JSON.parse(detail);
		// `first_at` is kept as milliseconds; the API gives every time in ISO form.
		if (
			typeof parsed === "object" &&
			parsed !== null &&
			!Array.isArray(parsed)
		) {
			const fields: Record<string, unknown> = { ...parsed };
			if (typeof fields.first_at === "number") {
				fields.first_at = new Date(fields.first_at).toISOString();
			}
			return {
				at: integer(row, "at"),
				kind: text(row, "kind"),
				detail: fields,
			};
		}
		return {
			at: integer(row, "at"),
			kind: text(row, "kind"),
			detail: parsed,
		};
	});
}
