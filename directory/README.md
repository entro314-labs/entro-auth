# Agent directory

A public list of services that implement the [Agent Auth Protocol](https://agentauthprotocol.com): an Entro Auth server with the `agentAuth()` plugin, or any other implementation. An AI agent asks it for a provider by intent ("book a flight") or by host ("github.com") instead of being given the provider's URL.

It is a Cloudflare Worker (`src/`, no framework) with a D1 database (`migrations/`) and a web front end (`web/`, React on Iris UI, served by the same Worker as static assets), meant for `https://directory.entroauth.com`. **It is not deployed yet**; see [Deployment checklist](#deployment-checklist).

The agent SDK (`@entro-auth/agent`) already reads a directory when `directoryUrl` is set. This Worker implements the contract that client fixes: `searchDirectoryFull`, `lookupByUrl` and `discoverProvider` in `packages/agent/src/discovery.ts`.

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
        "checked_at": "2026-12-21T18:00:00.000Z"
      }
    }
  ]
}
```

Each provider carries the fields of its discovery document that the SDK reads, as the directory last verified them, `url`, the origin it was listed under, and `directory`, the directory's own record (clients that only read the document fields ignore it). `jwks_uri` is left out when the document has none. URLs are returned in the URL parser's normalized form. Only listings in state `verified` are returned. `limit` defaults to 10 and is clamped to 1–50; `intent` is required, at most 200 characters.

The intent is read one of two ways:

- **A host.** One word with a dot, or a URL (`github.com`, `https://www.example.com/x`). The host is derived as the SDK's `extractHostname` does it (lowercased, `www.` dropped), except that only a leading `http://` or `https://` counts as a scheme (the SDK reads anything starting with `http` as a URL, which would let `http-gateway.example.com` fail to parse and fall through to text search), and matched on hosts only, never on names or descriptions: the listing on that host first, then listings on its subdomains inside the same registrable domain, shorter hosts first. A public suffix (`github.io`, `pages.dev`, `co.uk`) matches nothing. See [Public suffixes](#public-suffixes).
- **Text.** Anything else is split into lowercase words (letters and digits, two characters or more, a few stopwords dropped, at most eight, each cut to 32 characters). Candidates come from an SQLite FTS5 index (each word as a prefix); the ranking is done in SQL over every candidate and the limit applies after it:
  1. a word equal to the listing's brand label ranks the listing above every listing without one: the first label of its registrable domain (`github` for `api.github.com`), but only for a domain registered directly under an ICANN suffix. A host under a platform suffix (`github.pages.dev`, `github.workers.dev`) or a tenant of `entroauth.com` has none, since whoever signs up first chooses that name. So a brand search finds the brand's own domain before listings that merely use the name. Two ICANN domains with the same label (`github.com`, `github.xyz`) both rank there, and the older listing comes first;
  2. then a score per word, its best field: name 4, host 3, description 2, capability names and descriptions 1, plus 8 when all the words appear together in the name;
  3. then the older listing first, then the host.
  For a one-word intent, listings whose host ends with `.<word>` are left out: the SDK would take them for that word read as a hostname (a listing on `x.dev` for the word `dev`).

Responses carry `Access-Control-Allow-Origin: *` (no credentials) and `Cache-Control: public, max-age=60`.

### `GET /api/providers/<host>`

