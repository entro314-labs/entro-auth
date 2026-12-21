# Agent directory

A public list of services that implement the [Agent Auth Protocol](https://agentauthprotocol.com): an Entro Auth server with the `agentAuth()` plugin, or any other implementation. An AI agent asks it for a provider by intent ("book a flight") or by host ("github.com") instead of being given the provider's URL.

It is a Cloudflare Worker (`src/`, no framework) with a D1 database (`migrations/`), meant for `https://directory.entroauth.com`. **It is not deployed yet**; see [Deployment checklist](#deployment-checklist).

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
      "url": "https://skyways.example.com"
    }
  ]
}
```

Each provider carries the fields of its discovery document that the SDK reads, as the directory last verified them, and `url`, the origin it was listed under. `jwks_uri` is left out when the document has none. Only listings in state `verified` are returned. `limit` defaults to 10 and is clamped to 1–50; `intent` is required, at most 200 characters.

The intent is read one of two ways:

- **A host.** One word with a dot, or a URL (`github.com`, `https://www.example.com/x`). The host is derived as the SDK's `extractHostname` does it (lowercased, `www.` dropped), except that only a leading `http://` or `https://` counts as a scheme (the SDK reads anything starting with `http` as a URL, which would let `http-gateway.example.com` fail to parse and fall through to text search), and matched on hosts only, never on names or descriptions: the listing on that host first, then listings on its subdomains inside the same registrable domain, shorter hosts first. A public suffix (`github.io`, `pages.dev`, `co.uk`) matches nothing. See [Public suffixes](#public-suffixes).
- **Text.** Anything else is split into lowercase words (letters and digits, two characters or more, a few stopwords dropped, at most eight). Each listing scores, per word, its best field: name 4, host 3, description 2, capability names and descriptions 1; the whole intent appearing in the name adds 8. Ties go to the name, then the host. Listings the SDK would take for the intent read as a hostname (a listing on `x.dev` for the word `dev`) are left out unless the host rule allows them. At most 500 rows are read per query before ranking.

Responses carry `Access-Control-Allow-Origin: *` (no credentials) and `Cache-Control: public, max-age=60`.

### `GET /api/providers/<host>`

One listing in any state, with `state`, `discovery_url`, `listed_at`, `verified_at`, `checked_at`, `consecutive_failures`, `last_error`, `provider` (as in search), `capabilities` (`[{ name, description }]` from the provider's public capability list), `jwk_thumbprints` and the 50 most recent `history` events. 404 when there is none.

### `POST /api/providers`

```sh
curl -X POST https://directory.entroauth.com/api/providers \
  -H 'content-type: application/json' \
  -d '{"url":"https://service.example"}'
```

Asks the directory to read an origin's discovery document and list it. `201` with the listing when new, `200` when an existing listing was refreshed, `422` with `{ error, message }` when verification failed or the origin opted out, `400` for a URL the directory will not fetch, `429` with `Retry-After` past the rate limits. Only `url` is read from the body; no field of a submission reaches storage.

### `GET /`, `GET /healthz`

A static page saying what this is, and `ok`.

## How a listing is verified

The submission names an origin; the origin's own document is the proof.

1. The directory fetches `{origin}/.well-known/agent-configuration`. When nothing is served there (a non-200 status, a redirect, or a non-JSON content type such as an HTML catch-all), it fetches `{origin}/api/auth/agent-configuration`, where an Entro Auth server with `agentAuth()` answers by default: the plugin does not serve the well-known path itself, the app adds that route (`docs/content/docs/plugins/agent-auth.mdx`). No other path is tried.
2. The document must be a JSON object with:
   - `version`: a short identifier;
   - `issuer`: an https URL whose origin equals the submitted origin, without credentials, query or fragment. It may have a path, since an Entro Auth server's issuer is its `baseURL` (`https://host/api/auth` by default);
   - `provider_name` (required) and `description` (optional): cleaned as untrusted text and capped at 100 and 500 characters;
   - `algorithms`, `modes`, `approval_methods`: arrays of at most 16 short identifiers;
   - `endpoints`: 1–32 snake_case names, each an https URL on the issuer's host or a subdomain of it, without credentials, port or fragment. URLs containing spaces, control characters or backslashes, which the URL parser would silently strip or rewrite, are refused, so what is stored is what was checked;
   - `jwks_uri` (optional): the same rule as an endpoint.
   Other members are ignored and not stored.
3. When `jwks_uri` is present it is fetched under the same rules and must be a JWK Set of 1–32 keys with at least one RSA, EC or OKP public key, and no key may carry private or symmetric material (`d`, `p`, `q`, `dp`, `dq`, `qi`, `oth`, `k`, or `kty: "oct"`). The RFC 7638 SHA-256 thumbprints of the public keys are stored; a change shows up as a `keys_changed` event in the listing's history.
4. When `endpoints.capabilities` is present, its first page is fetched (best effort; a 401 from a provider with `requireAuthForCapabilities` is fine) and up to 50 capability names and descriptions are kept for search.

**What this proves:** at the time of the check, whoever answers https requests for that origin served a well-formed discovery document naming that origin as its issuer, with endpoints on that host. **What it does not prove:** who runs the origin, that the provider's name or description is true (they are the provider's own words: "GitHub" on `github-tools.example` is possible), that the endpoints work, or anything about the service's behavior.

