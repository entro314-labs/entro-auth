-- The agent directory's schema (Cloudflare D1, SQLite).

-- One listing per origin, keyed by the issuer's host. Rows are never deleted:
-- a listing that stops verifying moves to 'stale', then 'removed', and keeps
-- its history. The explicit integer key keeps rowids stable for the
-- full-text index below.
CREATE TABLE listings (
	id INTEGER PRIMARY KEY,
	host TEXT NOT NULL UNIQUE,
	origin TEXT NOT NULL,
	-- The host's registrable domain (entroauth.com counts as a public suffix),
	-- for the per-domain cap. Nothing ranks by it.
	domain TEXT NOT NULL,
	-- Only 'verified' listings are returned by search.
	state TEXT NOT NULL CHECK (state IN ('verified', 'stale', 'removed')),
	-- The URL the discovery document was read from.
	discovery_url TEXT NOT NULL,
	-- The validated discovery document, one column per field.
	version TEXT NOT NULL,
	provider_name TEXT NOT NULL,
	description TEXT NOT NULL,
	issuer TEXT NOT NULL,
	algorithms TEXT NOT NULL, -- JSON array of strings
	modes TEXT NOT NULL, -- JSON array of strings
	approval_methods TEXT NOT NULL, -- JSON array of strings
	endpoints TEXT NOT NULL, -- JSON object of name to URL
	jwks_uri TEXT,
	-- RFC 7638 SHA-256 thumbprints of the keys at jwks_uri, sorted (JSON array).
	jwk_thumbprints TEXT NOT NULL,
	-- The first page of the public capability list (JSON array of {name, description}).
	capabilities TEXT NOT NULL,
	-- Search words (NFKC, lowercased, letters and digits) joined by spaces,
	-- for the index and for matching words from their start; name_phrase is
	-- the name's words without stopwords, for the phrase bonus.
	name_search TEXT NOT NULL,
	name_phrase TEXT NOT NULL,
	description_search TEXT NOT NULL,
	capability_search TEXT NOT NULL,
	-- Unix milliseconds.
	listed_at INTEGER NOT NULL,
	verified_at INTEGER NOT NULL,
	-- When the last check started, and when the next one is due. A check
	-- claims its listing by moving next_check_at forward before it starts.
	checked_at INTEGER NOT NULL,
	next_check_at INTEGER NOT NULL,
	-- Consecutive failed checks, since when the listing has been failing,
	-- and the last reason (cleaned, capped).
	failures INTEGER NOT NULL DEFAULT 0,
	failing_since INTEGER,
	last_error TEXT,
	-- When the key thumbprints last changed, and when a field that tells an
	-- agent where or how to connect last changed (issuer, endpoints, jwks_uri,
	-- algorithms, modes, approval methods, name). NULL: not since listed.
	keys_changed_at INTEGER,
	document_changed_at INTEGER,
	-- When the listing was removed; for 90 days after, the removed row still
	-- guards the host (a re-listing must name the same issuer).
	removed_at INTEGER,
	-- A new random id on every write of the listing's state. A check saves
	-- its result only when the id is still the one it read, so a check that
	-- finishes after another change (an opt-out, a removal, another check)
	-- does not undo it.
	write_id TEXT NOT NULL,
	-- The network bucket the listing was counted against when it was made
	-- (a rate_limits key), so settled listings can be told from reservations.
	network_key TEXT
);

CREATE INDEX listings_due ON listings (next_check_at)
WHERE
	state IN ('verified', 'stale');

CREATE INDEX listings_domain ON listings (domain, state);

CREATE INDEX listings_verified ON listings (state, verified_at);

CREATE INDEX listings_listed ON listings (listed_at);
CREATE INDEX listings_network ON listings (network_key, listed_at);

-- Full-text index over the searchable columns, kept in step with listings by
-- the triggers below (an external-content FTS5 table).
CREATE VIRTUAL TABLE listings_fts USING fts5 (
	name_search,
	description_search,
	capability_search,
	content = 'listings',
	content_rowid = 'id',
	tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TRIGGER listings_fts_insert AFTER INSERT ON listings BEGIN
INSERT INTO
	listings_fts (
		rowid,
		name_search,
		description_search,
		capability_search
	)
VALUES
	(
		new.id,
		new.name_search,
		new.description_search,
		new.capability_search
	);

END;

CREATE TRIGGER listings_fts_delete AFTER DELETE ON listings BEGIN
INSERT INTO
	listings_fts (
		listings_fts,
		rowid,
		name_search,
		description_search,
		capability_search
	)
VALUES
	(
		'delete',
		old.id,
		old.name_search,
		old.description_search,
		old.capability_search
	);

END;

CREATE TRIGGER listings_fts_update AFTER
UPDATE OF name_search,
description_search,
capability_search ON listings BEGIN
INSERT INTO
	listings_fts (
		listings_fts,
		rowid,
		name_search,
		description_search,
		capability_search
	)
VALUES
	(
		'delete',
		old.id,
		old.name_search,
		old.description_search,
		old.capability_search
	);

INSERT INTO
	listings_fts (
		rowid,
		name_search,
		description_search,
		capability_search
	)
VALUES
	(
		new.id,
		new.name_search,
		new.description_search,
		new.capability_search
	);

END;

-- What changed in a listing, and when.
CREATE TABLE listing_events (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	host TEXT NOT NULL REFERENCES listings (host),
	at INTEGER NOT NULL,
	kind TEXT NOT NULL CHECK (
		kind IN (
			'listed',
			'restored',
			'document_changed',
			'keys_changed',
			'stale',
			'removed',
			'opted_out'
		)
	),
	detail TEXT -- JSON
);

CREATE INDEX listing_events_host ON listing_events (host, at);

-- Every key set (RFC 7638 thumbprints, sorted, as JSON) seen for a host,
-- kept apart from the event history so no busy history can push one out.
-- At most 20 per host; the first and the latest are never dropped.
CREATE TABLE listing_key_sets (
	host TEXT NOT NULL REFERENCES listings (host),
	thumbprints TEXT NOT NULL,
	first_seen INTEGER NOT NULL,
	last_seen INTEGER NOT NULL,
	PRIMARY KEY (host, thumbprints)
);

-- Fixed-window counters: client submissions (when no Rate Limiting binding
-- is configured), failed verifications per host, new listings per client,
-- per network (autonomous system) and per address block.
CREATE TABLE rate_limits (
	key TEXT PRIMARY KEY NOT NULL,
	window_start INTEGER NOT NULL,
	count INTEGER NOT NULL
);