One listing in any state, with `state`, `discovery_url`, `listed_at`, `verified_at`, `checked_at`, `next_check_at`, `consecutive_failures`, `failing_since`, `last_error` (cleaned and capped like every other text), `provider` (as in search), `capabilities` (`[{ name, description }]` from the provider's public capability list), `jwk_thumbprints` and the 50 most recent `history` events. 404 when there is none.

### `POST /api/providers`

```sh
curl -X POST https://directory.entroauth.com/api/providers \
  -H 'content-type: application/json' \
  -d '{"url":"https://service.example"}'
```

Asks the directory to read an origin's discovery document and list it. `201` with the listing when new; `200` when an existing listing was refreshed, or returned as it is because it was verified in the last 10 minutes; `422` with `{ error, message }` when verification failed or the origin opted out; `400` for a URL the directory will not fetch; `409` when the domain already has five listings; `429` with `Retry-After` past a rate limit; `503` while new listings are paused (see [Limits](#limits-and-cost)). Only `url` is read from the body; no field of a submission reaches storage.

### `GET /api/providers?limit=<n>`

The most recently verified listings, in the same shape as search (default 12, at most 50).

### `GET /healthz`

`ok`. Every other path is the web front end: a static asset, or `index.html` for a page path (see [Web front end](#web-front-end)). The Worker answers `/api/*` and `/healthz` only.

## How a listing is verified

The submission names an origin; the origin's own document is the proof.

1. The directory fetches `{origin}/.well-known/agent-configuration`. When nothing is served there (a non-200 status, a redirect, or a non-JSON content type such as an HTML catch-all), it fetches `{origin}/api/auth/agent-configuration`, where an Entro Auth server with `agentAuth()` answers by default: the plugin does not serve the well-known path itself, the app adds that route (`docs/content/docs/plugins/agent-auth.mdx`). No other path is tried.
2. The document must be a JSON object with:
   - `version`: a short identifier;
   - `issuer`: an https URL whose origin equals the submitted origin, without credentials, query or fragment. It may have a path, since an Entro Auth server's issuer is its `baseURL` (`https://host/api/auth` by default);
   - `provider_name` (required) and `description` (optional): cleaned as untrusted text (see [Untrusted text](#untrusted-text)) and capped at 100 and 500 characters. A `provider_name` that contains `://` or a word that reads as a domain name (`stripe.com`, `www.github.com`, `x.pages.dev`) is refused: a name that looks like an address could pass for another service wherever names and URLs meet;
   - `algorithms`, `modes`, `approval_methods`: arrays of at most 16 short identifiers;
   - `endpoints`: 1–32 snake_case names, each an https URL on the issuer's host or a subdomain of it, without credentials, port or fragment;
   - `jwks_uri` (optional): the same rule as an endpoint.
   Other members are ignored and not stored. Every URL (`issuer`, endpoints, `jwks_uri`) is stored in the URL parser's normalized form, and refused when its raw form differs from that in anything but letter case, an explicit `:443` or the trailing slash of an empty path: so nothing the parser strips (tabs, newlines, surrounding spaces), rewrites (`\` to `/`) or percent-encodes (a space, U+202E in a path) gets through.
3. When `jwks_uri` is present it is fetched under the same rules and must be a JWK Set of 1–32 keys with at least one RSA, EC or OKP public key, and no key may carry private or symmetric material (`d`, `p`, `q`, `dp`, `dq`, `qi`, `oth`, `k`, or `kty: "oct"`). The RFC 7638 SHA-256 thumbprints of the public keys are stored; a change shows up as a `keys_changed` event in the listing's history.
4. When `endpoints.capabilities` is present, its first page is fetched (best effort; a 401 from a provider with `requireAuthForCapabilities` is fine) and up to 50 capability names and descriptions are kept for search.

**What this proves:** at the time of the check, whoever answers https requests for that origin served a well-formed discovery document naming that origin as its issuer, with endpoints on that host. **What it does not prove:** who runs the origin, that the provider's name or description is true, that the endpoints work, or anything about the service's behavior. A name is self-declared and proves nothing: "GitHub" on `github-tools.example` is a valid listing. The directory refuses names that read as addresses and ranks a listing whose own registered domain is named by the search above listings that only use the name, but the only identity it checks is the host, and a look-alike domain under another ICANN suffix (`github.xyz`) ranks with the real one, by age.

Submitting the same origin again re-verifies it and refreshes the listing (or returns it as it is, when it was verified in the last 10 minutes). A failed submission leaves an existing listing as it was; only the scheduled re-check demotes listings. An opt-out found by a submission removes an existing listing at once.

## Refresh and removal

A Cron Trigger runs every 15 minutes and checks every due listing, up to 900 per run, the longest-unchecked first, five at a time. Before a run checks a listing it claims it by moving its `next_check_at` an hour ahead in the same statement that selects it, so a run that is cut short neither repeats nor blocks: its unfinished listings are due again an hour later.

- A verified listing is due 6 hours after its last check. With 900 checks per 15-minute run (86,400 a day), that interval holds for up to about 21,000 listings; with more, listings wait longer, oldest first.
- A failed check, or a document whose `issuer` differs from the stored one, makes the listing `stale`: out of search at once, and re-checked after 30 minutes, then 1, 2 and 4 hours, then every 6 hours.
- A listing that has failed every check for 7 days is `removed`: no longer re-checked; the row and its history stay. Submitting the origin again restores it.
- A successful check makes it `verified` again and clears the failures.

900 is sized from the Workers Paid limits for one invocation: 1,000 D1 queries (a check makes one D1 batch, which counts as one query) and 10,000 subrequests (a check makes at most four outgoing requests), with six connections open at once and 15 minutes of wall time for a Cron Trigger (developers.cloudflare.com/workers/platform/limits/, developers.cloudflare.com/d1/platform/limits/). The CPU a check uses has not been measured on Workers; a run stops starting checks after 12 minutes of wall time, and one check that throws (a D1 error, say) is logged as `directory refresh: the check of <host> failed: …` and does not end the run. **The directory needs Workers Paid:** on Workers Free (50 subrequests, 50 D1 queries, 10 ms of CPU per invocation) a run would stop after a dozen checks.

Every state change is an event in the listing's history (`listed`, `restored`, `document_changed`, `keys_changed`, `stale`, `removed`, `opted_out`).

There is no public `DELETE`. An origin leaves the directory by:

- **no longer serving the document** at either path: out of search at the first failed check, removed after 7 days of failed checks; or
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

- **Per client** (the `CF-Connecting-IP` address; IPv6 by /64; a missing header shares one bucket): submissions through the `SUBMIT_LIMITER` Rate Limiting binding (5 a minute, counted at each Cloudflare location, approximately, without a D1 write, so up to about 300 an hour per location); without the binding, a D1 counter of 20 an hour. Searches through `SEARCH_LIMITER` (120 a minute); without it searches are not limited, and responses carry `Cache-Control: public, max-age=60`. The bindings are documented at developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ (periods of 10 or 60 seconds; counts "are eventually consistent"); which plans include them is not documented.
- **Per host:** only failed verifications count, 6 an hour; past that, submissions for the host are refused without a fetch until the hour ends. A third party cannot use up a live host's allowance, because its submissions succeed. A listing verified in the last 10 minutes is returned as it is, without fetching, so submissions make the directory fetch a live host at most once per 10 minutes.
- **Per registrable domain:** at most 5 listings that are not removed. A provider rarely runs more than a few separate services on subdomains; five leaves room for that while one domain cannot fill a page of results.
- **Per client, new listings:** 10 a day. Under a platform suffix such as `pages.dev` each tenant is its own registrable domain, so the domain cap does not bound one person with many tenants; this does, per address.
- **Growth alarm:** at 500 new listings in 24 hours across the directory, new listings are refused (`503`) and the Worker logs `directory growth alarm: …` (visible in Workers Logs; an alert on it is a deployment step). Refreshes and re-submissions of existing listings go on.
- Search and the recent list select only the columns they return. The submission body is capped at 4 KiB. `POST` sends no CORS headers and requires `Content-Type: application/json`, so other sites' pages cannot submit from a visitor's browser.

### Untrusted text

`provider_name`, `description`, capability text and `last_error` (which can carry origin-supplied header values and exception text) are shown to agents and people. They are Unicode-normalized (NFC); control characters become spaces; the whole format category (`\p{Cf}`: bidirectional controls, zero-width characters, the soft hyphen, tag characters U+E0000–E007F), every default-ignorable code point (variation selectors, the combining grapheme joiner, the Hangul fillers U+115F, U+1160, U+3164, U+FFA0) and the blank Braille pattern U+2800 are removed; whitespace is collapsed; the length is capped. They are stored and returned as plain JSON strings and never rendered as HTML, and every API response carries `X-Content-Type-Options: nosniff`.

### Public suffixes

The SDK's `lookupByUrl` asks the directory with a hostname and accepts the first result whose issuer host equals it, ends with `.` + it, or is a suffix of it (`hostname.endsWith("." + issuerHost)`), with `www.` stripped from both and no knowledge of public suffixes. Left alone, that lets a listing on a host anyone can register under a shared suffix answer for another party:

| Request | Listing | SDK rule alone | This directory |
| --- | --- | --- | --- |
| `pages.dev` | `attacker.pages.dev` | accepted (subdomain) | not returned: `pages.dev` is a public suffix |
| `github.io` | `evil.github.io` | accepted (subdomain) | not returned: `github.io` is a public suffix |
| `victim.github.io` | `github.io` | accepted (parent) | cannot exist: a public suffix cannot be listed, and parents are never returned |
| `amazonaws.com` | `bucket.s3.amazonaws.com` | accepted (subdomain) | not returned: different registrable domain |
| `auth.example.com` | `auth.example.com.attacker.net` | rejected | not returned |
| `dev` (one word) | `attacker.pages.dev` | accepted (subdomain) | left out of text results |

The rule uses the Public Suffix List with its private section, with `entroauth.com` added (see above), through `tldts` (the same library and version `packages/sso` uses, about 140 KB minified in the bundle). The list covers what it lists: a shared-hosting service that is not in the list is not protected, and a newly added suffix is only known after `tldts` is updated.

**What remains on the SDK side** (to be fixed in the SDK, not here): `lookupByUrl` trusts whatever directory it is pointed at. With a directory that does not apply this rule, or a `directoryUrl` an attacker controls, it accepts `attacker.pages.dev` for `pages.dev` and a parent issuer for a child host; it takes the first acceptable result in the directory's order rather than preferring an exact match; it conflates `www.example.com` with `example.com`; and it uses the returned `endpoints` as given, without fetching the origin's own document to confirm them. Its `resolveConfig` also matches a `provider_name` before it checks whether the input is a URL, so a cached listing named after a URL could answer for that URL; the directory now refuses such names, but the SDK should not depend on that.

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

The tests run the Worker's handler with injected `fetch` (no network) against an in-memory SQLite database with `migrations/` applied, through a D1-shaped wrapper (`test/sqlite-d1.ts`) that enforces D1's documented per-query limits through SQLite's own limits (50-byte LIKE patterns, 100 bound parameters, 100 KB statements, 2 MB rows, 100 columns, 127 function arguments), so a query D1 would refuse fails in the tests too. That exercises the SQL as written on SQLite, not D1 itself. They include the SDK's own `searchDirectoryFull` and `lookupByUrl` running against the handler. Against a real local D1 under `wrangler dev --local` (workerd, Wrangler 4.176.x, no login), a scratch Worker wrapping `createDirectory` with a stand-in provider ran the migration (FTS5 table and triggers included), three submissions (the listing upsert and event inserts in one `batch`, with the FTS triggers), text search over the index, a scheduled refresh (`claimDue`'s `UPDATE … RETURNING`, `saveVerified` and `saveFailure` batches) and the recent list.

Wrangler is not a dependency of this repository. With a Wrangler you have installed, a local D1 and `wrangler dev` need no Cloudflare login:

```sh
cd directory
wrangler d1 migrations apply entro-auth-directory --local --persist-to .wrangler/state
wrangler dev --local --persist-to .wrangler/state --test-scheduled
curl 'http://localhost:8787/api/search?intent=example.com'
curl 'http://localhost:8787/__scheduled?cron=*/15+*+*+*+*'
```

A `POST` under `wrangler dev` fetches real origins.

The front end:

```sh
pnpm --filter @entro-auth-services/directory web:build   # web/dist, which wrangler dev and deploy serve
pnpm --filter @entro-auth-services/directory web:dev     # Vite on :5173; /api and /healthz go to wrangler dev on :8787
```

## Web front end

A small single-page app in `web/`: React 19, Vite 8 and Tailwind 4 (the versions the docs site uses), built on [Iris UI](https://irisui.dev) with Entro Auth's brand (the mark blue as the one accent, amber for index numbers and log markers, Unbounded for display headings, Martian Mono for labels, hosts and numbers, Inter for text, a 32px hairline grid behind the hero; the same tokens as the docs site, in `web/src/styles.css`). Fonts are bundled from `@fontsource-variable`; nothing is loaded from another origin.

**Pages:** home (search with results as you type, how it works, recently verified listings), `/search?q=` (the query is in the URL), `/p/<host>` (record, endpoints, keys, capabilities, history, and a "check again now" action), `/submit` (live validation with the Worker's own `refuseUrl`, then the verification steps with the server's real result), `/about` (listing, removal and the API with copyable examples), a 404 page, and an error screen for render errors and pages that fail to load (React 19's `onUncaughtError`; no class component). ⌘K or Ctrl K opens a palette that searches listings. Light and dark follow the system until a choice is made.

**The API is the source of truth.** The front end calls `/api/search`, `GET /api/providers` (recent), `/api/providers/<host>` and `POST /api/providers`, and checks the shape of every answer (`web/src/api.ts`). Every listing value is rendered as text; a URL becomes a link only when it is https (`httpsHref`). `web/public/_headers` sets a Content-Security-Policy (`script-src 'self'`, no inline scripts: the theme is set before first paint by `web/public/theme-init.js`), `X-Frame-Options: DENY` and long caching for hashed assets.

**Iris components** are vendored into `web/src/components/iris/` by `web/scripts/sync-iris.mjs`, which fetches the items it names, and everything they depend on, from `https://irisui.dev/r/<item>.json` and writes them where their `target` says; it records the registry's `Last-Modified`, the time, the items and the npm packages they need in `web/src/components/iris/registry-sync.json`. Run `pnpm --filter @entro-auth-services/directory web:sync-iris` to re-sync, then check the diff and `package.json`. The files are kept exactly as Iris ships them (oxlint, oxfmt, cspell and knip skip the folder); change them in Iris. The current set was synced on 2026-12-21 from the registry built at 08:21 UTC that day, after Iris commit `b501286`. Used: `site-header`, `site-footer`, `search-field`, `command-palette` in a `dialog`, `badge`, `status-pill`, `skeleton`, `spinner`, `empty-state`, `alert`, `copy-field`, `code-block`, `tabs`, `timeline`, `stepper`, `input`, `button`, `section-header` and `theme-switch`, with their dependencies. The registry lists `@fontsource-variable/geist` for Iris's `foundation.css`; the app imports Iris's token, theme and animation files directly instead (as the docs site does) and uses the brand's fonts, so Geist is not installed.

Built from Iris pieces rather than taken whole: a result row is a link around Iris's `status-pill` and `badge` (Iris's `card` is an article with its own title, action and quick-look layout, not a whole-row link); the listing's record is a plain definition list. `site-header` has no slot for extra controls, so the theme switch sits in the footer and in the ⌘K palette, and the palette opens from the header's secondary action.

**Built sizes** (`vite build`, gzip): main bundle 141 KB (React, Motion, Base UI, the header and footer), CSS 21 KB, one chunk per page (home 2 KB, search 1 KB, listing 8 KB, submit 6 KB, about 15 KB), the palette 22 KB on first ⌘K, and the submit page's origin check 119 KB, which is the Worker's own hostname rules with the Public Suffix List and loads after the page. Fonts load only for the scripts a page uses.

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
8. Add an alert on the log line `directory growth alarm` (Workers Logs or a Logpush destination).

Pointing the SDK at the directory by default is a separate decision: once `directoryUrl` is set, the SDK turns direct discovery off unless `allowDirectDiscovery` is set, which changes released callers' behavior.
