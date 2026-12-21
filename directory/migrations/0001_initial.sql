-- The agent directory's schema (Cloudflare D1, SQLite).

-- One listing per origin, keyed by the issuer's host. Rows are never deleted:
-- a listing that stops verifying moves to 'stale', then 'removed', and keeps
-- its history.
CREATE TABLE listings (
	host TEXT PRIMARY KEY NOT NULL,
	origin TEXT NOT NULL,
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
	-- Lowercased text for search: all searchable fields, and capabilities alone.
	search_text TEXT NOT NULL,
	capability_text TEXT NOT NULL,
	-- Unix milliseconds.
	listed_at INTEGER NOT NULL,
	verified_at INTEGER NOT NULL,
	checked_at INTEGER NOT NULL,
	-- Consecutive failed refreshes; reset by a successful one.
	failures INTEGER NOT NULL DEFAULT 0,
	last_error TEXT
);

CREATE INDEX listings_refresh ON listings (state, checked_at);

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

-- Fixed-window submission counters, per client and per submitted host.
CREATE TABLE rate_limits (
	key TEXT PRIMARY KEY NOT NULL,
	window_start INTEGER NOT NULL,
	count INTEGER NOT NULL
);