Submitting the same origin again re-verifies it and refreshes the listing. A failed submission leaves an existing listing as it was; only the scheduled re-check demotes listings.

## Refresh and removal

A Cron Trigger runs every 15 minutes and re-checks up to 10 listings (`verified` or `stale`) not checked for 6 hours, oldest first, one at a time. Each check makes at most four outgoing requests, so a run stays under the 50 external subrequests a Workers Free invocation is allowed.

- A failed check, or a document whose `issuer` differs from the stored one, makes the listing `stale`: out of search at once, and re-checked every 30 minutes instead of every 6 hours, so a provider that was down for a moment is back within the hour.
- Three failed checks in a row make it `removed`: no longer re-checked; the row and its history stay. Submitting the origin again restores it.
- A successful check makes it `verified` again and resets the failure count.

Every state change is an event in the listing's history (`listed`, `restored`, `document_changed`, `keys_changed`, `stale`, `removed`, `opted_out`).

There is no public `DELETE`. An origin leaves the directory by:

- **no longer serving the document** at either path: removed after three failed checks in a row (about 7 hours after the first one); or
- **opting out**: serving the document with the response header `X-Robots-Tag: noindex` (or `none`), unscoped or scoped to this directory (`X-Robots-Tag: entro-auth-directory: noindex`). A submission is refused and an existing listing is removed at its next check, with an `opted_out` event. This is the header's existing meaning ("do not list this in an index"); the protocol document needs no new field. A `noindex` scoped to another robot (`googlebot: noindex`) is ignored. A site that sends `noindex` on every response (some hosts do so on API routes or preview deployments) opts out by doing so; honoring only the scoped form is the alternative, and is a decision for the owner. A removed listing's last verified document stays readable at `GET /api/providers/<host>`, with its state.

## Threat notes

### Outgoing requests

Every request the directory makes (discovery document, `jwks_uri`, capability list) goes through one function, `fetchJson` in `src/fetch.ts`:

- `https:` only, no credentials in the URL, the default port only;
- the hostname must be a public DNS name: IP literals in any spelling the URL parser accepts (`2130706433`, `0x7f.0.0.1`, `[::1]`), single-label names, names ending with a dot, special-use names (`.localhost`, `.local`, `.internal`, `.test`, `.invalid`, `.example`, `.onion`, `.alt`, `.arpa`), names under no known public suffix (`.corp`, `.lan`), public suffixes themselves, and this directory's own host and its subdomains are refused;
- `redirect: "manual"`, and a redirect is a failure;
- a 10 second timeout over the whole exchange, body included;
- only status 200 with a JSON content type (`application/json` or `application/*+json`) is read;
- the body is read as a stream and abandoned past 256 KiB (and refused up front when `Content-Length` says more);
- the body must be UTF-8 JSON whose top level is an object.

The URLs a document chooses (`jwks_uri`, `endpoints.capabilities`) must be on the issuer's host or its subdomains and pass the same checks, so a document cannot point the directory at a third party.

**What this does not cover.** A Worker cannot resolve DNS before it fetches, so a public name whose DNS points at a private or loopback address is not caught by these rules. The directory relies on Cloudflare's network, which does not route Worker subrequests into private address space, for that case. Nothing more is claimed.

Abuse is bounded by D1-backed fixed-window counters (`rate_limits`), counted before any outgoing request: 20 submissions per client per hour (the `CF-Connecting-IP` address; IPv6 by /64; a missing header shares one bucket) and 6 per submitted host per hour, whoever sends them, so a submitter cannot make the directory fetch one origin more than 24 times an hour. The submission body is capped at 4 KiB. `POST` sends no CORS headers and requires `Content-Type: application/json`, so other sites' pages cannot submit from a visitor's browser.

