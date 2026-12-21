import type { CapabilitySummary, ProviderDocument } from "./document";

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
 * it; the tests provide it over an in-memory SQLite database.
 */
export interface SqlDatabase {
	prepare(query: string): SqlStatement;
	/** Runs the statements in order, in one transaction. */
	batch(statements: SqlStatement[]): Promise<unknown>;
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

/** A stored listing. Times are Unix milliseconds. */
export interface Listing {
	host: string;
	origin: string;
	state: ListingState;
	discoveryUrl: string;
	provider: ProviderDocument;
	jwkThumbprints: string[];
	capabilities: CapabilitySummary[];
	/** Lowercased capability names and descriptions. */
	capabilityText: string;
	listedAt: number;
	verifiedAt: number;
	checkedAt: number;
	failures: number;
	lastError: string | null;
}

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

function readListing(row: SqlRow): Listing {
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
		discoveryUrl: text(row, "discovery_url"),
		provider,
		jwkThumbprints: stringArray(row, "jwk_thumbprints"),
		capabilities: capabilityList(row, "capabilities"),
		capabilityText: text(row, "capability_text"),
		listedAt: integer(row, "listed_at"),
		verifiedAt: integer(row, "verified_at"),
		checkedAt: integer(row, "checked_at"),
		failures: integer(row, "failures"),
		lastError: optionalText(row, "last_error"),
	};
}

function eventStatements(
	db: SqlDatabase,
	host: string,
	at: number,
	events: ListingEvent[],
): SqlStatement[] {
	return events.map((event) =>
		db
			.prepare(
				"INSERT INTO listing_events (host, at, kind, detail) VALUES (?1, ?2, ?3, ?4)",
			)
			.bind(
				host,
				at,
				event.kind,
				event.detail === null ? null : JSON.stringify(event.detail),
			),
	);
}

/**
 * Counts one request against a fixed window and returns the count so far in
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

/** Drops counters of windows that have ended. */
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

/** The fields of a listing that a successful verification sets. */
export interface VerifiedListing {
	host: string;
	origin: string;
	discoveryUrl: string;
	provider: ProviderDocument;
	jwkThumbprints: string[];
	capabilities: CapabilitySummary[];
}

/**
 * Inserts or refreshes a listing as `verified`, resetting its failure count,
 * and records the given events, in one transaction.
 */
export async function saveVerified(
	db: SqlDatabase,
	listing: VerifiedListing,
	now: number,
	events: ListingEvent[],
): Promise<void> {
	const p = listing.provider;
	const capabilityText = listing.capabilities
		.map((c) => `${c.name} ${c.description}`)
		.join(" ")
		.normalize("NFKC")
		.toLowerCase();
	const searchText = [
		p.provider_name,
		p.description,
		listing.host,
		capabilityText,
	]
		.join(" ")
		.normalize("NFKC")
		.toLowerCase();
	const upsert = db
		.prepare(
			`INSERT INTO listings (
				host, origin, state, discovery_url, version, provider_name, description, issuer,
				algorithms, modes, approval_methods, endpoints, jwks_uri, jwk_thumbprints,
				capabilities, search_text, capability_text,
				listed_at, verified_at, checked_at, failures, last_error
			) VALUES (
				?1, ?2, 'verified', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13,
				?14, ?15, ?16, ?17, ?17, ?17, 0, NULL
			)
			ON CONFLICT (host) DO UPDATE SET
				origin = excluded.origin,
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
				search_text = excluded.search_text,
				capability_text = excluded.capability_text,
				verified_at = excluded.verified_at,
				checked_at = excluded.checked_at,
				failures = 0,
				last_error = NULL`,
		)
		.bind(
			listing.host,
			listing.origin,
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
			searchText,
			capabilityText,
			now,
		);
	await db.batch([upsert, ...eventStatements(db, listing.host, now, events)]);
}

/**
 * Records a failed check: the new state, the consecutive-failure count and
 * the reason, plus any events, in one transaction.
 */
export async function saveFailure(
	db: SqlDatabase,
	host: string,
	update: { state: ListingState; failures: number; error: string },
	now: number,
	events: ListingEvent[],
): Promise<void> {
	const statement = db
		.prepare(
			"UPDATE listings SET state = ?2, failures = ?3, last_error = ?4, checked_at = ?5 WHERE host = ?1",
		)
		.bind(host, update.state, update.failures, update.error, now);
	await db.batch([statement, ...eventStatements(db, host, now, events)]);
}

/**
 * Listings to re-check, oldest check first: verified ones not checked since
 * `verifiedBefore`, stale ones not checked since `staleBefore`.
 */
export async function listDue(
	db: SqlDatabase,
	due: { verifiedBefore: number; staleBefore: number },
	limit: number,
): Promise<Listing[]> {
	const { results } = await db
		.prepare(
			`SELECT * FROM listings
			WHERE (state = 'verified' AND checked_at < ?1)
				OR (state = 'stale' AND checked_at < ?2)
			ORDER BY checked_at, host LIMIT ?3`,
		)
		.bind(due.verifiedBefore, due.staleBefore, limit)
		.all();
	return results.map(readListing);
}

/**
 * Verified listings whose host is `host` or ends with `.host`. Compared with
 * `substr`, not `LIKE`, so nothing in the query acts as a wildcard.
 */
export async function hostCandidates(
	db: SqlDatabase,
	host: string,
	limit: number,
): Promise<Listing[]> {
	const { results } = await db
		.prepare(
			`SELECT * FROM listings
			WHERE state = 'verified'
				AND (host = ?1 OR substr(host, -(length(?1) + 1)) = '.' || ?1)
			ORDER BY length(host), host LIMIT ?2`,
		)
		.bind(host, limit)
		.all();
	return results.map(readListing);
}

/**
 * Verified listings whose search text contains any of the tokens. Tokens are
 * letters and digits only (see `tokenize` in search.ts), so they hold no
 * `LIKE` wildcards.
 */
export async function textCandidates(
	db: SqlDatabase,
	tokens: string[],
	limit: number,
): Promise<Listing[]> {
	if (tokens.length === 0) return [];
	const conditions = tokens
		.map((_, i) => `search_text LIKE ?${i + 1}`)
		.join(" OR ");
	const { results } = await db
		.prepare(
			`SELECT * FROM listings WHERE state = 'verified' AND (${conditions})
			ORDER BY host LIMIT ?${tokens.length + 1}`,
		)
		.bind(...tokens.map((token) => `%${token}%`), limit)
		.all();
	return results.map(readListing);
}

export interface StoredEvent {
	at: number;
	kind: string;
	detail: unknown;
}

/** A listing's most recent events, newest first. */
export async function listEvents(
	db: SqlDatabase,
	host: string,
	limit: number,
): Promise<StoredEvent[]> {
	const { results } = await db
		.prepare(
			"SELECT at, kind, detail FROM listing_events WHERE host = ?1 ORDER BY at DESC, id DESC LIMIT ?2",
		)
		.bind(host, limit)
		.all();
	return results.map((row) => {
		const detail = optionalText(row, "detail");
		return {
			at: integer(row, "at"),
			kind: text(row, "kind"),
			detail: detail === null ? null : (JSON.parse(detail) as unknown),
		};
	});
}
