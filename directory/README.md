# Agent directory

A public list of services that implement the [Agent Auth Protocol](https://agentauthprotocol.com): an Entro Auth server with the `agentAuth()` plugin, or any other implementation. An AI agent asks it for a provider by intent ("book a flight") or by host ("github.com") instead of being given the provider's URL.

It is a Cloudflare Worker (`src/`, no framework) with a D1 database (`migrations/`) and a web front end (`web/`, React on Iris UI, served by the same Worker as static assets), meant for `https://directory.entroauth.com`. **It is not deployed yet**; see [Deployment checklist](#deployment-checklist).

The agent SDK (`@entro-auth/agent`) reads this directory by default (`directoryUrl`), only for an explicit search or listing lookup, and uses a listing only as a pointer to the origin's own document: `searchDirectory`, `getDirectoryListing`, `lookupByUrl` and `configFromListing` in `packages/agent/src/directory.ts`.

## API

### `GET /api/search?intent=<text>&limit=<n>`

```json
{
  "providers": [
    {
      "version": "1.0-draft",
      "provider_name": "Skyways",
      "description": "Book a flight, change seats and manage trips",
      "issuer": "https://skyways.example.com/api/auth",
      "algorithms": ["Ed25519"],
      "modes": ["delegated", "autonomous"],
      "approval_methods": ["ciba", "device_authorization"],
      "endpoints": { "register": "https://skyways.example.com/api/auth/agent/register" },
      "jwks_uri": "https://skyways.example.com/api/auth/jwks",
      "url": "https://skyways.example.com",
      "directory": {
        "host": "skyways.example.com",
        "state": "verified",
        "listed_at": "2026-12-21T12:00:00.000Z",
        "verified_at": "2026-12-21T18:00:00.000Z",
        "checked_at": "2026-12-21T18:00:00.000Z",
        "keys_changed_at": null,
        "document_changed_at": "2026-12-20T06:00:00.000Z"
      }
    }
  ]
}
```

Each provider carries the fields of its discovery document that the SDK reads, as the directory last verified them, `url`, the origin it was listed under, and `directory`, the directory's own record (clients that only read the document fields ignore it). `jwks_uri` is left out when the document has none. URLs are returned in the URL parser's normalized form. Only listings in state `verified` are returned. `limit` defaults to 10 and is clamped to 1–50; `intent` is required, at most 200 characters.

**Names are self-declared.** `provider_name` and `description` are the provider's own words; the directory checks only that the origin served the document. An agent must confirm the host (`directory.host`) with its user before it connects, never just the name.

**Changes to watch.** `directory.keys_changed_at` is when the key thumbprints at `jwks_uri` last changed, and `directory.document_changed_at` when a field that says where or how to connect last changed (the issuer, endpoints, `jwks_uri`, algorithms, modes, approval methods or the name; not the description or capabilities). Both are `null` when nothing changed since the listing was made. A legitimate rotation looks the same as a takeover of the origin, so an agent that registered with a provider before one of these times should treat the provider as changed: confirm with its user before it trusts endpoints or keys it had cached, and compare the thumbprints with those it pinned. A removed listing that comes back is compared with its removed row, so a takeover that opts out and lists again shows as changed too. The web front end shows "Keys changed" or "Connection details changed" on a listing for 7 days after such a change, which covers several refresh cycles and a weekly review.

The intent is read one of two ways:

- **A host.** One word with a dot, or a URL (`github.com`, `https://www.example.com/x`). The host is what the URL parser reads (lowercased, punycode; only a leading `http://` or `https://` counts as a scheme), with nothing dropped. It is an exact-host lookup: the listing on that host, or nothing. `www.example.com` and `example.com` are two hosts and two listings, like any two hosts, so an agent should ask for the exact host its user named, as the SDK does. No parent answers for its subdomains or the other way round, so `glitch.me` does not return `t1.glitch.me`, and a public suffix (`github.io`, `pages.dev`, `co.uk`) matches nothing. See [Public suffixes](#public-suffixes).
- **Words.** Anything else is split into lowercase words (NFKC, letters and digits, two characters or more, a few stopwords such as "a", "the" and "for" dropped, at most eight, each cut to 32 characters). Candidates come from an SQLite FTS5 index of each listing's own text (name, description, capability names and descriptions; never its host), each word as a prefix. The ranking is done in SQL over every candidate and the limit applies after it. A word counts for a field when a word of that field starts with it ("book" counts for "Booking", not for "Facebook"); per word, its best field (name 4, description 2, capabilities 1); plus 8 when the query's words appear in the name together and in that order, with the same stopwords and one-letter words left out of both (so a name "Book a flight" gets it for "book a flight", as "Book flight" does); then the older listing first, then the host. Nothing ranks by the listing's domain: a squatter's `github.xyz` gains nothing from its name, and `book.top` nothing for "book a flight". For a one-word intent, listings whose host ends with `.<word>` are left out: the SDK would take them for that word read as a hostname (a listing on `x.dev` for the word `dev`).

Responses carry `Access-Control-Allow-Origin: *` (no credentials). The Worker keeps successful reads in the edge cache of each Cloudflare location for up to 60 seconds (Workers Cache API, its copy marked `public, s-maxage=60`), so repeated reads do not reach D1. The client is sent `Cache-Control: public, max-age=0, must-revalidate`, so browsers do not keep them: Cloudflare's cache would otherwise hand back its copy with the zone's Browser Cache TTL, four hours by default. A listing that changes or is removed is therefore out of every read within 60 seconds. Errors and rate-limit answers are `no-store` and never cached. Reads are rate-limited per client by `SEARCH_LIMITER` when it is configured (see [Limits and cost](#limits-and-cost)). A storage failure answers `500` with `{ "error": "internal" }` and CORS headers, never the platform's error page or internals.

### `GET /api/providers/<host>`

One listing in any state, with `state`, `discovery_url`, `listed_at`, `verified_at`, `checked_at`, `next_check_at`, `consecutive_failures`, `failing_since`, `last_error` (cleaned and capped like every other text), `provider` (as in search), `capabilities` (`[{ name, description }]` from the provider's public capability list), `jwk_thumbprints`, `key_sets` (every key set seen for the host, `[{ thumbprints, first_seen, last_seen }]`, first seen first) and `history` (every event kept; see [Refresh and removal](#refresh-and-removal)). 404 when there is none.

### `POST /api/providers`

```sh
curl -X POST https://directory.entroauth.com/api/providers \
  -H 'content-type: application/json' \
  -d '{"url":"https://service.example"}'
```

Asks the directory to read an origin's discovery document and list it. `201` with the listing when new (or when a removed listing comes back); `200` when an existing listing was refreshed, or returned as it is because it was verified in the last 10 minutes; `422` with `{ error, message }` when verification failed, the origin opted out, or the document names a different issuer than the listing (`issuer_changed`); `400` for a URL the directory will not fetch; `409` when the domain already has five listings, or (`changed_during_check`) when the listing changed while it was being checked, such as an opt-out or another check finishing first: submit again; `429` with `Retry-After` past a rate limit; `503` while new listings are paused (see [Limits and cost](#limits-and-cost)). Only `url` is read from the body; no field of a submission reaches storage.

### `GET /api/providers?limit=<n>`

The most recently verified listings, in the same shape as search (default 12, at most 50).

### `GET /healthz`

`ok`. Every other path is the web front end: a static asset, or `index.html` for a page path (see [Web front end](#web-front-end)). The Worker answers `/api/*` and `/healthz` only.

## How a listing is verified

The submission names an origin; the origin's own document is the proof.

1. The directory fetches `{origin}/.well-known/agent-configuration`, and nowhere else. A path below the origin, such as `/api/auth/...`, can belong to someone other than the origin's owner on a shared host (a storage bucket named `api` on a shared storage domain), so it cannot speak for the whole origin. An Entro Auth app serves the document at that path with `agentConfigurationHandler(auth)` from `@entro-auth/agent-auth`, and can check and submit its origin with `entro-auth-agent directory check <origin> [--submit]`.
2. The document must be a JSON object with:
   - `version`: a short identifier;
   - `issuer`: an https URL whose origin equals the submitted origin, without credentials, query or fragment. It may have a path, since an Entro Auth server's issuer is its `baseURL` (`https://host/api/auth` by default);
   - `provider_name` (required) and `description` (optional): cleaned as untrusted text (see [Untrusted text](#untrusted-text)) and capped at 100 and 500 characters. See [Names](#names) for what a name may hold. The host is shown next to the name wherever the front end shows a name;
   - `algorithms` and `modes`: 1–8 identifiers of at most 32 characters each (an agent needs at least one algorithm and one mode it can use); `approval_methods`: 0–8 of the same;
   - `endpoints`: 1–24 snake_case names, each an https URL of at most 256 characters on the issuer's host or a subdomain of it, without credentials, port or fragment;
   - `jwks_uri` (optional): the same rule as an endpoint. The protocol makes it optional (it is the provider's key set for responses it signs), so a document without keys is listable.
   Other members are ignored and not stored. Every URL (`issuer`, endpoints, `jwks_uri`) is stored in the URL parser's normalized form, and refused when its raw form differs from that in anything but letter case, an explicit `:443` or the trailing slash of an empty path: so nothing the parser strips (tabs, newlines, surrounding spaces), rewrites (`\` to `/`) or percent-encodes (a space, U+202E in a path) gets through.
3. When `jwks_uri` is present it is fetched under the same rules and must be a JWK Set of 1–10 keys with at least one RSA, EC or OKP public key, and no key may carry private or symmetric material (`d`, `p`, `q`, `dp`, `dq`, `qi`, `oth`, `k`, or `kty: "oct"`). The RFC 7638 SHA-256 thumbprints of the public keys are stored; a change sets `keys_changed_at` and shows up as a `keys_changed` event in the listing's history.
4. When `endpoints.capabilities` is present, its first page is fetched (best effort; a 401 from a provider with `requireAuthForCapabilities` is fine) and up to 30 capability names (64 characters) and descriptions (160) are kept for search.

The three requests share one deadline of 20 seconds (each also has its own 10). With these caps a listing's row stays near 24 KB at most (a test holds it under 32 KB).

**What this proves:** at the time of the check, whoever answers https requests for that origin served a well-formed discovery document naming that origin as its issuer, with endpoints on that host. **What it does not prove:** who runs the origin, that the provider's name or description is true, that the endpoints work, or anything about the service's behavior. A name is self-declared and proves nothing: "GitHub" on `github-tools.example` is a valid listing. The directory refuses names that read as addresses, but the only identity it checks is the host: nothing ranks by domain, so a look-alike domain under another suffix (`github.xyz`) named "GitHub" ranks with the real one, by the words and then by age.

Submitting the same origin again re-verifies it and refreshes the listing (or returns it as it is, when it was verified in the last 10 minutes). A failed submission leaves an existing listing as it was; only the scheduled re-check demotes listings. An opt-out found by a submission removes an existing listing at once. A removed listing that is submitted again comes back as a new listing: every new-listing cap applies, `listed_at` starts again, and it gets a new `listed` event; its history is kept, and its keys and connection details are compared with the removed row as a refresh would compare them, so a change sets `keys_changed_at` and `document_changed_at`.

**The issuer.** The issuer is what agents trust a listing for, so a new one is never taken on anyone's say-so. A document that names a different `issuer` is refused on submission as on refresh, and the listing goes `stale` (out of search); if the origin keeps serving it, the listing is removed after 7 days of failed checks. For 90 days after a removal the host can only be listed with the issuer the removed row had (`issuer_changed`, with the date from which a new issuer is accepted). 90 days outlasts the cycle in which a lapsed gTLD domain passes to someone else (up to 45 days of auto-renew grace, 30 of redemption and 5 of pending delete), and is more than ten times the 7 days after which a failing listing is removed, so opting out or letting checks fail is not a quicker way to a new issuer. It is not forever, because hosts change hands for good; a listing made after it still shows as changed against the removed row. An owner who moves to a new issuer is unlisted for about 97 days; that cost is accepted because issuers rarely change (an Entro Auth server's issuer is its `baseURL`).

### Names

A `provider_name` is read in NFKC form and must be words:

- **Characters:** letters, combining marks and digits in any script, spaces, and `&` (AT&T), `-` (Coca-Cola), `'` and `’` (McDonald's), `+` (Disney+), `!` (Yahoo!), `,` (lists), `(` and `)` (an environment, "Acme (Staging)") and `/` (AC/DC). Letters drawn as a dot or a colon (U+02D0, U+02D1, U+1427, U+A717–U+A719, U+A78F, U+10781, U+10782) are refused although they are letters. Anything else is refused with a message that names the character and its code point. No allowed character reads as the dot of a domain name.
- **Full stops:** only at the end of a word, and dropped from the stored and shown name ("Acme Inc." is "Acme Inc", "Ö. Bank" is "Ö Bank"). So "Node.js tools" and "Flights v2.1" are refused, as `stripe.com` is.
- **Scripts:** each word in one script, or in a combination UTS #39 allows at its "Highly Restrictive" level: Latin with Han, Hiragana and Katakana ("LINEヤフー", "楽天Edy", "PayPay銀行"), Latin with Han and Bopomofo, Latin with Han and Hangul ("KB국민은행"). Latin with Cyrillic or Greek ("PаyPal" with a Cyrillic "а") is refused. Digits and characters shared by scripts (the long-vowel mark "ー") do not count.
- **Not an address:** the name's words are refused when the last one is `com`, `net`, `org`, `edu`, `gov`, `mil`, `int`, `info` or `biz` after at least one other word ("stripe com", "Bank of America com"), or when the last two are a two-label ICANN suffix after at least one other word ("Acme Co UK"). Words that are top-level domains but also ordinary words in names are allowed: "Mistral AI", "Cash App", "Apple Store", "Stripe Communications". So "stripe io" and "acme pages dev" are accepted; the host is shown beside every name for that reason.

## Refresh and removal

A Cron Trigger runs every 15 minutes and re-checks due listings in rounds: it claims 20 listings (moving their `next_check_at` 15 minutes ahead in the statement that selects them, and taking only their hosts), checks them five at a time, reading each listing when its check starts, then claims the next 20. A round starts only while its worst case (four rounds of five checks, each at the 20-second deadline: 80 seconds) still fits in 12 minutes, and a run stops at 400 checks, so a run never claims what it cannot check. A check's result is saved only when the listing is still as the check read it (a random `write_id`, replaced on every write, must match), so a check that ends after an opt-out, a removal or another check saves nothing; an opt-out is written whatever was read, unless the listing is already removed. A check that throws is logged as `directory refresh: the check of <host> failed: …` and does not end the run; a run that dies leaves its claimed listings due again 15 minutes later.

- A verified listing is due 6 hours after its last check. At 400 checks per 15-minute run (38,400 a day), that interval holds for about 9,600 listings; with more, listings wait longer, longest-unchecked first. In the worst case, when every check runs to its 20-second deadline, a run checks 180 (nine rounds of 20).
- A failed check, or a document whose `issuer` differs from the stored one (see [The issuer](#how-a-listing-is-verified)), makes the listing `stale`: out of search at once, and re-checked after 30 minutes, then 1, 2 and 4 hours, then every 6 hours.
- A listing that has failed every check for 7 days is `removed`: no longer re-checked; the row and its history stay.
- A successful check makes it `verified` again and clears the failures.

400 is sized from the Workers Paid limits for one invocation (developers.cloudflare.com/workers/platform/limits/, developers.cloudflare.com/d1/platform/limits/): 1,000 D1 queries, of which a check uses two (it reads its listing, then saves the result and its events in one batch) and a run about 20 more (claims, a prune), so about 820; 10,000 subrequests, of which a check makes at most three outgoing requests; six connections open at once; 15 minutes of wall time for a Cron Trigger. `limits.cpu_ms` is 60,000 in `wrangler.jsonc` (Cron Triggers on a schedule under an hour may use up to 5 minutes; the default is 30 seconds); CPU per check has not been measured on Workers (see [After deployment](#after-deployment)). **The directory needs Workers Paid:** on Workers Free (50 subrequests, 50 D1 queries, 10 ms of CPU per invocation) a run would stop after a few checks.

Every state change is an event in the listing's history (`listed`, `restored`, `document_changed`, `keys_changed`, `stale`, `removed`, `opted_out`). A key change, a connection change, `stale` or `restored` within 24 hours of the latest event of its kind updates that event instead of adding a row, whatever happened in between: `repeats` counts them, `first_at` (ISO time) keeps the first time, and a key change keeps its first `before` and the latest `after`. `listed`, `removed` and `opted_out` always get their own row. The history keeps the latest 50 events per host, and never drops the first `listed` event, the first key change or the latest key change. Apart from the history, every key set seen for a host is kept with when it was first and last seen, at most 20 per host, never dropping the first one seen or the latest: keys A, then X, then A again show as two key sets and one key-change event with `repeats: 2`.

There is no public `DELETE`. An origin leaves the directory by:

- **no longer serving the document**: out of search at the first failed check, removed after 7 days of failed checks; or
- **opting out**: serving the document with the response header `X-Robots-Tag: noindex` (or `none`), unscoped or scoped to this directory (`X-Robots-Tag: entro-auth-directory: noindex`). A new submission is refused. An existing listing is removed at its next scheduled check, or at once when someone submits the origin, with an `opted_out` event. This is the header's existing meaning ("do not list this in an index"); the protocol document needs no new field.
  - A robot scope applies to its own directive only: `googlebot: noindex` is ignored, while `googlebot: nofollow` followed by `noindex` (on the same or another header line) opts out. Several header lines reach a Worker joined into one value, so a scope cannot be told from a separate line that follows it; reading each directive on its own errs toward honoring an opt-out (`googlebot: nofollow, noindex` opts out too).
  - A site that sends `noindex` on every response (some hosts do so on API routes or preview deployments) opts out by doing so; honoring only the scoped form is the alternative, and is a decision for the owner.
  - A removed listing's last verified document stays readable at `GET /api/providers/<host>`, with its state.

## Threat notes

### Outgoing requests

Every request the directory makes (discovery document, `jwks_uri`, capability list) goes through one function, `fetchJson` in `src/fetch.ts`:

- `https:` only, no credentials in the URL, the default port only;
- the hostname must be a public DNS name: IP literals in any spelling the URL parser accepts (`2130706433`, `0x7f.0.0.1`, `[::1]`), single-label names, names ending with a dot, special-use names (`.localhost`, `.local`, `.internal`, `.test`, `.invalid`, `.example`, `.onion`, `.alt`, `.arpa`), names under no known public suffix (`.corp`, `.lan`), public suffixes themselves, and the directory's own zone and its reserved hosts (see below) are refused;
- `redirect: "manual"`, and a redirect is a failure;
- a 10 second timeout over the whole exchange: the body is read racing the same abort signal, and the reader is cancelled when it fires, so a body that never finishes cannot hold a check;
- only status 200 with a JSON content type (`application/json` or `application/*+json`) is read;
- the body is read as a stream and abandoned past 256 KiB (and refused up front when `Content-Length` says more);
- the body must be UTF-8 JSON whose top level is an object.

The URLs a document chooses (`jwks_uri`, `endpoints.capabilities`) must be on the issuer's host or its subdomains and pass the same checks, so a document cannot point the directory at a third party.

**What this does not cover.** A Worker cannot resolve DNS before it fetches, so the rules above cannot catch a public name whose DNS points at a private address. Cloudflare documents that a Worker's `fetch()` to a hostname resolving to `10.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `::1/128`, `fc00::/7` or `fe80::/10` (among others) is blocked with error 1016, with or without `global_fetch_strictly_public` (developers.cloudflare.com/workers/runtime-apis/fetch/#outbound-fetch-ip-protections). The directory relies on that; nothing more is claimed.

### The directory's own zone

Inside the directory, `entroauth.com` counts as a public suffix: every `<slug>.entroauth.com` is its own registrable domain, as the hosted service gives each tenant one. So the zone itself cannot be listed, a tenant never answers a query for the zone or for a sibling (`lookupByUrl("https://www.entroauth.com")` finds nothing), and each tenant has its own five-listing cap. The hosts that belong to Entro Auth itself, and everything under them, are never listed: `api`, `auth`, `customers`, `dash`, `demo`, `directory`, `kv`, `mcp`, `www` (`RESERVED_ZONE_LABELS` in `src/hosts.ts`).

Tenants are served by another Worker on the route `*.entroauth.com/*` in this same zone. The Worker sets the `global_fetch_strictly_public` compatibility flag. Without it, "same-zone global `fetch()` requests go directly to the zone's origin server, ignoring Workers mapped to the URL and bypassing Cloudflare security settings"; with it, "requests to a Worker's own zone route through Cloudflare's public front door so Cloudflare WAF, Access, and Worker routes apply" (developers.cloudflare.com/workers/configuration/compatibility-flags/). The routing pages say that routes "cannot be the target of a same-zone `fetch()` call" (developers.cloudflare.com/workers/configuration/routing/) and that service bindings are the only way between Workers on one zone (developers.cloudflare.com/workers/configuration/routing/custom-domains/); those pages describe the default, and Cloudflare's error 1042, "Worker tried to fetch from another Worker on the same zone, which is only supported when the global_fetch_strictly_public compatibility flag is used" (developers.cloudflare.com/workers/observability/errors/), says the flag lifts it. So with the flag the directory fetches a tenant's `/.well-known/agent-configuration` like any other origin, through the tenant Worker, under the same rules. **This is untested:** the flag "has no effect in local `workerd`", so it can only be confirmed after deployment (checklist step 6). If it fails, the fallback is a service binding to `entro-auth-cloud`; Cloudflare does not document which host the target sees in a request sent through a binding, which would have to be checked first.

### Limits and cost

- **Per client** (the `CF-Connecting-IP` address; IPv6 by /64; a missing header shares one bucket): submissions through the `SUBMIT_LIMITER` Rate Limiting binding (5 a minute, counted at each Cloudflare location, approximately, without a D1 write, so up to about 300 an hour per location); without the binding, a D1 counter of 20 an hour. Reads (search, the recent list, a listing) through `SEARCH_LIMITER` (120 a minute) after the edge cache; without it reads are not limited. The bindings are documented at developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ (periods of 10 or 60 seconds; counts "are eventually consistent"); which plans include them is not documented.
- **Per host:** only failed verifications count, 6 an hour; past that, submissions for the host are refused without a fetch until the hour ends. Each submission takes one of the six before it fetches and gives it back unless its check failed, so at most six fetches of a host run at once and concurrent submissions cannot pass the limit together. A third party cannot use up a live host's allowance, because its submissions succeed and give theirs back. A listing verified in the last 10 minutes is returned as it is, without fetching, so submissions make the directory fetch a live host at most once per 10 minutes.
- **Per registrable domain:** at most 5 listings that are not removed. A provider rarely runs more than a few separate services on subdomains; five leaves room for that while one domain cannot fill a page of results (other domains can; see "What flooding costs"). On a shared parent that is not in the Public Suffix List (`glitch.me`), five tenants fill the domain and a sixth cannot be listed; that is not closed.
- **New listings per day**, for new listings and for removed listings coming back: 10 per client address, 20 per address block (an IPv4 /24 or an IPv6 /48), and 50 per network (the autonomous system in `request.cf.asn`, which a client cannot set; without one, the IPv4 /16 or IPv6 /32 around the address, about what one operator holds, so a missing ASN never skips the cap). An IPv4 address carried in IPv6 (`::ffff:198.51.100.7`, in any spelling) counts as that IPv4 address. Each allowance is taken before the origin is fetched, by one statement that adds one only while the count is under the cap (`reserve` in `src/store.ts`: an upsert whose `DO UPDATE … WHERE count < cap RETURNING count` returns no row when the cap is reached), and given back once, by that submission only, when nothing is listed (a failed check, an opt-out, a refusal, an error). The per-domain cap and the daily total are checked again by the statement that inserts the listing, so concurrent submissions cannot pass any cap together. The windows are UTC days, not rolling 24 hours, so across midnight one address can make up to 20 new listings in a short time (10 before, 10 after), one block 40 and one network under pressure 100; the daily total of 500 is a rolling 24 hours and holds.
- **The per-network cap applies only once 250 listings (half the daily total) were made in the last 24 hours.** From then on a network whose count for the day is over 50 gets no more new listings, so one network cannot use up the second half of the day's allowance and at least five networks are needed to do so. The rule is checked when the allowance is taken and again by the statement that inserts the listing, so submissions that were already running when the day's total reached 250 are held to it too (a network that submits 300 at once gets 250). Below 250 it is not applied, because it costs honest users: everyone behind one large cloud or carrier network shares one count, and a cap at all times would let one customer there block the others for a day. The count is kept from the start of the day either way, so a network that made 50 or more before the threshold is refused at once after it. The count includes reservations of checks still in progress. When the network's settled listings for the day are under 50, the refusal says that checks in progress hold the rest and sets `Retry-After` to the verification deadline (20 seconds), since those checks may give their reservations back; when settled listings fill it, `Retry-After` runs to the end of the UTC day. Holding a network's allowance takes 50 checks in flight at all times, each stalled up to the 20-second deadline by origins the holder controls: about 150 submissions a minute, so about 30 addresses at the 5-a-minute submission limit, in at least three /24 blocks of that network (each address and block can hold at most 10 and 20), and since a host may fail 6 times an hour, about 1,500 hostnames an hour. It works only past 250 listings in the day and only against the holder's own network.
- **What flooding costs.** Tenants under a platform suffix such as `pages.dev` are free and each is its own registrable domain, so the 5-per-domain cap does not slow an actor who uses them. To use up the 500 a day, one actor needs addresses in about 13 /24 blocks inside one network for the first 250, then five more networks with three /24 blocks each for the rest (about 28 /24 blocks in six networks). That stops new listings for everyone until the 24 hours pass; existing listings, refreshes and search are not affected. Filling a page of results is cheaper: one address may add 10 new listings a day (on ten free platform tenants, or on two registrable domains of its own), enough to fill most of the 10 results for a query that no existing listing answers better (ties go to the older listing, so a flood ranks below established listings with the same score, not above them).
- **Growth alarm (last resort):** at 500 new listings in 24 hours across the directory, new listings are refused (`503`) and the Worker logs `directory growth alarm: …` (visible in Workers Logs; an alert on it is a deployment step). Refreshes and re-submissions of existing listings go on.
- Search and the recent list select only the columns they return; a refresh claims hosts only and reads one listing at a time. The submission body is capped at 4 KiB. `POST` sends no CORS headers and requires `Content-Type: application/json`, so other sites' pages cannot submit from a visitor's browser.

### Untrusted text

`provider_name`, `description`, capability text and `last_error` (which can carry origin-supplied header values and exception text) are shown to agents and people. They are Unicode-normalized (NFC); control characters become spaces; the whole format category (`\p{Cf}`: bidirectional controls, zero-width characters, the soft hyphen, tag characters U+E0000–E007F), every default-ignorable code point (variation selectors, the combining grapheme joiner, the Hangul fillers U+115F, U+1160, U+3164, U+FFA0) and the blank Braille pattern U+2800 are removed; whitespace is collapsed; the length is capped. They are stored and returned as plain JSON strings and never rendered as HTML, and every API response carries `X-Content-Type-Options: nosniff`.

### Public suffixes

Before the SDK asked for exact hosts, its `lookupByUrl` asked the directory with a hostname and accepted the first result whose issuer host equaled it, ended with `.` + it, or was a suffix of it (`hostname.endsWith("." + issuerHost)`), with `www.` stripped from both and no knowledge of public suffixes. Left alone, that lets a listing on a host anyone can register under a shared suffix answer for another party:

| Request | Listing | SDK rule alone | This directory |
| --- | --- | --- | --- |
| `pages.dev` | `attacker.pages.dev` | accepted (subdomain) | not returned: exact host only, and `pages.dev` is a public suffix |
| `github.io` | `evil.github.io` | accepted (subdomain) | not returned |
| `victim.github.io` | `github.io` | accepted (parent) | cannot exist: a public suffix cannot be listed |
| `glitch.me` | `t1.glitch.me` | accepted (subdomain) | not returned: exact host only |
| `auth.example.com` | `auth.example.com.attacker.net` | rejected | not returned |
| `dev` (one word) | `x.pages.dev` | accepted (subdomain) | left out of word results |

The rule uses the Public Suffix List with its private section, with `entroauth.com` added (see above), through `tldts` (the same library and version `packages/sso` uses, about 140 KB minified in the bundle). The list covers what it lists: a shared-hosting service that is not in the list is not protected, and a newly added suffix is only known after `tldts` is updated.

**On the SDK side** (`packages/agent/src/directory.ts`): the SDK asks `/api/providers/<host>` for the exact host it was given (`www.` included) and refuses a listing for any other host, so it does not depend on this directory's rule. It uses a listing only as a pointer: it refuses one that is not `verified`, fetches the origin's own `/.well-known/agent-configuration` with its usual same-origin checks, refuses it when the origin's issuer differs from the listing's, and never sends a request to the endpoints in the directory's copy. It never resolves a URL by a provider's name, and a name selects a provider only when exactly one the user chose has it.

## Layout

```
directory/
  src/index.ts       Worker entry (default export only)
  src/directory.ts   request handler, submission, refresh job, rate limits
  src/verify.ts      reading and checking an origin (paths, opt-out, JWKS, capabilities)
  src/fetch.ts       the guarded outgoing fetch
  src/hosts.ts       hostname rules and public-suffix matching
  src/document.ts    discovery document, JWK Set and text validation
  src/search.ts      host and text search, ranking
  src/store.ts       D1 queries
  migrations/        D1 schema (plain SQL)
  web/               the front end (Vite, React, Tailwind, Iris UI), built to web/dist
  web/scripts/sync-iris.mjs   re-syncs the Iris UI components from the registry
  test/              vitest, over Node's in-memory SQLite
```

## Local development

From the repository root:

```sh
pnpm vitest run --project directory           # the tests
pnpm --filter @entro-auth-services/directory typecheck
```

The tests run the Worker's handler with injected `fetch` (no network) against an in-memory SQLite database with `migrations/` applied, through a D1-shaped wrapper (`test/sqlite-d1.ts`) that enforces D1's documented per-query limits through SQLite's own limits (50-byte LIKE patterns, 100 bound parameters, 100 KB statements, 2 MB rows, 100 columns, 127 function arguments, and 50 MB per result), so a query D1 would refuse fails in the tests too. That exercises the SQL as written on SQLite, not D1 itself. They include the SDK's own `searchDirectory` and `lookupByUrl` running against the handler. Against a real local D1 under `wrangler dev --local` (workerd, Wrangler 4.176.x, no login), a scratch Worker wrapping `createDirectory` with a stand-in provider ran the migration (FTS5 table and triggers included), three submissions and a failed one (the reservations, given back for the failure; the conditional insert with its events and key set in one `batch`, with the FTS triggers), text search over the index, a scheduled refresh (`claimDue`'s `UPDATE … RETURNING`, `saveVerified` and `saveFailure` batches) and the recent list. Concurrent submissions were not run on D1; the tests run them on SQLite.

Wrangler is not a dependency of this repository. With a Wrangler you have installed, a local D1 and `wrangler dev` need no Cloudflare login:

```sh
cd directory
wrangler d1 migrations apply entro-auth-directory --local --persist-to .wrangler/state
wrangler dev --local --persist-to .wrangler/state --test-scheduled
curl 'http://localhost:8787/api/search?intent=example.com'
curl -X POST 'http://localhost:8787/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*'
```

The scheduled run is triggered through `/cdn-cgi/handler/scheduled`: with static assets configured, `/__scheduled` is answered by the single-page fallback and runs nothing.

A `POST` under `wrangler dev` fetches real origins.

The front end:

```sh
pnpm --filter @entro-auth-services/directory web:build   # web/dist, which wrangler dev and deploy serve
pnpm --filter @entro-auth-services/directory web:dev     # Vite on :5173; /api and /healthz go to wrangler dev on :8787
```

## Web front end

A small single-page app in `web/`: React 19, Vite 8 and Tailwind 4 (the versions the docs site uses), built on [Iris UI](https://irisui.dev) with Entro Auth's brand (the mark blue as the one accent, amber for index numbers and log markers, Unbounded for display headings, Martian Mono for labels, hosts and numbers, Inter for text, a 32px hairline grid behind the hero; the same tokens as the docs site, in `web/src/styles.css`). Fonts are bundled from `@fontsource-variable`; nothing is loaded from another origin.

**Pages:** home (search with results as you type, how it works, recently verified listings), `/search?q=` (the query is in the URL), `/p/<host>` (record, endpoints, keys labelled by position, capabilities, history, and a "check again now" action), `/submit` (live validation with the Worker's own `refuseUrl`, then the verification steps with the server's real result; the document is read from the well-known path only), `/about` (listing, removal, what a listing proves and the API with copyable examples), a 404 page, and an error screen for render errors and pages that fail to load (React 19's `onUncaughtError`; no class component). The host is shown next to every name, on cards, in the palette and as the listing page's eyebrow. Lists carry one line on what "Verified" means and that names are self-declared. A listing whose keys or connection details changed in the last 7 days shows "Keys changed" or "Connection details changed" with the time on its card and page, and the page explains what to do. ⌘K or Ctrl K opens a palette that searches listings. Light and dark follow the system until a choice is made.

**The API is the source of truth.** The front end calls `/api/search`, `GET /api/providers` (recent), `/api/providers/<host>` and `POST /api/providers`, and checks the shape of every answer (`web/src/api.ts`). Every listing value is rendered as text; a URL becomes a link only when it is https (`httpsHref`). `web/public/_headers` sets a Content-Security-Policy (`script-src 'self'`, no inline scripts: the theme is set before first paint by `web/public/theme-init.js`), `X-Frame-Options: DENY` and long caching for hashed assets.

**Iris components** are vendored into `web/src/components/iris/` by `web/scripts/sync-iris.mjs`, which fetches the items it names, and everything they depend on, from `https://irisui.dev/r/<item>.json` and writes them where their `target` says; it records the registry's `Last-Modified`, the time, the items and the npm packages they need in `web/src/components/iris/registry-sync.json`. Run `pnpm --filter @entro-auth-services/directory web:sync-iris` to re-sync, then check the diff and `package.json`. The files are kept exactly as Iris ships them (oxlint, oxfmt, cspell and knip skip the folder); change them in Iris. The current set was synced on 2026-12-21 from the registry built at 08:21 UTC that day, after Iris commit `b501286`. Used: `site-header`, `site-footer`, `search-field`, `command-palette` in a `dialog`, `badge`, `status-pill`, `skeleton`, `spinner`, `empty-state`, `alert`, `copy-field`, `code-block`, `tabs`, `timeline`, `stepper`, `input`, `button`, `section-header` and `theme-switch`, with their dependencies. The registry lists `@fontsource-variable/geist` for Iris's `foundation.css`; the app imports Iris's token, theme and animation files directly instead (as the docs site does) and uses the brand's fonts, so Geist is not installed.

Built from Iris pieces rather than taken whole: a result row is a link around Iris's `status-pill` and `badge` (Iris's `card` is an article with its own title, action and quick-look layout, not a whole-row link); the listing's record is a plain definition list. `site-header` has no slot for extra controls, so the theme switch sits in the footer and in the ⌘K palette, and the palette opens from the header's secondary action.

**Built sizes** (`vite build`, gzip): main bundle 141 KB (React, Motion, Base UI, the header and footer), CSS 20 KB, one chunk per page (home 2.4 KB, search 1.5 KB, listing 8.5 KB, submit 6.6 KB, about 15 KB), the palette 22 KB on first ⌘K, and the submit page's origin check 119 KB, which is the Worker's own hostname rules with the Public Suffix List and loads after the page (a submit pressed before it arrives waits for it). Fonts load only for the scripts a page uses.

## Backups

The full-text index is an FTS5 virtual table. Cloudflare's import and export page says "Export is not supported for virtual tables" (developers.cloudflare.com/d1/best-practices/import-export-data/); a later changelog adds that `wrangler d1 export --compatibility sqlite3_cli_only` exports such a database for the SQLite command line, and that the result "cannot import … back into D1" (developers.cloudflare.com/changelog/post/2026-11-12-d1-export-virtual-tables/). Recovery is therefore D1 Time Travel; to move the data to another D1 database, drop `listings_fts` and its triggers, export, import, and recreate them from the migration (the index rebuilds with `INSERT INTO listings_fts(listings_fts) VALUES ('rebuild')`).

## Deployment checklist

**Not done.** Nothing below has been run; the owner does it.

1. Create the database: `wrangler d1 create entro-auth-directory`, and put the printed id in `wrangler.jsonc` in place of the all-zero `database_id`.
2. Apply the schema: `wrangler d1 migrations apply entro-auth-directory --remote`.
3. Reserve the host. The `entroauth.com` zone has a wildcard route `*.entroauth.com/*` to the hosted service's Worker, and a route runs in front of a custom domain. Before deploying:
   - add a route `directory.entroauth.com/*` with **no Worker** (an exclusion route), as `mcp.` and `demo.` have;
   - reserve the label `directory` in the hosted service, as `mcp` and `demo` are, so no tenant can claim it.
4. Build the front end: `pnpm --filter @entro-auth-services/directory web:build` (it writes `web/dist`, which `assets` in `wrangler.jsonc` serves; `wrangler deploy` fails without it). `/api/*` and `/healthz` run the Worker first; every other path is a static asset, with `index.html` for unknown page paths (`not_found_handling: "single-page-application"`, developers.cloudflare.com/workers/static-assets/routing/single-page-application/).
5. The account must be on Workers Paid (see [Refresh and removal](#refresh-and-removal)). The two Rate Limiting bindings in `wrangler.jsonc` use namespace ids `4101` and `4102`; change them if those are taken in the account.
6. Deploy: `wrangler deploy` from `directory/`. This uploads the static assets and attaches the custom domain `directory.entroauth.com`, the Cron Trigger (`*/15 * * * *`), the Rate Limiting bindings and the `global_fetch_strictly_public` flag from `wrangler.jsonc`, with `workers_dev` and `preview_urls` off.
7. Check: open `https://directory.entroauth.com`, `curl https://directory.entroauth.com/healthz`; list a known provider with `POST /api/providers` and search for it; submit a tenant of the hosted service (`https://<slug>.entroauth.com` with an agent-auth document) to confirm that same-zone fetches reach the tenant Worker (see [The directory's own zone](#the-directorys-own-zone)).
8. Add alerts on the log lines `directory growth alarm`, `directory refresh:` and `directory error on` (Workers Logs or a Logpush destination).
9. Work through [After deployment](#after-deployment).

## After deployment

These can only be confirmed on Cloudflare, in this order:

1. **The route.** `curl -i https://directory.entroauth.com/healthz` answers `ok` from this Worker: the zone's wildcard route `*.entroauth.com/*` does not capture the host (checklist step 3).
2. **The static headers.** A page path served by the SPA fallback (`/p/example.com`) carries the `Content-Security-Policy` and `X-Frame-Options` from `web/public/_headers`, and `/_headers` itself answers 404, not the file.
3. **HSTS** is on for the zone (SSL/TLS, Edge Certificates), so the site is never reached over plain http.
4. **Pseudo IPv4** is not set to "Overwrite headers" (Network settings): with it, `CF-Connecting-IP` holds a made-up IPv4 address for IPv6 clients and the per-client and per-block caps count the wrong thing.
5. **Fetching other Cloudflare sites.** Submit a provider that is behind Cloudflare and is not on this account. It must not answer 409 (Cloudflare's error 1024, which the directory reports as such in the error text).
6. **The tenant fetch.** Submit a hosted-service tenant (`https://<slug>.entroauth.com` serving an agent-auth document) and confirm it is listed, which shows that `global_fetch_strictly_public` routes same-zone fetches to the tenant Worker (see [The directory's own zone](#the-directorys-own-zone)).
7. **FTS5 on D1.** Search for listings whose names use accents, CJK and capability words, and compare with local results: the tokenizer (`unicode61 remove_diacritics 2`) should behave as in local SQLite.
8. **CPU per check.** From Workers Logs, divide a scheduled run's CPU time by the checks it made (the run returns `{ checked }`). Lower `limits.cpu_ms` towards a few times the measured need, or raise `MAX_CHECKS_PER_RUN` if there is room in both CPU and D1 queries.

The SDK points at this directory by default, reads it only for an explicit search or listing lookup, and treats any answer that does not conform (as the host gives until the Worker is deployed) as "directory unavailable", which leaves discovery by URL unaffected.