### Untrusted text

`provider_name`, `description` and capability text are shown to agents and people. They are Unicode-normalized (NFC), control characters become spaces, bidirectional-text controls and zero-width characters are removed, whitespace is collapsed, and the length is capped. They are stored and returned as plain JSON strings and never rendered as HTML: the landing page is static, and every response carries `X-Content-Type-Options: nosniff`.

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

The rule uses the Public Suffix List with its private section, through `tldts` (the same library and version `packages/sso` uses, about 140 KB minified in the bundle). The list covers what it lists: a shared-hosting service that is not in the list is not protected, and a newly added suffix is only known after `tldts` is updated.

**What remains on the SDK side** (to be fixed in the SDK, not here): `lookupByUrl` trusts whatever directory it is pointed at. With a directory that does not apply this rule, or a `directoryUrl` an attacker controls, it accepts `attacker.pages.dev` for `pages.dev` and a parent issuer for a child host; it takes the first acceptable result in the directory's order rather than preferring an exact match; it conflates `www.example.com` with `example.com`; and it uses the returned `endpoints` as given, without fetching the origin's own document to confirm them.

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
  src/page.ts        the landing page
  migrations/        D1 schema (plain SQL)
  test/              vitest, over Node's in-memory SQLite
```

## Local development

From the repository root:

```sh
pnpm vitest run --project directory           # the tests
pnpm --filter @entro-auth-services/directory typecheck
```

The tests run the Worker's handler with injected `fetch` (no network) against an in-memory SQLite database with `migrations/` applied, through a D1-shaped wrapper (`test/sqlite-d1.ts`). That exercises the SQL as written on SQLite, not D1 itself. Once, by hand, the migrations, both search queries, the listing read, the rate-limit upsert and the rate-limit prune also ran against a local D1 under `wrangler dev --local` (Wrangler 4.176.0); the listing upsert, the failure update and the event inserts (the `batch` writes) ran only on SQLite. They include the SDK's own `searchDirectoryFull` and `lookupByUrl` running against the handler.

Wrangler is not a dependency of this repository. With a Wrangler you have installed, a local D1 and `wrangler dev` need no Cloudflare login:

```sh
cd directory
wrangler d1 migrations apply entro-auth-directory --local --persist-to .wrangler/state
wrangler dev --local --persist-to .wrangler/state --test-scheduled
curl 'http://localhost:8787/api/search?intent=example.com'
curl 'http://localhost:8787/__scheduled?cron=*/15+*+*+*+*'
```

A `POST` under `wrangler dev` fetches real origins.

## Deployment checklist

**Not done.** Nothing below has been run; the owner does it.

1. Create the database: `wrangler d1 create entro-auth-directory`, and put the printed id in `wrangler.jsonc` in place of the all-zero `database_id`.
2. Apply the schema: `wrangler d1 migrations apply entro-auth-directory --remote`.
3. Reserve the host. The `entroauth.com` zone has a wildcard route `*.entroauth.com/*` to the hosted service's Worker, and a route runs in front of a custom domain. Before deploying:
   - add a route `directory.entroauth.com/*` with **no Worker** (an exclusion route), as `mcp.` and `demo.` have;
   - reserve the label `directory` in the hosted service, as `mcp` and `demo` are, so no tenant can claim it.
4. Deploy: `wrangler deploy` from `directory/`. This attaches the custom domain `directory.entroauth.com` and the Cron Trigger (`*/15 * * * *`) from `wrangler.jsonc`.
5. Check: `curl https://directory.entroauth.com/healthz`, list a known provider with `POST /api/providers`, and search for it.

**Unresolved:** Cloudflare documents that a Worker's global `fetch()` to a hostname in its own zone that is served by a Worker *route* fails without a service binding (only Custom Domains can be the target of a same-zone fetch). The hosted service runs on the route `*.entroauth.com/*`, so tenants on `<name>.entroauth.com` most likely cannot be verified by this directory as it stands. Untested; it needs a decision (a service binding to the hosted service for those hosts, or listing them another way) before such tenants are expected to be listed.

Pointing the SDK at the directory by default is a separate decision: once `directoryUrl` is set, the SDK turns direct discovery off unless `allowDirectDiscovery` is set, which changes released callers' behavior.
