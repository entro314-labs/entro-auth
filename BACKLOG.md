# Backlog

Known limits that were looked at and left, with what would have to change to lift them.

## Found by running SCIM behind the TanStack Start handlers (2026-12-21)

Fixed, with a changeset:

- `authHandlers` in `packages/tanstack-start/src/server.ts` returned `GET` and `POST` only, so a directory's SCIM `PUT`, `PATCH` and `DELETE` never reached the auth handler behind a route built from it. It now returns all five, as the Next.js and SolidStart helpers do. A host that added the three methods to its route by hand can drop them once it is on the release that carries this.

## Found while giving OpsisID its deadlines (2026-12-21)

Fixed on `fix/generic-oauth-discovery`:

- One allow-list of asymmetric ID-token algorithms, `ASYMMETRIC_SIGNING_ALGORITHMS` in `packages/core/src/oauth2/signing-algorithms.ts`, exported from `@entro-auth/core/oauth2`: RS256/384/512, PS256/384/512, ES256/384/512, EdDSA, `Ed25519` (RFC 9864's fully-specified name) and ML-DSA-44/65/87. `Ed448` is left out because jose 6.3.1 cannot verify it. The generic OAuth plugin verifies with the algorithms discovery advertises that are on it (the whole list when it advertises none of them), the SSO plugin's OIDC path verifies with the list (it passed none before), and `OPSISID_ID_TOKEN_ALGORITHMS` is the same list. Unit tests are in `signing-algorithms.test.ts`.
- `fetchWithDeadline` and `DEFAULT_OAUTH_FETCH_TIMEOUT_MS` are exported from `@entro-auth/core/oauth2`. Generic OAuth discovery (at start-up and on retry), its userinfo request and the seven provider helpers' profile requests go through it, under the provider's `timeout` (10 s default). OpsisID's discovery and session read use it too.
- `JWS_ALGORITHMS` in `packages/oauth-provider/src/resources.ts` listed the three ML-DSA names twice; the duplicates are removed (only two error messages changed).

Open:

- Fixed 2026-12-23: the core callback catches a `getUserInfo` that throws and redirects with `unable_to_get_user_info`.
- Other algorithm lists differ from the shared one and were not changed: the JWT plugin signs with `EdDSA`, `ES256/384/512`, `PS256`, `RS256` and ML-DSA (no `RS384`, `RS512`, `PS384`, `PS512`, `Ed25519`); `PRIVATE_KEY_JWT_SIGNING_ALGORITHMS` lacks ML-DSA (the OAuth provider adds it for client assertions where the runtime has it) and `Ed25519`; the OAuth provider's ID-JAG default equals the shared list.
- With `Ed25519` on the list, jose verifies no algorithm outside it with a key set, so an end-to-end test cannot tell a filtered discovery list from an unfiltered one; the unit tests cover the filter.
- Generic OAuth JWKS fetches keep jose's own 5 s deadline.
- Discovery retries stay per request (no attempt is shared across requests, as the Workers note in the plugin explains); concurrent callers share only the start-up attempt, through `init`.

## Outbound provisioning package (taken 2026-12-21)

`packages/scim-provisioning` is `better-auth-scim-provisioning` 1.8.4 (mmcintosh, MIT, `4da2f6e`), with its names renamed by `scripts/entro-rename.mjs`. Its notice is in the package's `NOTICE.md`. It creates, updates and deactivates users (and groups) at other applications over SCIM 2.0, Google Workspace, Microsoft Entra ID and signed webhooks, from database hooks, with its own job table, retries and a reconcile endpoint.

Left out: the CLI (`src/cli.ts`, `src/doctor.ts`, `checkScimTarget`, the `check` binary), the examples, the live tests that need real credentials (`test/live/`, 7 files), the database adapter matrix (`test/adapters/`, Docker, Prisma, MongoDB, MySQL, PostgreSQL, D1 through Miniflare), the Workers example test, the runtime smoke script, the packed-types host (`test/types/`), and the tests that need `esbuild`, `miniflare` or `child_process`: `doctor.test.ts`, `regressions/check-auth-file.test.ts`, `regressions/check-https-only.test.ts`, `regressions/token-across-requests.test.ts`, and the CLI cases inside `property.test.ts` (`parseAuthFile`, 2), `contract-1.0.test.ts` (1), `regressions/small-review-items.test.ts` (1), `regressions/review-2.test.ts` (1) and `regressions/review-3-small.test.ts` (F9, 1). `regressions/secrets-in-errors.test.ts` keeps its client half; the `check` half was dropped.

What changed on the way in:

- Response bodies from targets (SCIM, Google, Graph, webhook receivers, token endpoints) are read through `readLimited` (`src/http.ts`), capped at 1 MiB, or 16 MiB for a GET with a query (a page of up to 1,000 SCIM or 500 Google users, a group's members, which can pass 1 MiB). A success answer over the cap fails the request as retryable with backoff, like a wrong URL (a create may have happened, so its pending link stays), with no status (`null`, so `lastStatus` and the registry's check read it as the answer not being usable rather than the application refusing); an error answer over the cap keeps its status's handling without its text. A connection that drops or times out while a body is read (SCIM, Google, Graph) is the same retryable network error a failed `fetch` is.
- Text from a target (a SCIM `detail`, a `Location`, Google's and Graph's messages, a webhook receiver's answer, a token endpoint's error code) goes through `targetText`: control characters, line and paragraph separators and bidirectional controls (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069) are removed before the length limit, which counts code points, so a surrogate pair is never split. The outbox applies it again to what it logs, stores as `lastError` and passes to `onFailure`.
- The `onFailure` timeout timer of a failed delivery is cleared once the hook answers, as the credentials-expiry alerts already did.
- Stored targets' credentials are encrypted with `deriveEncryptionKey(secretConfig, "scim-provisioning:target-credentials")` (`sealKey` in `src/registry.ts`), not with the secret configuration itself. Versions are kept, so the re-seal after a `secrets` rotation still works.
- Adoption is off by default for every target type (the source had it on for SCIM targets). A create that meets an account made elsewhere fails with "… isn't known to be ours; set adopt: true on the target to take over such accounts". Tests that relied on the old default set `adopt: true`, and three message assertions name the option instead of the old per-type default. With `adopt` off, an app that doesn't keep `externalId` and whose create reply was lost now refuses the account found by userName ("a create's reply was lost … resolve it at the app"), where it used to take it over; the source's docs already describe that refusal for the case where it can't tell, and a test pins it.
- Adoption also gates accounts matched by `externalId` (at Entra ID, the immutableId) and groups. An account carrying the user's `externalId` is ours only if this user has a link to it (here or at another target) or an earlier create of ours may have made it; a user's create the application refuses (a 3xx or 4xx answer, retryable or not, such as Entra's 403 before admin consent) no longer leaves a pending link (the link goes back to what it was), and an Entra error after the account was made (its manager refused) has no status, so its pending link stays. Otherwise it is refused without `adopt` (at Entra the create no longer reclaims, re-enables or restores the holder of the immutableId), and taken over with `adopt: true` only when it is active and the email verified, recorded as adopted. A group without our `externalId` found after a pending create is taken only with `adopt: true` and recorded as adopted (new optional `adopted` column on the group link table); adopted groups are emptied, never deleted, by an organization's delete, a purge or a `recreate` rename. A group create the application refuses (non-retryable) drops its pending link; At Entra with `deprovision: "delete"`, the inactive link now stays after the account is confirmed in the recycle bin (dropped when the user is deleted or by a purge), so a returning user's account is still restored. Tests changed to the new contract: `entra-id.test.ts` (the lost-reply case uses a pending link rather than no link; links stay inactive after a confirmed delete; the client tests pass `owns`), `group-takeover-after-failed-create.test.ts` and `groups.test.ts` (a lost-reply group needs `adopt`; the latter's fault now aims at `POST /Groups`, where it used to land on the lookup before it), `schema.test.ts`.
- `mapUser` may be async and receives `{ context }` (the `AuthContext`; deliveries run in the background, so there is no request). `@entro-auth/saml-idp` exports `persistentNameId` and `identifierSecret` (which now accepts `{ context }`), so `mapUser` can send the persistent NameID a SAML sign-in carries. Neither package depends on the other.
- No classes: `ScimError`, `GraphError` and `WebhookSignatureError` are `Error`s made by factories with a symbol brand, checked with `isScimError`, `isGraphError` and `isWebhookSignatureError`. Tests that used `toBeInstanceOf` use the guards. `typeof fetch` became `FetchLike` (Bun's `fetch` type has `preconnect`, which a plain function lacks).
- The test host keeps the source's own (plain framework, node:sqlite, `getMigrations`) with a trusted client address header added and the adapter-matrix hooks removed. No assertion needed changing for a framework difference.

Open:

- Where the tests run, since 2026-12-25 (vitest 5.1.2, compatibility date 2026-12-17, `nodejs_compat`):
  - Node: the whole suite, 118 files.
  - Workers: `pnpm test:workers`, and the CI job "Test on Workers", run 116 files inside workerd with every host on a local D1 database (596 tests pass, 3 are skipped). Not run there: `webhook-http.test.ts` (2 tests; the receiver is a `node:http` server on a local port), `interop/entro-auth-scim.test.ts` (9; the receiver is `@entro-auth/scim`, which answers 501 on D1 because D1 has no transactions), two tests of `error-codes.test.ts` that read the source tree, and the test of the address check that resolves names (on Workers only the URL is checked, which a test that runs only there pins).
  - The run found one fault, fixed the same day: the preview of a decommission asked D1 for 101 bound parameters, one over its limit, for a target with 50 accounts or more.
  - Bun 1.5.0: the whole suite passes with `bun --bun vitest run`, tried by hand and not in CI.
  - Deno: not tried; it was not installed.
- Since 2026-12-24 the tests are typechecked (`tsconfig.json` includes `test`); some still use `any`.
- Fixed 2026-12-24: every error carries a declared code (`SCIM_PROVISIONING_ERROR_CODES`, 36 codes over 64 sites, on the plugin as `$ERROR_CODES`); the messages are unchanged. The codes are not in the language packs: nearly every message names a target or a count, which a pack's fixed text cannot, and a translated administration screen is better served by mapping the code itself.
- Since 2026-12-25 the docs pages (`docs/content/docs/plugins/scim-provisioning/`) are also in Greek and Polish. Their code examples were compiled against the built packages; statements about how each application behaves come from the source's guides and were not re-run here.
- Fixed 2026-12-23: `scimProvisioningDecommission` is typed with its preview and `forget` answers (`SCIMProvisioningDecommissionResult`).
- Google group addresses start with `ea-` (the source used `ba-`).
- A group's members are read in one answer (SCIM `attributes=members`): a group whose member list passes 16 MiB fails its delivery (retried) instead of being read.
- Its job table, leases and retries duplicate what the framework's `outbox` plugin does. Decide whether to move delivery onto it.
- Stored targets: host names are resolved and refused when private (through `process.getBuiltinModule("node:dns")`), but a name that resolves differently a moment later (DNS rebinding) is not ruled out, and where the runtime cannot resolve names (Workers) only the URL is checked. `registry.fetch` with an egress proxy is the answer for both.
- Done 2026-12-25: comments no longer speak of the source's own versions, and the two paths that read data only those versions wrote are gone: a role group's link under an unencoded key, and a group link without `kind` and `subjectId`. 2.2.0, the first release here, and every release since write the encoded key and both columns. A database filled by the source package before its 1.0 cannot be carried over.

## SAML identity provider package (taken 2026-12-21)

`packages/saml-idp` is `better-auth-saml-idp` 1.8.1 (mmcintosh, MIT, `6da2a9c`), with its imports renamed by `scripts/entro-rename.mjs`. Its notice is in the package's `NOTICE.md`. The design is in `.nope/specs/identity-provider-expansion.md`.

What changed from the source:

- Left out: the examples, the browser end-to-end suite, the Workers and D1 test project and the adapter matrix (Prisma, MongoDB, MySQL, PostgreSQL). Of its CLI, `request` (builds an AuthnRequest to open in a browser) and `check-config`; `keygen`, `inspect`, `decode`, `smoke` and `sp-from-metadata` are `saml-idp` commands of `@entro-auth/cli` since 2026-12-25, and the fuzz suite is in `packages/saml-idp/test/fuzz`.
- `Buffer` replaced by `Uint8Array` in `saml/certificate.ts` and `saml/xmldsig.ts`.
- The test host runs on plain Entro Auth with node:sqlite in place of a Cloudflare host.
- A banned user: the admin plugin here refuses the session when it is looked up (`validateSession`), so the plugin sees nobody signed in and redirects to the sign-in page (401 on the registry API) where the source answered 403 `ACCOUNT_INACTIVE`. The plugin's own check stays as a second line.
- `@node-saml/node-saml` and `fast-check` are dev dependencies of `packages/saml-idp`, so the tests that use node-saml as a second, unrelated service provider and the property tests run as in the source. fast-check 5's `assert` returns a promise, so the two property tests await it.
- `wasm/xsd.wasm` (libxml2 2.15.4) was rebuilt from `wasm-validator/` in the pinned emsdk container on 2026-12-21: byte-identical, sha256 `cfef04b6…0103`.

Open:

- Where the tests run, since 2026-12-25 (vitest 5.1.2, compatibility date 2026-12-17, `nodejs_compat`):
  - Node: the whole suite, 89 files (799 tests pass, 2 are skipped: the SQL upgrade on PostgreSQL or MySQL, and a test in `encryption-interop.test.ts` that no run executes, saying samlify cannot decrypt in workerd. Tried there, it fails, because samlify now can: remove it).
  - Workers: `pnpm test:workers`, and the CI job "Test on Workers", run the suite inside workerd with every host on a local D1 database (790 tests pass, 11 are skipped). Besides the two above, skipped there: `identity-lint.test.ts` (4 tests; reads the source tree), `wasm-load-node.test.ts` (2; Node's loader reads a file, Workers import the module), one test each of `scanner-whitespace.test.ts` and `xmldom-version.test.ts` (`require.resolve`), and the one of `coexistence.test.ts` (the runner may load samlify twice). No fault was found in the package.
  - Bun 1.5.0: the whole suite passes with `bun --bun vitest run`, tried by hand and not in CI.
  - Deno: not tried; it was not installed.
- Since 2026-12-24 the tests are typechecked (`tsconfig.json` includes `test`). `pg` has no types in this package: `test/support/pg.d.ts` declares the three calls the upgrade test makes.
- Repository rules: since 2026-12-25 the source has no `any` (95 removed) and its internal classes are functions (`createSpDirectory`, `createSpMetadataCache`, `createTenantDirectory`, `createTenantKeyStore`; `TenantKeyError`, `SamlRequestError` and `XmlParseError` are branded errors with guards). The three exported error classes (`SamlIdpConfigError`, `AssertionExchangeError`, `SpMetadataError`) followed the same day, as a breaking change: each is now a type, a factory and an `is…` guard. Eight older `as unknown as` casts remain (`events.ts`, `index.ts`, `endpoints/issue.ts`, `endpoints/tenants.ts`, `saml/xmldsig.ts`, `saml/wasm/validator.ts`). Still not met: `node:zlib` `deflateRawSync` in `saml/logout.ts` (looked at 2026-12-24 and left: `CompressionStream` is asynchronous, so `redirectBindingUrl` and its callers, a dozen test call sites among them, would turn asynchronous, and the package still needs Node's `crypto`, so no runtime is gained). `node:crypto` stays, as in the SSO plugin: Workers need `nodejs_compat`.
- Since 2026-12-24 `SAML_IDP_ERROR_CODES` are in the 23 language packs (32 messages; three codes it shares with the core keep the packs' own wording), and the pack test lists the package. The translations were written here and have not been read by native speakers, as with the rest of the packs.
- The docs pages (`docs/content/docs/plugins/saml-idp/`) are in English, and since 2026-12-25 in Greek and Polish; they pass the docs validators, the formatter and a site build. The provider guides' console paths, field labels and "verified" lines come from the source's guides and were not re-run here. Three JSDoc comments in `src/types.ts` are behind the code (`tenants`, `registry.canManage`, `events`); the pages follow the code.
- `backfillMongoServiceProviderKeys` is exported though this tree ships no MongoDB adapter.
- Four inherited behaviors were looked at on 2026-12-21. Two were changed:
  - Persistent NameIDs and `SessionIndex` values were derived from `ctx.context.secret`, the newest secret, so rotating `secrets` gave every user a new identity at every service provider. They are now derived from `identifierSecret`, or by default from the oldest secret (the legacy `secret`, else the lowest version), with a warning at startup when `secrets` is set and `identifierSecret` is not (`src/identifier-secret.ts`).
  - The attributes' `NameFormat` was fixed to `basic`. `attributeNameFormat` on a service provider now chooses `basic`, `uri` or `unspecified`.

  Two were left, on purpose:
  - `verify-if-signed` stays the default for a service provider with certificates. Requiring signatures by default would lock out the many service providers that publish a signing certificate for logout and send unsigned AuthnRequests. A provider whose metadata declares `AuthnRequestsSigned="true"` is already set to `require` by `serviceProviderFromMetadata`, and logout messages already need a signature. A provider configured with `metadata.url` and no policy of its own gets `require` as well once its fetched metadata declares it (`saml/sp-metadata-refresh.ts`).
  - The cleanup still deletes every expired row of the core `verification` table. Expired values are treated as absent by every flow, so nothing is lost, and limiting the delete to this plugin's identifiers cannot work when `verification.storeIdentifier` hashes them.
- Assertion-for-token exchange overlaps the OAuth provider's ID-JAG grant: decide whether it stays.
- Outbound provisioning to the service providers: see "Outbound provisioning package (taken 2026-12-21)" above.

## SCIM package (taken 2026-12-21)

`packages/scim`, `docs/content/docs/plugins/scim` and `packages/test-utils/src/scim-lifecycle.ts` are upstream's at `3c1bb70cf` (`main`, `@better-auth/scim` 1.7.30; `next` differs only in the changelog), run through `scripts/entro-rename.mjs`. The package had been stripped on 2026-11-24; the script's strip lists no longer name it, so a sync keeps it. It typechecked and its 391 tests passed against this tree with no source change beyond lint fixes.

Open:

- Fixed 2026-12-24: the management endpoints raise declared codes (`SCIM_ERROR_CODES`, twelve of them, on the plugin as `$ERROR_CODES`). They are server-only calls, so the codes are not in the language packs. The protocol endpoints answer with RFC 7644 error bodies (`scimType`, `detail`), which stay as they are.
- Since 2026-12-25 the docs pages of this plugin, of outbound provisioning and of the SAML identity provider exist in Greek and Polish as well (21 pages a language, about 98,000 words). Machine-translated in one pass by several translators and then made to agree with `docs/content/TRANSLATING.md`, which gained a table of their terms; checked line for line against the English (code blocks, inline code, link targets, heading anchors) and by the docs validators and a site build. Not read by a native speaker. The same pass brought 13 older Greek and Polish pages up to their English text (Agent Auth, Iris UI, OpsisID, the Drizzle and SQL Server adapters, the database concept, the SSO pages and smaller ones) and translated the audit log page.
- Outbound provisioning (this server creating accounts at other applications) is a separate piece: see `.nope/specs/identity-provider-expansion.md`.

## After 2.4.0: the owner's picks (2026-12-25)

Shown every item that was not ported, open or deferred, the owner chose what to do; each is recorded here as it lands. A minor may hold breaking changes (owner, same day); they wait for 2.5.0, which also carries the corrected warning text.

- Landed: linear-time wildcard matching (what matches is unchanged: old and new agree on 1.3 million generated pairs; the IPv4 port matching, the host length cap and the custom-scheme changes of the same upstream commit were not taken); `@types/react` as an optional peer; the endpoint-conflict report only for served routes (the new warning for a replaced endpoint was not taken); the Drizzle generator's unused `uniqueIndex` import (the bug was in `packages/drizzle-adapter`); two device bound session tests of our own; Generic OAuth refusing a UserInfo `sub` that differs from the ID token's on endpoints set by hand and a custom `getUserInfo` (breaking; it was already checked for discovered providers); `groups.maxMembers` for SCIM (default 1,000, measured to 10,000, a warning above); the SSO private-network rule (breaking, below).
- Two items turned out to be here already. `token_type_hint` on revoke: `findToken` in `packages/oauth-provider/src/token-lookup.ts` looks in the hinted store first and then the other, with tests. The SSO private-network check: the plugin already refused private addresses, but `trustedOrigins` switched the check off and discovery requires the origin to be listed there, so discovery was never protected. Since this change only `sso({ allowedPrivateOrigins })` lets one through; it is checked at registration, on update and before each request.
- Left open by the SSO change, for the owner: a failed DNS lookup still lets the request go ahead and fail by itself (the provisioning package and the OAuth provider's delivery check refuse); the resolved address is not pinned for the request; `packages/scim-provisioning` keeps its own stricter copy of the address check.
- Delegated permissions failing closed (a fork's idea): this tree has no such plugin; `agent-auth` already refuses unknown constraint operators and token exchange unknown `may_act` members.
- A translation-drift validator runs in `validate:docs` since the same day (`docs/scripts/validate-translations.ts`); it found 39 real differences in 21 older pages, now fixed.

## Release 2.4.0 (2026-12-25)

- Tag `v2.4.0` on `d8dd7e019`, 31 packages published by the tag's workflow, `latest` = 2.4.0. The hosted service runs on it since the same day (no table changes; no hosted applications existed in production).
- The release was held once. The owner approved it from a summary that listed fixes and new options but not the changes that refuse or limit something 2.3 accepted; shown those 13, they held it, then approved it as it was and asked for two things: warnings in the logs about the changes, and a section of their own for breaking changes in changelogs and commits.
- Breaking changes have a section of their own since this release: a changeset that starts with `BREAKING: ` lands in **Breaking Changes** at the top of each package's `CHANGELOG.md` and of `RELEASES.md` (`scripts/release-notes.mjs`), a breaking commit ends with a `BREAKING CHANGE:` section, and `scripts/release-notes/<version>.md` opens a version's notes with what to know before upgrading. The 2.4.0 section has 17 entries. Commits made before the rule do not have the section, since adding it would rewrite pushed history; the owner asked for git notes on them instead (`refs/notes/commits`, fetched with `git fetch origin refs/notes/*:refs/notes/*`).
- Versioning a second time (the first version commit was reverted to take in the new notes) made 71 entries cite the revert commit, because changesets cites the commit that added a changeset file. Their own commits were restored from the first version commit's changelogs. Next time, do not revert a version commit: add the late entries by hand.
- Log warnings added for the changes: a SCIM request refused by a limit (with the `patch` option to raise), the startup warning for a missing base URL (it now says link emails are refused in production), a client whose stored key set is refused, a member over the role limit, and a `hooks.before` that reads the body of a SCIM write. For the last the hook is given an object with no fields in place of `undefined` (`metadata.bodyReadAfterHooks` on the route, read in `api/dispatch.ts`); a plugin registered before `scim()` still gets `undefined` and no warning.
- A mistake of that release, found the same day by a test: its notes, the SCIM reference and the warning's own text said a body check could move to a plugin registered after `scim()`. No before hook sees the body of a SCIM write (each hook is handed the request as it arrived; what earlier hooks return is merged only for the route). Corrected in the notes and the reference; the warning's text and the stand-in for plugins' hooks follow in the next release.
- Not warned about, because nothing can be seen at the moment it matters: `beforeRemoveMember` now running on leave, reset tokens issued by a 2.4 server and redeemed on a 2.3 one, and an API-key request getting no session cookie.


## Upstream survey (2026-12-23, after 2.3.0)

Upstream's `main` (through `850032813`), its `next` (through `4d7a4b897`), its open pull requests and the forks pushed since 2026-11-24 were read against this tree. Upstream's revert of 2026-12-14 (#13387) reached `next` too, and no redo exists for most of it, so those fixes are read from their original commits. Each fix below was reproduced here by a failing test before it was changed, unless it says otherwise.

Taken, first batch (security):

- #13530 (open PR): a relative callback such as `/..//other.example/` passed `isSafeRelativeURL`, and `appendQueryParams` returned `//other.example/?error=…`. Fixed in both and in the SAML redirect builder (`buildSAMLRedirectUrl`), which had the same fault and which upstream's PR does not touch.
- #13162, in part: an `http(s)` wildcard pattern in `trustedOrigins` is matched by scheme and authority, and its path is left out (`https://example.com/**` trusted `https://example.com.other.test`). Not taken from it: the rewrite of the wildcard matcher to linear time, and the separate matching of a port for IPv4 range patterns (`192.168.*.*` would stop matching `192.168.1.10:3000`, a change for Expo setups; the owner's call).
- The IPv4 range rule for `baseURL.allowedHosts` (`matchesHostPattern`): part of #13162 upstream, done here by moving the existing rule to `utils/ipv4-pattern.ts`.
- #13351 (open PR): `http://other.example\@localhost/cb` was read as an exact loopback redirect address at registration. Authorization already decides loopback from the parsed host.
- #13294: the SSO domain lookup prefers a verified provider.
- `a22e416ec` with the rest of #13182, and #13502: an API key's session is marked as outside the session store (`api/state/session-source.ts`) and gets no cookie; its lifetime is read as seconds. This did not need session provenance (#13199), as the entry below says it did.

Taken, second batch (small fixes, all on upstream `main`): #12637 (TOTP issuer in `get-totp-uri`), #13497 (`adapter.delete` with an empty `where`, with the shared suite test), #13044 (`await` on the state write; the same in `sso/src/saml-state.ts`, which upstream has not fixed), #13170 (client listeners), #12931 (zero TTL in secondary storage), #12079 (failed UserInfo request), #13485 (memory adapter `AND`/`OR`), #12311 (last login method for username and phone number), #12804 (missing client IP warning), #11614 (OpenAPI `required` on `/delete-anonymous-user`), #12935 Kysely half (LIKE wildcards; the Drizzle adapter already escaped them; the MSSQL `[` escape is ported and not run, there is no SQL Server here), #13466 (`scim()` under `exactOptionalPropertyTypes`, checked with a strict compile of an application, not by a test in the repository), #13478 (column type of a field with a list of allowed values, on MySQL).

Taken, third batch (from commits upstream reverted and has not redone, each ported by hand):

- #13288, in part: a paging helper (`findAllPages`, `chunkArray` in `@entro-auth/core/db/internal`), used for session listing, the rows a bulk delete reads for its hooks, and the tokens OAuth logout revokes. Not taken: `revokeOtherSessions` answering `status: false` when a hook vetoes a deletion, and its bounded concurrency.
- #13273: signing keys are read newest first with an explicit limit of 1000. Upstream's version (per-algorithm queries, a published-keys cap with a warning) was not taken; this one keeps the three reads this tree has.
- #13285: `findAccountByKey` and `findAccountOwnerByKey` compare the rows again in code. Checked on MySQL, whose default collation ignores case.
- #13163, the `NULL` counter only: `COALESCE(field, 0) + delta` in the Kysely and Drizzle adapters. Its other parts (MySQL "changed rows" drivers, `incrementOne` input validation, the Drizzle `consumeOne` guard) were not looked at again.
- #13327, the `redirectTo` part: encoded before the account lookup, and the trusted-origin check refuses a string that is not well-formed text. The 500 ms floor for password reset was not taken.
- #13220 (`adminRoles` in another case), #13214 (a cookie cache that does not decode), #13251 (a stored one-time code holding a colon).
- #13176 and #13275: the organization plugin's limits, owner checks, team cleanup on member removal, dynamic roles and its lists read every row.
- Chosen by the owner on 2026-12-23, each one changing behavior: #13102 (`prompt=login` kept unless the person signed in since the request), #13208 (an extension grant is an administrator's to give; `allowDynamicClientRegistration` on a grant opens it), #13467 (password reset tokens stored as a hash, tokens issued before still accepted), #13200's first half (credential links only on a configured base URL in production; the SSO private-network half was not taken). #13527 (codes bound to their consent) was already here as `assertConsentStillCovers`.
- #13229, #13246, #13323: `storeClientSecret` on `sso()` and the server-only `migrateSSOClientSecrets`. Upstream's final files were taken; the routes were merged by hand.
- #13306, #13384, #13321, with #13381 which the 413 answer needs: SCIM authenticates before it reads a body, bounds PATCH and GET requests, matches paths under the base path, and retries a replay that met a concurrent change. Taken as a three-way merge, the package being almost identical to upstream's starting point. `options.hooks.before` no longer sees the body of an HTTP SCIM write.
- #13262: the SAML algorithm policy reads the XML signatures of a POST response (after decryption) and its digests; RSA-PSS with SHA-256 accepted. Written against our own pipeline and tests, upstream's unit tests merged.
- #13333: a `private_key_jwt` assertion needs matching `sub` and `iss` of at most 255 characters before any lookup, an extension strategy's `clientId` is checked, and a client key set is limited to 100 keys and 64 KiB. Source ported by hand, upstream's tests merged.
- #13319, the admission half: SSO's automatic organization assignment goes through `addMember` (limit, hooks, additional fields), `addMember` counts the limit again after writing and keeps `organizationId` and `userId` out of the hook's reach, role lists are stored without repeats, `toZodSchema` lets a required field with a default be left out. Not taken from it: `getFullOrganization` no longer clearing the active organization on a 403 (kept here as a second net). Clearing `activeOrganizationId` across a removed member's stored sessions was written for this tree the same day (`clearActiveOrganization` in the organization adapter); unlike upstream's it does not swallow a failure. The permission-check bounds (64 roles, 64 resources, 256 actions) were taken the same day, with the codes in the language packs; upstream's detection of two stored definitions of one role was not, this tree lets the later row count.
- #13304, the DPoP part: a locally verified `cnf.jkt` survives remote introspection, `dpop.required` refuses unbound tokens, and `requireMcpAuth` derives it from the resource's configuration. Not taken from it: one stored session per request on the OAuth client and resource management endpoints (needs session provenance), the pairwise redirect host rule, `postLogin.shouldRedirect` on every continuation, `token_type_hint` as a lookup order on revoke.
- #13325, in part: an account subject that is an unsafe number is refused (`OAUTH_ACCOUNT_SUBJECT_INVALID`, with guidance in the log), refreshed tokens whose ID token names another `sub`, `iss`, `oid` or `tid` are refused (`oauth2/id-token-subject.ts`), secret versions must be canonical integers. Not taken: the long-hex token misclassification (this tree already tries to decrypt and falls back), the ID token and UserInfo `sub` match for Generic OAuth (it sits on a module of upstream's this tree does not have), and no longer storing a client-submitted `refreshToken`, or `accessToken` for ID-token-only providers, on ID-token sign-in and linking: that changes what a native app's sign-in leaves on the account, and wants the owner's word.
- #13274, #13276, #13177, #13278: linked accounts (`internalAdapter.findAccounts`), passkeys (`findUserPasskeys`), the SSO provider list and the OAuth client, consent and resource lists read every row. Unlike upstream's, the account, passkey and OAuth lists come back in creation order, as before; the SSO provider list is the caller's own providers and then their organizations', each in id order, since a provider row carries no creation time.
- From the open pull requests: #13544 (leaving an organization runs `beforeRemoveMember` and `afterRemoveMember`, as the hooks' own description says a removal does). #13491 (the sign-in challenge is taken before a backup code is spent, and the guarded write is retried when another code was used meanwhile; unlike the pull request, a server-side failure puts the challenge back so the same sign-in can be retried). #13580 (an opaque redirect from an OIDC endpoint is reported as `oidc_endpoint_redirect` on Workers and Deno). #13015 (`session.absoluteExpiresIn`, off by default). #12846 (SCIM filters accept a uniform `or`; applied as written, with the page-past-the-end short-circuit it dropped put back). Its follow-up #12922 (`POST /.search` for Users and Groups) was taken the next day, applied as written; #13465 (`groups.maxMembers`) was not: it is written against the Group code from before the request limits, and 14 of its hunks no longer apply; the default of 1,000 members stays fixed. #13155 (SAML `authnRequest`: `nameIDPolicy`, `requestedAuthnContext`, `forceAuthn`, and `forceAuthn` on `signInSSO`; the Greek and Polish pages carry the SAML section, the index and reference notes are English only). #13539 (a provider refresh token is spent once across concurrent calls: `oauth2/refresh-account-tokens.ts`, a lease in the verification table; unlike the pull request it reads the storage setting to know whether a lease can be taken, lets a failed release surface, and carries this tree's check of the refreshed ID token's subject).
- Open pull requests read and not taken: #13582 (a refresh token from an authorization without `resource` stays unrestricted). Tried here on 2026-12-23: eight tests of this tree fail, because a client that names its resource only when it exchanges the code, and refreshes without one, now gets an opaque access token where it got a JWT for that resource. That is a change of contract for such clients, and the pull request is not merged upstream. #13551 (no redirects followed on the profile requests of 35 social providers): a provider whose profile or photo endpoint answers with a redirect would stop signing people in, and none of them can be checked against the real service from here.
- From the forks: an ID-JAG is not issued with this server's own issuer as its audience (the idea of mmcintosh/better-auth-id-jag `faa5c7f8b`, written here). Not looked at further: the two DBSC test cases of assistant-ui/better-auth-dbsc, 2keyapp's delegated permissions failing closed on scope types (its other idea, the native proxy signing only states it issued, is already how `expoAuthorizationProxy` works), and the ID-JAG gaps of upstream's own plugin in #13487 (`cnf` binding, `authorization_details`).

Found on the way and left:

- **`exactOptionalPropertyTypes`.** Fixed 2026-12-23: `agentAuth()`, `accountEvents()`, `samlIdp()` and `scimProvisioning()` pass a strict compile of an application listing every plugin, and `scripts/check-consumer-types.mjs` now compiles with the option on, so it stays so. Where a typed member was needed, the object is asserted as `DefinedProperties<typeof object>` (`@entro-auth/core`), which survives in the published declarations; tables are typed as `EntroAuthPluginDBSchema`.
- Not taken from `main`: #13576 (an explicit unit for `getDate`, a refactor of an exported helper), #13555 (endpoint conflicts reported for routes the router does not serve: log noise), #12939 (`@types/react` as an optional peer), #13484 (Catalan, which needs the full pack here, not upstream's 45 lines), the unused `uniqueIndex` import the Drizzle generator can leave (#12994's remainder).
- Still open, each a larger port: session provenance (#13199), cookies and plugin values after a secret rotation (#13215 to #13217), hook vetoes and accumulated hook data (#13289) (these three the owner looked at and did not choose: ask before porting), the SSO private-network half of #13200, the rest of #13304 (pairwise redirect hosts, `postLogin.shouldRedirect` on continuation, `token_type_hint` on revoke), the rest of #13325 (client-submitted tokens on ID-token sign-in and linking, Generic OAuth `sub` consistency). The open pull requests worth porting are listed with their evidence in `.nope/UPSTREAM-SURVEY-2026-12-23.md` (local, not tracked).
- Owner, 2026-12-25, asked about three of the changes held back above, by name: #13582 (refresh tokens from an authorization without `resource`), #13551 (no redirects on the social providers' profile requests) and the rest of #13325 (client-submitted tokens on ID-token sign-in and linking): port none of them. They stay recorded here; ask again before porting any.

Corrections to the entries below: #13223 (enum fields in OpenAPI) is in this tree; the API-key half of #13182 is done (above).

## Security fixes from upstream (taken 2026-12-15)

Upstream's `main` reverted 160 PRs merged after v1.7.30 on 2026-12-14 (#13387: too broad for a patch release, most marked "Redo"), so these were taken from the reverted commits and from open PR branches, each ported by hand:

- #12943 + #13211: single-use markers fall back to a 36-character id when a `varchar(36)` id column rejects the 43-character one (checked against MySQL: the old code failed with "Data too long for column 'id'"), and a released marker is retried. The kysely e2e tests were dropped: this repository has no `e2e/adapter`.
- #13213: TOTP codes verify once. Here the check lives in `verifyTOTPCode`, so the server-only `verifyTwoFactorCode` path is covered too (upstream's is not). Markers are keyed by two-factor row and step, so a re-enrolled secret on the same row cannot reuse a step spent in the last 90 seconds; tests take fresh steps from `two-factor/test-totp.ts`. The SHA-256 test was dropped: the configurable TOTP algorithm (#13069) is not here.
- #13198, `azp` part only: an ID token with several audiences needs a matching `azp`. Its UserInfo `sub` and Facebook halves were revised upstream by #13325; wait for the redo.
- #13419: no post-logout redirect after a failed `id_token_hint`.
- #13188 (open PR): reset links record a keyed digest of the password they replace.
- #13186 (open PR): `/device/approve` and `/device/deny` share the `/device` rate limit.
- #13187 (open PR): the trusted-device record is consumed atomically.
- #13196: the default secret is refused in production in every form; `NODE_ENV` resolution and `isTest` (now `NODE_ENV=test` only) follow upstream's rewrite of `env-impl.ts`.

Taken the same day, second batch: better-call #237 (cookie parsing), #240 (imported key cache) and #244 (hook errors through `onError`, Node adapter guards; its Express test dropped, no express here); #13231 + #13254 folded into one router change (`reportError` plus an `onError` that answers every error; the docs line saying an early `onRequest` response skips `onResponse` was not taken, because here plugin answers do go through `onResponse`); `next` #13361 (verifyJWT refuses tokens without an issuer and audience, changeset `minor`) and #13362 (SAML bearer deadline, clock skew validation, changeset `minor`). With samlify 2.15.1 the library already refuses a missing or expired bearer deadline (`ERR_SUBJECT_UNCONFIRMED`) before the binding check, so two integration tests assert only the refusal; `response-binding.test.ts` covers the binding check itself.

Taken the same day, third batch: #13181, #13297 (key retirement through `incrementOne`: the repository's lint test refuses a multi-clause `adapter.update`), #13424 (JWT); #13300, #13271 (backup codes, onto `proven` and `storeRemainingBackupCodes`); #13221 cache part only (the scope deduplication in authorize and consent was not taken: those paths differ here and check coverage through `consentCovers`), #13178, #12933 (its `limit` assertion dropped: the logout query here has none), #13189, #13421, #13422 (oauth-provider); #13179, #13355 (api-key); #13033 (contention test in `test/adapter/drizzle`), #13030, #12964 (Drizzle, email OTP); #13194 and the PKCE and Cloudflare part of #13303; #12913 (`b57fd1c53`, `2319f8d7d`, `b7a0269a3`), #13428 (oauth-proxy); #13193, #13343, #13426, #13425, #13184, #13185 (API-key test added as `session-output.test.ts`), #12112 (three CLI commits as one); #13301, #13358; #13182 exact-text cookie cache only. From `fix/saml-hardening-next` only the missing assertion ID check: samlify 2.15.1 already refuses such a response (`ERR_UNDEFINED_ASSERTION_ID`), so it is a second guard.

Checked again the same afternoon: #13446 (text columns for array fields on SQLite and MSSQL migrations) taken. The fixes opened and closed on 2026-12-14 (#13429 to #13441) were built on reverted PRs and wait for their redo; the dependency bumps since (vite, tedious, mongodb) do not apply here.

Fifth batch, from the fixes opened and closed upstream on 2026-12-14 (#13429 to #13441, each written on top of reverted PRs, so each was rebuilt against this tree): #13429 (SvelteKit mount, through `getBaseURL` in place of the reverted `getConfiguredBaseURL`); #13430 together with the part of #13259 it needs: the encryption policy ran on samlify's post-decryption content, which for a signed response no longer holds the encrypted assertion, so it now runs on the raw response before parsing; #13431 (SAML logout by record, on the paging helper `index.ts` already had); #13432 rebuilt without the reverted `createMember({ maxMembers })` and after-commit rollback: a recount after the insert, cleanup in the catch, `membershipLimit ?? 100`, the already-a-member check, deduplicated team IDs; #13433 as written; #13437 as the `label` option only (this tree never took #12865, so `name` already set both). Not applicable: #13435 (`rpID` is a string here), #13438 (`Ed25519` is not in the DPoP defaults), #13439 (the update hooks match v1.7.30), #13441 (no role cap without #13319), #13440 and #13442 (upstream upgrade notes). Not taken, for the owner: #13436. New pairwise clients that are not all-HTTPS get the sector `client/<id>`, but a client stored before sectors existed keeps the host of its first redirect URI, and a hostless one (`com.app:/cb`) shares the empty sector with every other such client. `pairwise.test.ts` asserts that on purpose, to keep legacy subjects stable; upstream refuses OpenID for those clients instead. The `acceptInvitation` cleanup gap noted here (it went through `deleteMember`, which removed every team row the user had in the organization) was closed in the sixth batch.

Sixth batch, from open upstream PRs not looked at before: #13357 (the sign-in that verifies the email passes the `requireEmailVerification` gate; here both promotions discarded the updated row), #13372 (slug race on create answers `ORGANIZATION_ALREADY_EXISTS`), #12902 `json` half only (the enum half, #13223, is not in this tree: an enum field still emits `type: [...]`), #13152 adapted (members read up to `membershipLimit || 100`, as `listMembers` reads it, since `0` is a real limit for writes here; `membersLimit: 0` returns none; the user lookup goes in chunks of 100 so a `membersLimit` above `membershipLimit` no longer throws "User not found for member"), #13219 scoped (a 10 s default deadline inside `fetchRefusingRedirects`, so every one of its 16 call sites gets it, plus `ProviderOptions.timeout` on the code exchange, refresh (threaded into each provider's rebuilt refresh options; `provider-timeout.test.ts` covers every provider), client credentials, PAR and the Facebook and LINE token checks, and a generic OAuth `timeout`; the GitHub and Facebook profile-fetch rewrites were not taken, so at first profile and userinfo fetches and the SSO plugin's `fetchOIDCEndpoint` had no deadline; since the same day they do: `fetchWithDeadline` in 34 providers, and a 10 s default in `fetchOIDCEndpoint`, covering the body). Our own: the `acceptInvitation` cleanup now deletes only the member row and the teams that attempt joined; `drizzleAdapter` refuses `transaction: true` on synchronous SQLite drivers. Not applicable: #13380 (no electron package), #12143 (`supportsJSON`/`supportsArrays` already true). Not taken: #13376 (two concurrent invitations; it rewrites `createdAt`, deletes other pending rows and needs `findAll`, which this tree lacks: wait for review upstream), #12347 (types only). #13337, decided by the owner on 2026-12-15: its `asResponse` half taken. A direct `auth.api.*({ asResponse: true })` call gets a before hook's `APIError` as a Response (status, body, the hook's cookies); calls without it still throw, and the router's calls (`_flag: "router"`) keep the throw so `onAPIError` sees it. Other after hooks still do not run on a refusal (`alsoOnRefusal` stays opt-in). Triaged on 2026-12-15; the owner then chose, the same day: #13356 taken (`useSecureCookies: "auto"` or a function; multi-session cookies follow the scheme's session cookie name, tested; Expo already reads both names), #13255 only as its 64 KiB key set body cap and a 100-entry least-recently-used cache by URL (`jwksCache` and the shared in-flight fetch, cooldown and stale fallback kept; the 200/JSON-only rules and the rest not taken), #13043 taken (server-only `checkMemberPermission`). Not as written: #12936 (joining users in `listMembers` turns 2 queries into up to N+1 without native joins). Not applicable: #12846 (no SCIM package), #13418 (our 23 packs already hold every key it adds; the rest is sorting and a Biome config). Unverified side note: `listMembers` reads users with a single `in` list, so a `limit` above about 100 may exceed D1's bound-parameter limit (upstream chunks it, #13311).

Still open from that review: the API-key half of #13182 (no session cookie for an API-key session) needs session provenance (#13199, reverted upstream, redo pending); the rest of `fix/saml-hardening-next` (InResponseTo from the signed assertion, a single Conditions element, the algorithm policy on HTTP-POST) rewrites the files #13362 changed and waits for upstream's redo; the placeholder-email half of #13303 waits on #13289/#13200; better-call #241 with #238 only if signed-cookie secret rotation is wanted.

## Drizzle adapter suites (2026-12-15)

`test/adapter/drizzle` runs the shared suites of `@entro-auth/test-utils` (basic, transactions, auth flow, number ids, joins, UUIDs, case-insensitive) through `drizzleAdapter` on `node:sqlite`, Postgres and MySQL: 468 tests each, all green. Two are skipped on purpose; the list follows.

- **`transaction: true` on a synchronous SQLite driver does not roll back.** Refused at start-up since 2026-12-15 (`isSyncSQLiteSession`, matched by Drizzle session kind); running `begin`/`commit` by hand would still lift it. Drizzle's `node:sqlite` driver (and `better-sqlite3`, `bun:sqlite` and Durable Object SQLite, which work the same way) runs `db.transaction(cb)` synchronously: it sends `begin`, calls `cb`, and sends `commit` without waiting for the promise `cb` returns. The adapter's callback is async, so its statements run after the commit and a rejection rolls nothing back. The transactions suite shows it: with `transaction: true` on `node:sqlite`, "should rollback failing transaction" finds the row still there. The adapter's own internal transactions are MySQL-only and not affected. The suite runs SQLite with `transaction` off, which skips that test. To lift: either refuse `transaction: true` at start-up when the Drizzle instance is synchronous SQLite, or run `begin`/`commit`/`rollback` by hand around the awaited callback and queue every other statement on that connection behind it (the one connection is shared by all requests, so without the queue other requests' writes would land inside the transaction).
- MySQL's default collation compares without case, so "eq with mode sensitive (default) should not match different case" is skipped there.

## Vendored upstream packages (from 2026-12-03)

Three packages upstream publishes from repositories of its own are part of this one, so nothing installs them from npm any more:

| Here | From | Vendored at |
|---|---|---|
| `packages/call` (`@entro-auth/call`) | [better-auth/better-call](https://github.com/better-auth/better-call) | `v1.4.6`, `40896bdf0`, plus `80030ff1c`, `e1f6b2ada`, `c42fa6a42` (2026-12-15) |
| `packages/fetch` (`@entro-auth/fetch`) | [better-auth/better-fetch](https://github.com/better-auth/better-fetch), `packages/better-fetch` | `v1.3.3`, `0782fdc4f` |
| `packages/core/src/utils/{base32,base64,binary,bytes,compare,ecdsa,hash,hex,hmac,ml-dsa,ml-kem,otp,password,password.node,random,rsa,type,webcrypto}.ts` | [better-auth/utils](https://github.com/better-auth/utils) | `v0.5.3`, `1cdf3b6da` |
| `skills/agent-auth-{cli,mcp,connectors}` | [better-auth/agent-auth](https://github.com/better-auth/agent-auth), `skills/` | `e89bd038d` |
| `packages/agent` (`@entro-auth/agent`) | better-auth/agent-auth, `packages/sdk` (`@auth/agent`) | `0.6.2`, `e89bd038d` |
| `packages/agent-cli` (`@entro-auth/agent-cli`) | better-auth/agent-auth, `packages/cli` (`@auth/agent-cli`) | `0.6.2`, `e89bd038d` |

**Reminder: check these repositories for new commits now and then, at least at every upstream sync, and cherry-pick what fixes something.** Upstream's monorepo sync does not bring them: they live elsewhere. To see what is new:

- https://github.com/better-auth/better-call/compare/40896bdf0676dda07321a42b331812ec56a09c0b...main
- https://github.com/better-auth/better-fetch/compare/0782fdc4f8705694ce1fcde35e7a3f9e49e56e0d...main
- https://github.com/better-auth/utils/compare/1cdf3b6daadbd35031503370ceeaee804f081c3c...main
- https://github.com/better-auth/agent-auth/compare/e89bd038d8229ef008b184a75033f2d03a6d2514...main (also the source of `packages/agent-auth`)

A commit applies by path: agent-auth's `packages/sdk/src/` is `packages/agent/src/`, its `packages/cli/src/` is `packages/agent-cli/src/`; better-call's `packages/better-call/src/` is `packages/call/src/`, better-fetch's `packages/better-fetch/src/` is `packages/fetch/src/`, utils' `src/<name>.ts` is `packages/core/src/utils/<name>.ts` (its `src/index.ts` is `webcrypto.ts`). After taking commits, move the commit in the table above.

What differs from the vendored commit, so a pick may conflict there:

- Import order: the commit hook's oxfmt sorts imports, so a picked commit's import block may conflict; take its lines and let the hook sort them.
- Type-only imports, `noUncheckedIndexedAccess` guards (`fetch/src/utils.ts`, `core/src/utils/otp.ts`, `random.ts`), `void` on two floating `cancel()` calls in `call/src/adapters/node/request.ts`, `import * as z` in tests: what this repository's TypeScript settings and lint rules ask for.
- `call/src/crypto.ts` carries its own `getWebcryptoSubtle`: the call package must not depend on core, which depends on it.
- `core/src/utils/password.node.ts` encodes hex with `hex.encode` where upstream uses `Buffer`; same output, so `timingSafeEqual` compares the same bytes.
- utils' tests: `otp.test.ts` builds its RFC 6238 vectors with a check, and the `rsa`, `ml-kem` and `ml-dsa` tests flip a byte as `x[0] = (x[0] ?? 0) ^ 1` (`noUncheckedIndexedAccess`).
- utils' `rsa.ts`, `otp.ts`, `ml-kem.ts` and `ml-dsa.ts` carry JSDoc that upstream keeps in its README: runtime support, the RSA-OAEP size limit, PS384/PS512 salt lengths, the JWK `alg` and hash, authenticator apps and `algorithm`.
- `core/src/utils/compare.ts` is `@internal` upstream but importable as `@entro-auth/core/utils/compare`, as every utils file is through the `./utils/*` export.
- The agent SDK and CLI: the command is `entro-auth-agent`; no default directory (owner, 2026-12-03: none until `https://directory.entroauth.com` runs; upstream's `apps/directory` in better-auth/agent-auth is that service's source), so providers are found by URL; the `ai` command's directory prompt starts empty and passes `--directory-url`; protocol links go to `https://entroauth.com/docs/plugins/agent-auth`; `noUncheckedIndexedAccess` guards, a `FetchFn` type where upstream says `typeof globalThis.fetch` (Bun's `fetch` type has `preconnect`), `directoryUrl` typed `string | null`, no `delete` on the anonymous retry's headers, the CLI's storage encrypts without `Buffer` (same bytes, same base64url), zod 4 in the MCP server. Its tests: fixtures completed to the `ProviderConfig` type, two invalid `filterTools` calls marked `@ts-expect-error`. The client and the storages are factory functions (`createAgentAuthClient`, `createMemoryStorage`, `createKVStorage`, the CLI's `createFileStorage`) returning plain objects; `AgentAuthClient` is an interface, and the error class `AgentAuthSDKError` stays a class.
- `fetch/src/index.ts` also exports the types `Auth` and `StringLiteralUnion`, which inferred client types name.
- `call/src/openapi.ts` titles the document it generates "Entro Auth", where upstream writes "Better Auth".
- Dropped tests: better-call's Express integration test (needs express and supertest) and its two Valibot tests; better-fetch's tests that run an h3 server. utils' cross-realm test uses `node:vm` instead of an iframe.
- `any` and classes in call and fetch, as of 2026-12-03. Gone: every `any` on a function's input or inside a body where `unknown` and a check do (the emitted declarations differ only in those parameters, and `isJSONSerializable` answering `boolean`), and the retry strategy classes, now plain objects. Left on purpose:
  - Wildcards: `any` in `extends`/`infer` clauses, `Record<string, any>` constraints, `InputContext<any, any>`, the implementation signatures behind overloads, and the casts to generic return types in `fetch.ts` and `client.ts`. They match any instantiation, which `unknown` does not (function parameters are contravariant), and `makeErrorForHideStackFrame` needs `new (...args: any[])` to extend its base.
  - Error classes: `APIError` (built by `makeErrorForHideStackFrame`), `EntroCallError`, `ValidationError` (call and fetch) and `EntroFetchError`. `new APIError(...)` is thrown all over this repository and the applications, core's `APIError` extends it, and errors keep `instanceof` and stack traces; core's own `EntroAuthError` is a class for the same reason.
  - What applications see (owner, 2026-12-03: change them to `unknown` in a release of its own; decided 2026-12-15): the generic defaults (`Body`, `Query`, `Params`, `Res` = `any`), `data` of a response, `ctx.body`/`ctx.query` of an endpoint without a schema, `EntroFetchError.error`, `MiddlewareResponse`, `returned`. **Released in 2.0.0 (2026-12-16)**, from the branch `refactor/call-fetch-unknown-types` (merged): `Body`/`Res` default to `unknown`, `Query`/`Params` to `object` (`Record<string, unknown>` would refuse interface-typed values), `ctx.query` without a schema is `Record<string, unknown> | undefined`; `entroFetch` keeps an `any` response type in its `Option` constraint so options with typed hooks still match. Every consumer narrows (new `@entro-auth/core/utils/is-record`); one changeset marks call, fetch, core and entro-auth `major`, so the fixed group releases as 2.0.0, with a 2.0 upgrade guide in three languages.
  - The app-facing `any` that branch left is gone since 2026-12-23: fetch's `RequestContext` and `ErrorContext`, `jsonParser`'s return, `metadata.$Infer` and the index signature of `metadata`, `StrictEndpoint`'s `R`, the router's `onRequest`/`onResponse`, `InferQueryInput`'s fallback, the response type of core's `ClientFetchOption` (a client method's `onSuccess` gets the type the method resolves to) and `GenericEndpointContext`/`HookEndpointContext`. Left: `Endpoint`'s default handler and `ClientFetchOption`'s `Body`, `Query` and `Params` defaults, wildcards like those above (options typed `ClientFetchOption` must fit every client method), and `Record<string, any>` for additional fields on `User`, `Session` and the rest, whose fields an application reads without a check.
  - `issueAuthorizationCode`'s `query` stays the typed authorization-request shape (decided 2026-12-16, not widened): every field is optional, so a body narrowed with `isRecord` already assigns without a cast, and the function parses the query again with `parseAuthorizationRequest`; the type still guides apps that build the query by hand.

`scripts/entro-rename.mjs` maps the three names (`own`, `OWNED_PACKAGES`) in what upstream's monorepo still writes, so a sync brings `better-call` imports in as `@entro-auth/call`. Run on `upstream-base` on 2026-12-03, it left no import of the three packages and no better-call, better-fetch, utils or better-auth.com address in any of the 349 files that have one, except in CHANGELOGs, which are history, and the lockfile, which the sync regenerates. `upstream-renamed` was not regenerated with the new script: the next sync regenerates it anyway, and its "before" tree has to come from the new script too.

## Upstream sync (2026-12-08)

`main` holds Better Auth's `next` through `d29ccd3e7` (its 1.8.0-beta.13) and its `main` through `cbc23e279`. `upstream-base` is at `1408c3056` (next merged, the open pull requests #12864, #12912 and #12932 kept, main's ten newer commits picked); `upstream-renamed` is at `b74c4e726`, recorded with `git commit-tree` because the renamed tree names this fork's vendored fetch package, which upstream's tree lacks, so its workspace cannot install and its hooks cannot run.

Taken, each as its own commit renamed by the script: projectScopedOptionalPeers (#13025), Node 26 as the default (#13031), community plugin docs (#13062, #13118, #13130, #13141, #13142), DPoP proof checked before refresh-token reuse detection (#13091, with the onTokenRevoked test), the CIMD Node transport fix (#13092), pre-1.7 keys keep their algorithm (#13094, through a `getKeyAlg` that falls back to this fork's `getStoredKeyAlg`), no configured `crv` on RSA keys in the JWKS (#13095), AKP private seeds refused in DPoP and client JWKs (#13127), ES384 and the SHAKE256/SHA-384 `at_hash` digests (#13098, without its ML-DSA half), per-client ID token signing algorithms (#13128, advertising this fork's ML-DSA-65 default), haveibeenpwned outside a request (#13136), vue SSR (#12866), revocation auth method `none` (#13135), the `at_hash` table refactor (#13143), 3072-bit RSA by default (#13145) and skipping unusable client JWKs (#13146, its tests adapted to this fork's ML-DSA client keys and issuer audience).

Kept as this fork has it: upstream's ML-DSA JWT keys (#13098) and its passkey `supportedAlgorithmIDs` and SimpleWebAuthn 14 (#13123, #13125) duplicate what is here; the validation of the algorithm list was ported onto this fork's `registration.algorithms`. Superseded by this repository's own bumps: #13032, #13089. Not this fork's: release commits, CI, the `@better-auth/utils` bumps (vendored here, see "Vendored upstream packages").

## Headless and agent server calls (ported 2026-12-08)

Two open upstream pull requests, ported onto this fork's code rather than applied:

- **`auth.api.$asUser(userId)`** (#11619, read at `39f4c6897`). It loosens the contract that a session endpoint called from the server needs request headers, so it is an opt-in by name: a call without headers and without `$asUser` is refused as before, and only the methods `$asUser` returns type `headers` as optional. Upstream borrowed the user's first active session, or wrote a new one when there was none; here each call gets a session that lives in memory for that call only (`api/as-user.ts`), so no session row, hook or device of the user's is touched. The actor is known by its token while its call runs, never by anything a request sends. Endpoints that need a person to be present refuse it with `SESSION_NOT_FRESH`: `getAuthoritativeSessionFromCtx` (sensitive changes, two-factor checks and changes) and `assertFreshSession`. `getSession` answers the actor. Before its call runs, the actor's session goes through every plugin's `validateSession` (`acceptActor`), and `internalAdapter.findSession` finds it while the call runs, so a validator that reads the store (DBSC with the cookie cache) sees it. The admin plugin's `validateSession` refuses a banned user's sessions, the actor's among them, with the sign-in rule for `banExpires`; it reads the user that comes with the session, so a cookie-cache copy written before the ban holds until it expires. Known limits: the actor has no active organization, and a change an endpoint makes to the current session (`updateSession`) holds for that call only. No session cookie or cookie cache is ever set for an actor (`setSessionCookie`, `setCookieCache`).
- **`auth.api.verifyTwoFactorCode`** (#12674, a draft, read at `c8f568e6f`). Nothing here covered a second-step check with neither a session nor the challenge cookie: "Checking a Code While Signed In" needs a session and renews it, and `$asUser` refuses code checks. Added server-only (`plugins/two-factor/verify-code.ts`) on the sign-in path's rules: two-factor read from the database, an app counts once its setup was finished, the account lockout counts and clears, a backup code is spent by a write guarded on the codes read. It takes no claim, as the sign-in step takes none: it turns nothing on or off. It has no HTTP route, so the per-path rate limit does not reach it, and the per-challenge attempt cap belongs to the cookie; the lockout is its limit and the docs tell a flow to cap its own attempts. Sent codes and passkeys are not covered.
Upstream's OAuth provider token series, open pull requests by gustavovalverde, ported in order as one commit each:

- #12653 (head `09709a32d`, a draft upstream): `auth.api.signJWT` takes `header` (`typ` and `cty` only), `signingKeyId` and `signingAlgorithm`. The algorithm list is this fork's, ML-DSA and ES384 included, with a typecheck guard against drift from `JWSAlgorithms`; the changeset is `minor` (new API) where upstream's is `patch`.
- #12757 (head `74a4683e7`): `resourceDefaults.signingAlgorithm` and `signingKeyId` sign JWT access tokens for every resource without its own pin, as a pair, and leave ID tokens on their key. Not taken: its narrowing of `id_token_signing_alg_values_supported` to the primary algorithm (and that changeset), because here the list also validates `id_token_signed_response_alg` at registration (#13128), so it keeps every `keyPairConfigs` algorithm; `id-token-signing-algs.test.ts` asserts that list and that ID tokens stay on the primary algorithm after a pinned resource minted another key.
- #12668 (head `f5a38e213`, a draft upstream awaiting a maintainer exception; breaking): `oauthProviderResourceClient(auth)` with an in-process provider and a static `baseURL` verifies through `getLocalIntrospection` (`subject: "token"`), with the provider's shared DPoP replay store and nonce requirement; `jwksUrl`, `jwks.remoteUrl` or `remoteVerify` keep their modes. `getLocalIntrospection` answers `undefined` without a provider, so a client on a JWT-only auth keeps the in-process signature check. The changeset and upgrade guide say where `jwksUrl` differs from the old in-process check (keys over HTTP, normalized issuer only).
- #12761 (head `546f53b4a`, a draft upstream awaiting a maintainer exception; breaking): the resource client defaults `verifyOptions.typ` to `at+jwt` for signature checks, and `requireMcpAuth` requires it beside `azp`. No package of this fork verifies session JWTs through either (checked: only `oauth-provider`, `mcp` and the `cimd` MCP test use them).

## Device bound sessions (ported 2026-12-08)

`packages/dbsc` and the `validateSession` plugin option come from upstream's pull request #12420, read at `38b038ab0` while it was still open. Where this fork differs from it:

- **Renewal keeps the binding.** Upstream replaces a session when two-factor changes and clears the key on the new one. Here `internalAdapter.renewSession` gives the same session a new token, so the `session_identifier` Chrome sends with every refresh names the user and the session id beside the token, encrypted with a key derived for `dbsc:session-identifier`. A refresh looks the token up first and, when the session was renewed, lists the user's sessions and takes the one with that id. Chrome keeps the identifier it got at registration, so every refresh after a renewal pays that list read. Lifting it would need a lookup of a session by id that secondary storage does not have.
- **No `session.create.before` hook.** Upstream clears a copied key on a session created from another; nothing here creates a session from another session's fields.
- **Multi-session revoke and sign-out read sessions only when a plugin sets `validateSession`.** Without one they delete as before, so apps without such a plugin pay no extra query.

The alternative, upstream's #12491 (experimental, read at `2aab793a5`), keeps a `dbscBinding` table whose id is the `session_identifier` and enforces through an opt-in `enforce` before-hook, with no change to core. A table id would survive renewal too, but a before-hook does not see the lookups by token outside `getSession` (sign-out, multi-session, one-time tokens, admin, OAuth logout), which is why #12420 and its core hook were taken.

Left (designs for each in `DBSC-IDJAG-DESIGN.md`, 2026-12-16):

- **Upstream's Playwright spec** (`e2e/integration/dbsc`, a real Chrome against an HTTPS server) is not ported: this repository has no `e2e/` workspace. The unit tests drive the protocol with a key pair standing in for Chrome, so Chrome's own behavior (when it registers, refreshes, defers requests) is not checked here.
- **A registration offer made before a renewal names the old token**, so a session renewed within the five minutes before its browser registers stays unbound until it ends. Changed 2026-12-16 (owner's yes): a renewal of an unbound session makes a fresh offer naming the new token, so the session can still bind; the old offer keeps dying with the old token (making it follow the session would let a pre-renewal copy bind the renewed one). This also offers binding to older unbound sessions at step-up.
- **Browser support** is Chrome on Windows (145+, Chrome's announcement) and macOS (147+, rolled out gradually; secondary sources) as of December 2026. Browsers that do not implement the protocol keep ordinary sessions; the docs say so. Which other browsers or platforms ship it was not checked against a primary source.
- **Unsupported configurations** (refused at start-up, as upstream): `crossSubDomainCookies` and partitioned cookies.
- **Lookups left without the check** because they reuse no session from a cookie a thief could copy, or run behind a lookup that already checked: `revokeSession` and the admin plugin's revoke (they run for an accepted session), the two-factor before-hook and `renewSessionAfterChange`'s fallback (same), `isLinkSessionLive` in `oauth2/link-account.ts` (checks that the session which started a link still lives), and the OAuth provider's post-login lookup in `oauth.ts` (reads the session this response just issued).

## Upstream sync (2026-12-03)

`main` holds Better Auth's `next` through `84f662321` (its 1.8.0-beta.12), plus #13027, #13047 and #13048 from its `main`.

Both sync branches moved with it, which they had not at the sync before:

- `upstream-base` (`4638e18fa`) is upstream as upstream names things: `next`, the seven commits of its pull requests #12864, #12912 and #12932, which were still open on 2026-12-03, and the three fixes from its `main`.
- `upstream-renamed` (`9454cce55`) is what `scripts/entro-rename.mjs` makes of that tree.

Fetch upstream without its tags (`git config remote.upstream.tagOpt --no-tags`, set on the owner's checkout 2026-12-03): it tags the same version numbers as this repository.

The next sync: merge upstream's `next` into `upstream-base` and pick what its `main` has that `next` has not; regenerate `upstream-renamed`; then, for each commit that is new, run the script on the tree before it and the tree after it, wrap the two trees in commits (`git commit-tree`) and `git cherry-pick -n` the second onto `main`. `main` takes no merge, since its imports are sorted differently, and single upstream commits conflict with each other, since `next` carries merged forms of what was fixed on `main`.

- A commit in the scratch checkout of either branch runs upstream's hooks: install there first (`pnpm install --frozen-lockfile --ignore-scripts`), and delete `e2e/adapter/test/prisma-adapter/.tmp` before `git add -A`.
- Where the merge into `upstream-base` conflicts, upstream's side is the one to take, except in the files of the open pull requests. Afterwards `git diff upstream/next` must list only those files: this time it also listed fourteen changesets upstream had consumed and a test block written twice.
- An upstream test that uses the Prisma adapter is ported, not dropped: #13047 and #13048 each got a stand-in adapter that fails as Prisma's does.
- Nothing else in `next` since `42ca3f251` was source: its one source change was #12975, here already. Left out as not this fork's: the beta.12 release itself, the Prisma generator (#13020), `CODEOWNERS` and the workflows.
- Left for the owner, who chooses the tooling here: Node 26 as the default (#13031), pnpm's `projectScopedOptionalPeers` (#13025, which rewrites the whole lockfile) and upstream's development dependency bump (#13032).
- Upstream's `replaceSession` (#12955) is left out on purpose: two-factor here renews the session in place.
- Upstream pull requests that were open on 2026-12-03 and touch code this fork ships, none taken: #13030 (a verification code another request replaced), #13012 (OAuth state consumed atomically), #12989 (the delete-account token), #12987 (tokens for banned users), #12980 (OTP attempts counted in place), #13052 and #13057 (database failures answered as 401), #13037 and #12992 (refresh tokens of the OAuth provider), #13034, #13033 and #12994 (the Drizzle adapter, whose 0.x form upstream fixes and this fork does not ship).

### Addresses the rename had changed

Found at this sync: the script renamed inside addresses that belong to other people. About seventy in the docs led nowhere (community packages' repositories and guides), four embedded examples pointed at `github.com/entro-auth`, an account nobody holds, and the main package's README showed npm badges for an unscoped `entro-auth`. Fixed on `main` and in the script: an address on a host that is not a placeholder is kept as upstream wrote it, up to its query, and the npm badge and download addresses take the published name.

Still as upstream wrote them, by the script's own rule: the main package's README carries upstream's banner, its Discord and site links and its star count, and link texts such as `nuxt-modules/entro-auth` name a repository that is called otherwise.

## Post-quantum cryptography (looked at 2026-12-03)

Nothing in the fork was built for it. Where it stands, and what lifting each limit would take, in the order to take them.

Where it stands:

- **Symmetric: holds.** Encrypted fields and tokens (`crypto/index.ts`: XChaCha20-Poly1305, the key a SHA-256 of the secret), session and state JWE (`crypto/jwt.ts`: `dir` with A256CBC-HS512, HKDF-SHA256), cookie signatures (HMAC-SHA256), passwords (scrypt). A quantum computer at most halves the strength of a 256-bit key. The weak point is the secret itself: a short `ENTRO_AUTH_SECRET` is warned about, not refused (`context/create-context.ts`).
- **Signatures: classical by default.** The `jwt` plugin signs with EdDSA unless told otherwise, and the OAuth provider's tokens, the JWKS and a cookie-cache JWT signed by the plugin go with it. ML-DSA is opt-in since 2026-12-03 (below). SAML responses and social ID tokens are signed with what the identity provider picks.
- **SAML encrypted assertions: RSA key transport.** `isAssertionEncrypted` with `encPrivateKey` (`sso/src/types.ts`) decrypts with RSA-OAEP. The one place where recording now and decrypting later applies: an assertion captured today could be opened by a quantum computer later. It travels inside TLS, so post-quantum TLS on the path covers it; the identity provider chooses the algorithm.
- **Passkeys: ML-DSA offered, first by accident, now by decision.** Since the dependency bump of 2026-11-25 (`1b6db1447`, SimpleWebAuthn 14, in every 1.8.0 rc since), `generateRegistrationOptions` puts ML-DSA-44 (COSE -48) first where the runtime can verify it. On Node 24.23 it offered `[-48, -8, -7, -257]`. Storage fits: `publicKey` is a string with no index, so `text` on MySQL and `varchar(8000)` on MSSQL; an ML-DSA-87 key is 2592 bytes, about 3.5k characters in base64.
- **Transport is the host's.** Vercel offers X25519MLKEM768 on its HTTPS edge; Cloudflare prefers it towards origins.

The landscape on 2026-12-03 (primary sources read, unless marked):

- **RFC 9964** (May 2026, Proposed Standard): ML-DSA-44, -65 and -87 for JOSE (`kty: "AKP"`, `priv` is the 32-byte seed) and COSE (-48, -49, -50). Signatures 2420, 3309 and 4627 bytes; public keys 1312, 1952 and 2592.
- **jose**: ML-DSA since 6.1.0 (2025-08-27); the repo asks `^6.2.18`. On Node 24.23, generating, signing and verifying ML-DSA-65 works, and a JWT with one claim is 4450 characters.
- **WebCrypto**: Node from 24.7.0 (stability 1.1, OpenSSL 3.5 or later); Cloudflare Workers behind the `webcrypto_modern_algorithms` flag (2026-10-01: ML-DSA-44/65/87, ML-KEM-768/1024); Deno from 2.8.2, per SimpleWebAuthn's docs; Bun could not be checked.
- **`@noble/post-quantum`** (pure JS, any runtime): self-audited only, no independent audit, no protection against side channels claimed.
- **Hybrid signatures**: `draft-ietf-jose-pq-composite-sigs` (ML-DSA with ES256, Ed25519 and others) is still a draft (secondary).
- **Passkey authenticators**: 1Password makes ML-DSA passkeys; no certified hardware authenticator lists ML-DSA, and Safari answers ES256 when asked for ML-DSA only (secondary: Corbado, the Keycloak and Mozilla trackers).
- **Verifiers**: no PyJWT release with ML-DSA was found (a search, not its repository).
- **Deadlines** (secondary, the primary documents not read): NIST IR 8547, final 2026-10-27, deprecates RSA and elliptic-curve algorithms after 2030 and disallows them after 2035; the EU roadmap moves high-risk use cases by the end of 2030; a US OMB memo of June 2026 asks for a FedRAMP identity provider offering ML-DSA-signed tokens by the end of 2027.

Done 2026-12-03:

1. **The passkey default, decided: kept.** ML-DSA-44 is still offered first where the runtime can verify it. `registration.algorithms` (`passkey/src/types.ts`) pins the list, for registration and for its check, so a deployment whose sign-in may run where ML-DSA is missing can keep to `[-8, -7, -257]`. The software authenticator in `passkey/test/webauthn.ts` makes ML-DSA-44 passkeys now; `passkey-algorithms.test.ts` registers one and signs in with it, and has a pinned list refuse one. Still untested: a real authenticator, and a passkey made on one runtime and checked on another.
2. **ML-DSA in the `jwt` plugin, opt-in.** `ML-DSA-44`, `ML-DSA-65` and `ML-DSA-87` in `JWKOptions`, each through the per-algorithm tests of `jwt.test.ts`. `init` generates a throwaway key for each ML-DSA algorithm configured and refuses to start, naming the runtimes that have it, when that fails (`assertMlDsaSupported`, `plugins/jwt/utils.ts`). The OAuth provider's resources may pin `signingAlgorithm` to ML-DSA, and `id_token_signing_alg_values_supported` lists it when configured. `ml-dsa.test.ts` covers the refusal, and a cookie-cache JWT signed with ML-DSA-65 split across cookies and read back with the session row gone. `ml-dsa.test.ts` also covers the migration path the docs recommend: an EdDSA primary key with ML-DSA-65 in `keyPairConfigs`, both published, a pinned token verified against the JWKS. That test found the JWKS gave a key minted for `keyPairConfigs` the primary key's `crv` (an RSA one too, before this work); fixed in `plugins/jwt/index.ts`, with a test in `multi-alg.test.ts`. Node.js 24.7.0, the first with ML-DSA, is the minimum since 2026-12-03 (`engines` on every published package, CI on 24 and 26), so the tests need no skip; the library still checks at startup, for Bun, Deno and Workers. The startup check works on Workers: under workerd 1.20261129 with `webcrypto_modern_algorithms`, generating an ML-DSA key succeeded at startup and in a request; without the flag it was refused. The DPoP option kept its own list (`DpopSigningAlgorithm`), so it did not widen with `JWSAlgorithms`. The largest stored key, an encrypted ML-DSA-87 private JWK, comes to about 7.2k characters, under MSSQL's `varchar(8000)` (arithmetic, not run on MSSQL).
3. **`AKP` client keys in the OAuth provider.** `client-jwks.ts` accepts an `AKP` key that names an ML-DSA `alg` and has `pub`, and refuses one with `priv`. `getClientAssertionSigningAlgorithms()` (core's set, plus ML-DSA where the runtime verifies it) is what assertions are verified with and what the metadata advertises. The provider's `init` finds that out once per process (`detectMlDsaClientAssertionSupport`); on a runtime without ML-DSA, an `AKP` key is refused at registration and the metadata lists no ML-DSA (`client-jwks-ml-dsa-runtime.test.ts`). Core's `PRIVATE_KEY_JWT_SIGNING_ALGORITHMS`, which this library signs its own assertions with (SSO, social providers), is unchanged. A code exchange with an ML-DSA-65 assertion is in `private-key-jwt.test.ts`. CIMD documents go through the same check.

Still open:

1. **Watch**: composite JOSE signatures reaching an RFC; SAML signing and identity providers; PyJWT and other verifiers.

A secret shorter than 32 characters is refused in production since 2026-12-15 (`packages/entro-auth/src/context/create-context.ts`); outside production it logs a warning.

Upstream has nothing on this. Kept in the `passkey`, `jwt` and `oauth-provider` plugins, it stays out of the way of the syncs.

## Names left from Better Auth (swept 2026-12-03)

Every line of the repository that still says Better Auth, in any spelling, was read and sorted. About 1,200 lines remain and are meant to:

- **Upstream's issues, pull requests and advisories** that tests and comments cite (about 800). They live in its tracker.
- **Other people's packages, repositories and articles** (about 300): `@polar-sh/better-auth`, `nestjs-better-auth`, the community lists, the resources page. The rename had changed 70 of them into names that do not exist (`@creem_io/entro-auth`, `convexEntroAuthNextJs`, article titles); they are as their authors wrote them again.
- **History, licenses and notes of origin**: the changelogs, the copyright lines, "vendored from".
- **Test fixtures** that use upstream's repository name as sample data.

What was the old name in the wrong place is changed: the title of the OpenAPI document the call package generates, security and conduct reports (this repository and `labs@entro314.com`), the site's repository, npm and release links, upstream's Discord, Reddit, X and shop, the 26,000 stars and 10,000 Discord members the site fell back to, the search collection's name, the web manifest, the landing page's `npx auth init`, and the logo: since 2026-12-03 the padlock mark (a shackle over the Entro314 quadrants) beside the name in type, on the site, its favicon and share image, and the OpenAPI reference page.

Open, each for the owner:

- **None of the hosts the code now names resolves**: `auth.entro314.com` (194 places), `mcp.`, `demo.`, `dash.` and `kv.auth.entro314.com`. The CLI's `mcp` and `login` commands, every error message's docs link and the site's sign-in button lead nowhere until the DNS and the services exist. `@entro-auth/infra`, which the infrastructure docs install, is not on npm. Since 2026-12-16: `auth.entro314.com` serves the docs site (Worker `entro-auth-docs`, live since 2026-12-03), `mcp.auth.entro314.com/mcp` the documentation MCP server (Worker `entro-auth-docs-mcp`, source `docs/mcp-server/`, tools `search_docs`, `get_doc`, `list_docs` over the site's search indexes and Markdown pages), and `demo.auth.entro314.com` the CLI's `login` server (Worker `entro-auth-demo` on D1, email and password with no mail, accounts deleted after 24 hours; source in the private repository `entro314-labs/entro-auth-demo`; `login` and `logout` checked end to end). `dash.`, `kv.` and `directory.` stay unresolved on purpose: they belong to the hosted service, which is not offered. Since 2026-12-21 the hosts are on `entroauth.com`: the site at `entroauth.com` (`www.` redirects to it), `mcp.entroauth.com/mcp` and `demo.entroauth.com`, with `dash.`, `kv.` and `directory.entroauth.com` as the names of the hosts that do not run. `auth.entro314.com` answers every path with a 301 to `entroauth.com`; `mcp.auth.entro314.com` and `demo.auth.entro314.com` keep serving, because released CLI versions call them. Mail to any address at `entroauth.com` forwards to the company mailbox.
- **The repository is private**, so the issue, advisory, source and edit links, the changelog page (it reads this repository's releases, and there are none) and `npx skills add entro314-labs/entro-auth` work only for people with access. Since then the repository went public, so these links work for everyone; the changelog page still has no releases of this repository to read until one is published on GitHub.
- **The legal pages** name Entro314 SINGLE MEMBER P.C., Greek law and the published address, and are otherwise upstream's text about hosted services that are not offered yet. No lawyer has read them. Since 2026-12-15 each opens with a draft notice (pending legal review, no hosted service offered yet) and scopes the account, data, fee and processing clauses to when a hosted service exists; the privacy policy's analytics claim is gone. Still needs a lawyer's read.
- **The sales pages** (`/pricing`, `/enterprise`, `/products`, the infrastructure docs) are kept as the owner plans a service. Their prices, plans and feature claims are upstream's. The enterprise form now writes from `labs@entro314.com`, which has to be a sender Resend accepts. Since 2026-12-15 (owner's choice: rewrite, keep the pages) they carry placeholders the owner fills in: plan names, prices, comparison rows and the enterprise lead read TBD, in `lib/dictionaries/{en,el,pl}.ts` and `lib/plans.ts`; the infrastructure docs open with a not-available notice. Left: the `@entro-auth/infra` 0.3/0.4 compatibility table in `infrastructure/plugins/dashboard*.mdx`.
- **The landing page's claims** are upstream's: "the most comprehensive authentication framework", "powering … the biggest consumer and enterprise apps on the planet". The demo videos and feature art are upstream's too. Rewritten 2026-12-15 to checkable statements (each checked against `packages/`); upstream's demo videos removed.
- **Pages about other vendors' packages** (Polar, Dub, Commet, Chargebee, Dodo Payments, Creem, Autumn, Convex, NestJS) carry a notice that the package is built for Better Auth; five of them name `better-auth` as a peer dependency, so they do not install beside this package. Whether to keep the pages is open. The five example pages embed upstream's examples, with the same notice. Since 2026-12-15 Autumn, Chargebee, Commet, Creem, Dodo Payments and Dub are hidden from navigation and the plugins index (files kept, reachable by URL); Polar, Convex and NestJS stay visible with the notice, as candidates to fork as Entro Auth packages. Hidden pages are still in search and the sitemap (`app/sitemap.ts`, `app/search-index.json/route.ts`).
- **The contributors wall** shows Better Auth's contributors, named as such.
- **`scripts/entro-rename.mjs` keeps the names this sweep repaired** (since 2026-12-08): a scope with `.`, `_` or `~` (`@creem_io/better-auth`), a subpath of someone else's package (`autumn-js/better-auth`), the community exports listed in `THIRD_PARTY_EXPORTS` (`convexBetterAuthNextJs`, `useBetterAuth`), and the resources page (other people's titles, now in `UNTOUCHED_FILES`); "Better-Auth" and "BetterAuth" in the docs' prose become "Entro Auth". Checked by running the old and new script on `upstream-base`: 18 files differ, each only in those names. Left: comments inside code blocks still read "Entro-Auth", and a new community export in camel case has to be added to the list.
- **Kept on purpose:** the SSO package's `author` field (who wrote it), and the `[better-json]` prefix of the client parser's messages (the parser's own name).

## Found by moving the remaining Clerk applications over (from 2026-11-28)

The owner's other applications leave Clerk one at a time. What each one finds goes here, and is fixed here where it is a fault or a gap of the library, not worked around in the application.

### mpath (Next.js and Expo, raw postgres-js, invitation-only)

Fixed, each with a changeset:

- **The CLI refused a config that imports `server-only`.** Every Next.js application's config does, directly or through the database and mail modules it imports, and the CLI asked for the import to be taken out. Both marker packages are aliased to an empty module while the config is read (`packages/cli/src/utils/marker-modules.ts`).
- **A native app could not answer a captcha.** The server asks every caller, and an app has no page to run the widget on. The one community package for React Native loads the challenge from its author's own domain, which the site key then has to allow. The Captcha plugin now serves the page itself (`challengePage`, `GET /captcha/challenge`), with the reader for its messages in `client/plugins`. Cloudflare Turnstile only; run against the server and a stand-in for the widget, not yet in a web view on a device.

Confirmed, no change needed:

- **`datesAsStrings` on the built-in Kysely adapter, sharing the application's own postgres-js client.** mpath's client hands every timestamp over as an ISO string; sign-up, sign-in by password and by code, reset and deletion all ran against Postgres 18 on that one client. This was only proved against a stand-in before.
- **`generate --if-not-exists` on a real Postgres.** Its output was applied twice to a database and is the schema's sign-in section as written.
- **Sign-up with a password, by invitation only.** With the waitlist closed, `/sign-up/email` is open to the invited address alone and makes a verified account, so `emailAndPassword.disableSignUp` is not needed to keep unproven passwords out. With `requireEmailVerification` the sign-up answers no session: the application signs in afterwards.

Found at its cutover (2026-11-28), none of them faults of the library:

- **A profile table can hold people Clerk no longer has.** mpath's had a live row whose Clerk user was gone. Seeding every row would have given it a way in. The Clerk guide now says to seed only the ids Clerk still lists.
- **A real captcha cannot be passed by an automated browser**, headless or headed, so a production check of the sign-in form is a person's to make. What can be scripted there: everything behind the form, with a throwaway account and a code planted in the `verification` table (`sign-in-otp-<email>`, value `<code>:0`).
- **The session cookie in production** is `__Secure-entro-auth.session_token`, 7 days, HttpOnly, Secure, SameSite=Lax; the invitation cookie is `__Secure-entro-auth.invitation`. Seen on Vercel behind the CapyDB pooler, with `datesAsStrings` on the application's own client.
- **The hosted challenge page** answered `interactive`, `idle` and `error` (code 600010) to an automated Chrome with the real key, and a token with Cloudflare's test key.

Left as it is, written down:

- **An emailed code is still sent to an address without an invitation.** The refusal comes when the code is used. An application that wants none sent sets `disableSignUp` on the code plugin and signs invited people up another way; the waitlist page says so now.
- **A Clerk migration that keeps ids needs no library support** when the accounts are seeded in SQL from the application's own user table (Path B of the Clerk guide): one `INSERT ... SELECT` into the user table, in the same migration that creates it.

### epafi (FastAPI backend, two Next.js applications, invitation-only, five languages)

Fixed, each with a changeset:

- **Every application wrote the same widget handling.** Three copies by the second migration (mpath, epafi, epafi's admin console): load Turnstile's script, hold a token, hand it over as a header, ask for the next, time out. It is `createTurnstileWidget` in `client/plugins` now. The applications still carry their copies; they move to it when they next take a release.
- **Every application with an API of its own wrote the same token cache.** The `jwt` plugin's token goes with each API request, and asking the session for one per request is a round trip each. `authClient.getJwt()` keeps it until shortly before it runs out. Same note: epafi's two copies move to it later.

Confirmed, no change needed:

- **A backend in another language checks the `jwt` plugin's token against the `jwks` table**, read straight from the shared database (`publicKey` is the JWK as JSON text, `alg` beside it): a FastAPI service with PyJWT did, with issuer and audience both the auth server's `baseURL`. `definePayload` carried `email` and `email_verified`; the token's `sub` is the user id.
- **A second application on another host signs in through a rewrite.** The admin console rewrites `/api/auth/*` to the application that serves sign-in and lists itself in that one's `trustedOrigins`. The session cookie is set host-only for the console's own host (`__Secure-`, no Domain), a server component there asks `get-session` with the request's cookies, and the visitor's address survives the hop between two Vercel projects. No secret and no database connection in the console.
- **A carried-over account with no password** signs in with an emailed code, and "forgot password" by code gives it its first password (a `credential` account row is made then).
- **The i18n plugin's five locales (de, el, en, es, fr)** answered the refusals of sign-in, the code plugin and the waitlist in the language a cookie named.

Left as it is, written down:

- **The origin check is skipped for a request that carries no cookie.** A POST from any origin without a session reaches the endpoint (a wrong code is answered as a wrong code, not as a bad origin). With a cookie, a foreign origin is refused (`INVALID_ORIGIN`). That is what the check is for; a production probe that sends no cookie proves nothing about `trustedOrigins`.
- **An invitation email is written in the inviter's language.** `sendInvitation` gets the request of whoever invites, and the waitlist entry keeps no language of its own. An application that wants the invited person's language has to ask for it when they join and keep it itself.
- **The i18n plugin translates the library's own error codes only.** A code an application throws from a hook (epafi's `ACCOUNT_CLOSED`, from `databaseHooks.session.create.before`) reaches the client in the words it was thrown with; the application's forms translate it by its code.
- **A token outlives the session it was asked from.** Revoking a session or changing the password leaves a token already issued good until it runs out. The JWT page says so now; five minutes was epafi's choice.

Not the library's, worth knowing for the next one:

- **In a Next.js layout, read `headers()` before reaching for the auth instance.** `getAuth().api.getSession({ headers: await headers() })` evaluates the instance first, and a lazy instance that reads its settings then makes `next build` fail while prerendering, before `headers()` has marked the layout as rendered per request.
- **A backend that makes its own row for a new account must expect several first requests at once.** A page fires its queries together; a plain insert made all but one fail. Insert-or-nothing, then read.

### notdocs (Hono API inside a Next.js app, Drizzle, organization subdomains, open sign-up, its own OAuth server)

Built and run locally on 1.8.0-rc.6; not cut over yet.

Confirmed, no change needed:

- **The Drizzle adapter beside an application's own tables, in another Postgres schema.** Sign-in's tables are Drizzle tables in `pgSchema("auth")` with snake_case columns, generated into the application's own migrations, and ran on PGlite in the tests and on Postgres 18 in a browser run: codes, passwords set by code, the `jwt` plugin's keys, the database rate limit table.
- **Open sign-up with the address proven first.** The code plugin without `disableSignUp`, and `emailAndPassword.disableSignUp: true`: an account starts with a code, a password is set afterwards with another code, and `/sign-up/email` makes nothing.
- **One session for a domain and all its subdomains.** `crossSubDomainCookies` with the root domain and `trustedOrigins: ["https://*.<root>"]`: the cookie carried to an organization's subdomain, a post from a subdomain with the cookie was taken, and one from another site or from the wrong scheme was refused.
- **An application's own account row made in `session.create.before`**, with a refusal there (`APIError`) ending the sign-in with no session and no cookie.
- **`createTurnstileWidget` and `getJwt`**, in their first application.

Fixed since:

- **The kept token did not follow a session that changed in another tab.** `jwtClient` watches the session the client holds and drops the token when it comes to name someone else or nobody (`plugins/jwt/client.ts`). It watches without mounting the session, so only a page that reads the session hears of another tab. notdocs can drop its own `forgetJwt()` call when it moves to this release.

Still open:

- **GitHub sign-in with a GitHub App's credentials** (user tokens that run out after eight hours, with a refresh token) is configured and unit-tested against a stored token, and has not met GitHub: the application's client secret was not available. Tested by the owner against real GitHub, 2026-12-15.

Not the library's, worth knowing for the next one:

- **`localhost` cannot share a cookie with its subdomains**: browsers keep `Domain=localhost` to the one host. A wildcard name that resolves to 127.0.0.1 does (`lvh.me`), with two catches: Next.js blocks its dev resources on a host it was not told about (`allowedDevOrigins`), and plain HTTP on such a name is not a secure context (`crypto.randomUUID` is missing).
- **A widget inside a dialog.** A dialog mounts its content after the first effect of the component around it, so a ref read in a mount effect is still empty. The captcha page's React example keeps the element in state now.
- **Adding the package to a repository whose lockfile pins floating dist-tags** (`next@canary`, `typescript@next`) moves them: pin the specifiers to the locked versions for the install, then restore them in `package.json` and in the lockfile's `specifier:` lines.

### anasa (Next.js site, Expo app, a desktop app authed by license keys, its own MCP server, ten languages)

Fixed in the library:

- **Protecting an endpoint did not protect its older name.** The email code plugin still answers `/forget-password/email-otp`, the name `/email-otp/request-password-reset` had before. A captcha `endpoints` list written against the current names left the older one open, so it mailed password codes with no token. Every application moved so far had this gap. The captcha plugin now treats an older name as protected whenever its current name is (`olderEndpointNames`).

Held up, first use in production:

- **The application as the authorization server of its own MCP endpoint** (`mcp` + `cimd` + `jwt` with `/token` closed, `requireMcpAuth` in front of an `mcp-handler` server): discovery, registration, sign-in, consent, a token bound to the resource and `tools/list`, driven end to end against production. `resourceMetadata` replaced the wrapper Nami wrote around the protected resource document.
- **An emailed code as the only way an account is made**, a password set by `/email-otp/reset-password` only (which also creates the credential for an account that never had one), and a purchase webhook that makes the buyer's account first (`internalAdapter.createUser(user, { method: "admin" })`).
- **The same session for a browser and a phone**: `expo` + `bearer({ requireSignature: true })`, with the hosted challenge page in a web view.
- **`/list-devices` and `/revoke-session { id }`** as the whole of a "signed-in devices" list.
- **The library's translated refusals in ten languages**, with the locale read from the application's own cookie.

Fixed since:

- **The memory adapter wanted a list per table before the first query.** A table that was not listed starts empty, in transactions too, so `memoryAdapter({})` is enough. A model the schema does not have is still refused by the adapter factory.
- **Nothing public found or made an account by address from server code.** `auth.api.findOrCreateUser` (server-only) reads the winner's row when its insert is lost, leaves the address unverified and passes on a refusal from `validateUserInfo` or a `user.create.before` hook. A closed waitlist lets it through, as it does an administrator's `createUser` (owner's decision, 2026-11-29); a sign-up made through `auth.api` is still held to the invitation.
- **The `database` option's type was an error type in an application without Bun's types.** Fixed 2026-11-29. It imported from `bun:sqlite` and `node:sqlite`; where either did not resolve, the whole option took any value (`database: 42` compiled) and a type-aware linter reported each use of it. Both are written out by the members the library reads (`BunSqliteDatabase`, `NodeSqliteDatabase` in `core/src/types/database.ts`, beside `D1Database`), with type tests against the real types. `pnpm typecheck:packed` holds the option to its type in a folder that has no driver types.

Still open:

- **GitHub as a connection only** (`disableImplicitSignUp`, `allowDifferentEmails`, a token read back with `getAccessToken({ accountId, userId })`) is configured and has not met GitHub. Tested by the owner against real GitHub, 2026-12-15.

Not the library's, worth knowing for the next one:

- **A site whose Content-Security-Policy came from Clerk's middleware loses it with Clerk.** The nonce has to be written onto the request's headers before any other middleware builds its response (next-intl forwards the request headers it is handed), and `/api/auth/captcha/challenge` must stay outside the site's policy.
- **`react-native-webview` 14.0.1 types `WebView<P = undefined>`**, which turns its props into `never`: write `WebView<object>`.
- **The real Turnstile widget and Vercel BotID both refuse an automated browser**, so a production proof drives sign-in over HTTP with a planted code and leaves one human sign-in to the owner.

### pressdb (Next.js, a large static public tier beside a gated application, route handlers called by `fetch`, Drizzle beside the library's own tables)

Fixed in the docs:

- **The Clerk guide did not ask who may sign up.** A Clerk instance can restrict sign-up; an emailed code makes an account for any address. The assessment now has that question, and the cutover table has its row.
- **One redirecting check cannot replace `auth.protect()`.** A page redirects, a route handler has to answer 401: a redirected `fetch` gets the sign-in page with a 200. The Clerk guide and the Next.js page say so now, with the handler's form.
- **A lazily created instance is created at build time by a gated page that asks for the session before it reads the request.** `signIn.auth().api.getSession({ headers: await headers() })` evaluates the instance first, so `next build` prerendered the page and failed on the missing secret. Reading the headers first fixes it; the Next.js page has the note.

Held up, first use in production:

- **`sessionHint()` on a site of about twelve thousand static pages.** The shared navigation mounts the session hook only where the hint cookie is. An anonymous page made no request to `/api/auth`; a code sign-in set both cookies and sign-out removed the hint.
- **An account page made of the library's endpoints alone**: name, a new address proved by a code (`changeEmail` on the code plugin), a password set by a code, `/list-devices` with `/revoke-session { id }`, and `deleteUser`.
- **The library's tables in a schema of their own beside an application on Drizzle 1.0 rc**, written by the CLI's `generate --output` and shipped as one of the application's own hand-applied migrations. The application's schema checker does not see them and reports no drift.
- **Seven Clerk accounts carried under their ids with one `INSERT`** (Path B), name empty, address verified. Twelve owned rows kept their owner.

Not the library's, worth knowing for the next one:

- **Look at what the last deployment uploaded before deploying from a clean tree.** This project's earlier CLI deploys carried the checkout's env files with the source, and two settings lived only there. A deploy from a clean worktree drops them silently. Compare the names in those files with the host's environment first.
- **A host firewall that challenges bots answers `curl` with 429 and lets an automated browser through**, the reverse of the captcha. The production proof ran as `fetch` calls inside a browser page.

### funddaddy (Next.js, an application `users` table that every member write references, profile claims decided by a verified address, a provider webhook that had never run)

Fixed in the docs:

- **The Clerk guide did not ask about second addresses, profile images, or where people land.** Clerk lets an account hold several verified addresses and serves its images itself; its after-sign-in address can live in environment variables. The assessment has the three questions now, and the cutover table the two rows.
- **The session hint page showed only the component form.** A header that reads `isSignedIn` from a hook in several places needs a provider, and the obvious one (wrap the children in the session reader when the hint is there) remounts the page after hydration. The page has the provider with the reader as a sibling.

Held up, first use in production:

- **`databaseHooks.user.create.after` and `update.after` in place of a provider webhook.** The application's `users` row is written in process when an account is made, renamed, or moves to a new address by code (`changeEmail` on the code plugin fires the update hook). The webhook it replaced was asynchronous, needed its own ordering table, and had no secret in production.
- **`deleteUser.beforeDelete` as where the application's side of a deletion runs**: its claims released, its published page withdrawn and its row removed in one transaction of the application's own, then the account. Driven in production through `/delete-user`.
- **`listUserAccounts` and `listSessions` as the sign-in part of a data export**: ways in and signed-in devices, with no hash and no token to strip.
- **The callbacks handed to the configuration loaded on demand** (`await import()` inside the hook), so the configuration module stays importable by the schema generator and by tests that have no application database.

Fixed since:

- **One address per account.** The `additionalEmails` plugin holds more verified addresses in a table of its own, each added by a code, never a sign-in or linking key; `auth.api.listVerifiedEmails` is what a claim is checked against.

Still open:

- **The application's side of a deletion and the account's deletion are two commits.** `beforeDelete` runs first and the library deletes afterwards on its own connection. If the second fails, the person keeps a sign-in whose application rows are gone. An application whose rows and the library's tables share a database has no way to put both in one transaction. Since 2026-11-29 the `outbox` plugin can carry the application's side with retries; the two are still separate commits. Said in the docs since 2026-11-29, under deleting a user (`concepts/users-accounts.mdx`).
- **Nothing sets `image` without a provider.** An application that offered "use my account photo" has no source left unless it builds an upload.

Not the library's, worth knowing for the next one:

- **A host can ignore the lockfile and say so only in the build log.** Vercel chose pnpm 10 "based on project creation date", could not read the two-document lockfile pnpm 12 writes, and installed from the ranges in `package.json`. Production ran an older framework build than the one tested. Read the install lines of the build log after the first deploy.
- **Compare everything the last deployment uploaded with what git tracks**, not only its top level: a cron route that imports a script at run time would lose it silently if the script were untracked.
- **A webhook that never had its secret is a deletion path that never ran.** The account-deletion logic hung off it, so the cutover was its first execution anywhere: test it against a claimed record before production.

### polarisai (Next.js with `cacheComponents`, workspaces with five application roles and a seat cap, an application membership table that authorization reads, English and Greek; ported on a branch, not cut over)

Fixed in the docs:

- **The organization page did not say that a failed invitation email is swallowed.** It has the warning now (see the first open item).

Held up, locally (unit tests, a local Postgres, a browser against a development and a production build):

- **The organization plugin with the application's own role names.** `ac` and `roles` take five roles as they are, `creatorRole: 'admin'` makes the application's admin the one that cannot be demoted, and an invitation carries the role the person joins with. No mapping between two vocabularies.
- **`organizationHooks` in place of a provider's organization webhooks**, writing the application's organization and membership rows in process.
- **`allowUserToCreateOrganization: false` with `api.createOrganization({ body: { userId } })` from an operator script**: nobody makes a workspace from the browser, and the system still can.
- **`databaseHooks.session.create.before` to start a session in a workspace** (`activeOrganizationId`), for an application with no workspace switcher.
- **`requireEmailVerificationOnInvitation` with the code plugin**: the code that signs the invited person in is the proof the address is theirs, and another account opening the link is refused.
- **The carry-over as SQL in the application's migration**: accounts, workspaces and members made from the application's own rows under the ids they had, so no script runs against production.
- **Turnstile under a strict content security policy**: `script-src` and `frame-src` for `https://challenges.cloudflare.com` are enough.

Fixed since:

- **`listInvitations` answers as the caller, silently.** Documented: the organization page says the list is the caller's view and that a seat count belongs on the server, with `adapter.count` and a `where`.
- **`adapter.findMany` stops at 100 rows, and an invitation that ran out kept the status `pending`.** The database page has a section on reading tables through the adapter (the limit, `count` with a `where`). `listInvitations` reports a pending invitation past its date as `expired`, and `listUserInvitations` leaves it out; the stored status is unchanged and nothing sweeps, so a query of one's own still compares `expiresAt`.
- **A new workspace's first member was announced before the workspace.** Creating an organization now runs `afterCreateOrganization`, then `afterAddMember`, then `afterCreateTeam`, all after every write, so a mirrored member row can reference its organization row.
- **A send that throws was logged and the request answered success.** For an invitation it now fails: where the send is awaited (no background handler) `inviteMember` answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the row it made, puts back an invitation it had replaced, and does not run `afterCreateInvitation`; a failed resend keeps the earlier invitation and its date. A code is as before: the answer does not depend on the address. polarisai can drop its module-level set and its cancel-after-the-fact when it moves to this release.
- **A hook that throws after the library's write leaves the two sides apart.** The `outbox` plugin is the place for that work: the hook records an event under an idempotency key, a handler does the application's write after the response, and a failure is retried (`auth.api.deliverOutbox` from a schedule). It is at least once and in no order, and the organization writes themselves are still not in a transaction: a process that dies between the library's write and the hook loses the event.
- **`deleteUser` let the only holder of the creator role go.** `organization({ confirmSoleOwnerDeletion: true })` holds that deletion (and its emailed link) with 409 `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION` and the organizations, until each is accepted through `organization.acknowledgeSoleOwnerDeletion`. Off by default; an administrator's `removeUser` is not held. Still open: deleting an account deletes the pending invitations it sent (the inviter column cascades).
- **Anybody signed in could set their `image` to any address.** `user.imageValidator` takes a Standard Schema and is checked where the user row is written: a request that sets a refused picture answers 400, a provider's refused picture is left out and the sign-in goes on.

Not the library's, worth knowing for the next one:

- **Check that the production domain resolves before anything else.** This one did not (registered, not delegated), so production was reachable only on the host's own address behind its login, and the old provider's production sign-in could not have worked either. The port stopped at a local branch: no schema change, no settings, no deploy.
- **`cacheComponents` has no `export const dynamic`**: whatever reads the session sits inside `<Suspense>`, the sign-in form included, and a server action does the joining on an invitation page.
- **`compiler.removeConsole` strips the development fallback that prints a code.** Write it to the stream.
- **A script documented as run inside the container needs the container to hold it.** The image here is the framework's standalone output: no package manager, no scripts. The operator script runs from a checkout.
- **A script that imports the sign-in configuration under plain Node loads everything the configuration imports.** A mail module that pulled in a framework-only package at the top broke the operator script before it did anything; it had passed before the import was added and was not run again until the last pass. Run the scripts after the last change, not after the one that wrote them.
- **A formatter run on a file that was never formatted rewrites it.** Format only what the change wrote.

### domatio (Next.js with next-intl and `localePrefix: as-needed`, an application `users` table keyed by the account id, settings that lived in the provider's metadata, deletion by request and administrator, 108 seeded rows that were never accounts)

Fixed in the docs:

- **The Clerk guide did not ask what lives in the provider's user metadata.** This application kept notification preferences there, read by code that sends mail. The assessment has the question now.

Held up, in production:

- **The session hint on a marketing site.** The navigation bar is a client component on every public page; with the hint-gated provider an anonymous page view makes no sign-in request at all.
- **`internalAdapter.deleteUser` as an administrator's deletion**, for an application where nobody deletes their own account: it removes the account, its sessions and its password in one transaction, and a second call for an account already gone is not an error.
- **A carry-over that is choosy.** Only rows the old provider knew (its id shape) became accounts; seeded demonstration rows and deactivated ones did not. The filter is one `where` in the migration.
- **`drizzle-kit migrate` with the library's tables in a hand-written part of the same migration**, against a journal whose older row no longer matches its file's hash: it applied the new migration and nothing else.

Fixed since:

- **A person's name lives in two places.** Documented under "Update User": the library's `name` can be left alone, and the three places that read it (organization member lists, a new passkey's label, the OAuth provider's name claims) are named for an application that should keep it in step.

Not the library's, worth knowing for the next one:

- **A worktree inside the checkout resolves a removed package from the parent's `node_modules`.** The type-check passed with the old provider's imports still in place. Grep for the package, and build from a copy outside the tree before believing it is gone.
- **Importing a navigation helper into the sign-in configuration, or into the module the services import for an error class, breaks unit tests that have nothing to do with sign-in.** The framework's navigation does not load outside it. Keep the configuration's imports plain, and load the helper where the redirect happens.
- **Test files outside the type-checker's project need relative imports** for a type-aware linter to see their types; a path alias resolves to nothing there and every value is untyped.
- **A development server can 404 pages that the production build serves.** The framework's canary had turned on stricter route matching that this application's parallel route trips in development only. Verify against a production build.
- **Check what a deploy uploads, not only what git tracks.** The ignore file for deploys kept the env files out and nothing else; a credentials scratch file had been going up with the source.
- **Sign-in must not borrow the application's fallback address.** The application defaulted its site address to a domain it is not served from; the sign-in configuration reads the setting itself and refuses to start without it in production.

### iqrealty (Next.js with localized path segments, no application `users` table at all, a platform role that lived in the provider's public metadata, memberships in the application's own tables keyed by the provider's ids, 48 route handlers calling the provider's `auth()`)

Fixed in the docs:

- **The Clerk guide did not say where a role kept in public metadata goes.** It names the additional field with `input: false` now.
- **The session hint page did not warn about deciding "signed out" from the hint on a gated page.** A proxy that validates the session and bounces signed-in visitors from the sign-in page, plus a dashboard that redirects when the hint is missing, loops for a browser that has the session cookie without the hint. The page has the warning now; the application here reads the session directly inside the dashboard.

Held up, in production:

- **An additional field as the application's role.** `user.additionalFields.platformRole` with `input: false` and a default: it arrives on `session.user`, so the role costs no second lookup and a change shows on the person's next request; signing up, `update-user` and the code sign-in that creates an account all ignore it in the body (tested). The application writes it with `adapter.update`.
- **The library's tables as the only record of a person.** The application has no `users` table; its admin list, staff list and "who do I mail" lookups go through `adapter.findMany` / `findOne` / `count` on the `user` model, which also makes them testable on the memory adapter.
- **`inferAdditionalFields<typeof auth>()` on the client**, so pages read `session.user.platformRole` typed.
- **A session read that costs nothing for a request with no cookie.** The application's session helper returns "nobody" without instantiating sign-in when no session cookie is present, which is what scheduled routes and anonymous page views send.

Fixed since:

- **There was no directory API without the admin plugin.** `auth.api.findUserById`, `findUserByEmail`, `findUsers` and `countUsers`, with no HTTP route. iqrealty can move its admin list and lookups off `$context.adapter` when it moves to this release.

Not the library's, worth knowing for the next one:

- **The address sign-in is served from is not always the address the pages advertise.** A staging host that points its canonical links at the real domain on purpose must not lend that setting to sign-in. Give sign-in its own (`ENTRO_AUTH_URL`) and fall back to the other.
- **Carrying accounts over needs the provider's API when the application kept no table of them**, and then the addresses must not land in a committed migration. Two rows went in by hand at the cutover, rehearsed locally with made-up people; the changelog records counts.
- **A mechanical swap of 48 handlers is a script that throws on the file it cannot finish**, then a grep to zero. The four tests that mocked the provider's user API needed hands.
- **The mail provider used here does not take a subdomain as a sending domain.** A project on a staging host sends from the apex, and the apex has to be set up for mail first.
- **A deploy uploaded the env files although git ignored them.** Without a deploy ignore file the CLI sent `.env` and `.env.production` with the source. Compare what went up with what is tracked on every project.
- **Check what the scheduled routes answer before and after.** Here both answered 401 before (no secret configured in production, so the jobs had never run) and 401 after: the same, and worth telling the owner.

### property-os (Next.js, no i18n framework but sign-in pages in nine languages chosen by a query parameter, two databases, a role with no screen to give it, hand-written versioned migrations; ported on a branch, not cut over)

Held up, on a production build against a local database:

- **Nine languages from one callback.** The application has no i18n framework; its sign-in pages take the language from `?locale=`. The form sends it in a request header, `i18n({ detection: ['callback'], getLocale })` reads the header and falls back to `Accept-Language`, and the mail callback reads the same header from the `request` it is handed. A browser whose `Accept-Language` is English got the form, the wrong-code refusal and the wrong-password refusal in Greek and French.
- **A role that only an operator gives.** `user.additionalFields.role` with `input: false` and no default: signing up, the code sign-in that makes the account and `update-user` all refuse or ignore it (`FIELD_NOT_ALLOWED` from `update-user`), and a role changed in the database shows on the session already open at its next request, with no session to end.
- **The library's tables in the second of two databases.** They went into the analytics database in a schema of their own, as one of the application's own versioned migrations, written to be safe to run twice because the application's migration runner expects that of every file. Applied to an empty schema, over existing rows, and again.
- **A proxy that asks sign-in only when the request carries a session cookie.** Anonymous pages made no request to `/api/auth`, and the cookie test matches the prefixed name a secure origin uses.

Fixed since:

- **The i18n client plugin carried types only.** `i18nClient({ locale })` sends the page's language with every request as `Accept-Language`, which the default `header` strategy reads, and `currentLocale()` gives any callback run during a request the locale the plugin resolved. The mail callbacks keep their signatures. property-os can replace its invented header and its second resolution with the two when it moves to this release.
- **A field typed as a list of literals was typed and not checked.** Tried 2026-11-29: `type: ["free", "paid"]` typed the field and nothing refused another value from a request. Fixed the same day: a value outside the list is refused with 400 `VALIDATION_ERROR` where input is parsed (`db/schema.ts`). Whether the schema generators write a `CHECK` constraint for such a field was not looked at, so a write that goes around the library is not held.

Not exercised:

- **Mail.** The local build had no mail settings, so a production-mode request for a code logged "Failed to run background task" and answered success, as on every other site. The nine emails are covered by tests on the memory store only.

Not the library's, worth knowing for the next one:

- **A project whose production domain does not resolve is ported, not cut over.** The only domain on the hosting project and on the provider's production instance was not delegated, and the rename the repository had been through was not deployed. Check the domain before planning a cutover.
- **`generate --if-not-exists` already writes statements that can be run again.** This port added `IF NOT EXISTS` by hand before finding the flag; the application's instructions name it now.
- **`callback` alone leaves the refusals made before an endpoint in the default language** (the rate limit, the origin check), as the i18n page says. `header` goes after it here.
- **A dead-code tool reports the CLI's config as an unused file** (nothing imports `auth.cli.ts`). List it as an entry point.
- **The numbers the pages quote belong in a module both sides import.** How long a code lasts and the shortest password were written once in the server's configuration and once for the browser. A small module with no server imports holds them now.
- **A gate read through a pipe reports the pipe.** `check | tail; echo $?` printed 0 while the format step had failed and the tests after it had not run. Read each step's own exit code, and compare with the main branch: here the format step fails there too, on three files the port did not touch.
- **Formatting the whole repository rewrites files the project left unformatted.** Format the paths the change touched.
- **The last deployment had uploaded `.env.production`.** The third project in a row; the branch adds the deploy ignore file, and the first deploy from it needs the hosting project's variable names compared with what that file used to supply.

### entromail (a TanStack Start dashboard on Cloudflare Workers in SPA mode, a Go API that keeps its own sessions and its own users, a self-hosted build with no Worker at all, five languages; the provider's token was exchanged at the API)

Held up, in production:

- **The library as the issuer for a backend in another language.** The `jwt` plugin signs an RS256 token with `issuer`, `audience`, a one-minute `expirationTime` and a `definePayload` that adds the address, `email_verified` and the session id; the Go API reads the key set at `/jwks`, checks issuer and audience, and opens its own session for it. No shared database and no shared secret for sign-in itself.
- **Kysely with postgres.js in a Worker.** One client per request through `perRequest` from the Cloudflare package (`max: 1`, `prepare: false`), against a pooled endpoint with TLS: the key set, a session read and three overlapping requests for a code all answered from the deployed Worker. The CapyDB adapter is not the only way that works there.
- **A server route in an application that renders nothing on the server.** The dashboard is a client application (the root route has `ssr: false`, the build prerenders a shell); `authHandlers` on `/api/auth/$` is the one thing its Worker does, and a build without the feature answers 404 from the same route.
- **Database hooks as the source of events for another service.** `databaseHooks.session.delete.after`, `databaseHooks.user.delete.after` and `emailAndPassword.onPasswordReset` (the emailed-code reset calls it too) with `revokeSessionsOnPasswordReset` cover "a session ended", "the account is gone" and "the password changed"; a sign-out with no session answers 200 and fires nothing.
- **A config that reads `import.meta.env` under the CLI.** `generate --if-not-exists` loaded a configuration that imports modules written for Vite.

Fixed since:

- **Nothing told another service that a session ended.** The `accountEvents` plugin posts `session.ended` and `user.deleted` as Standard Webhooks, from the plugin's own database hooks, so they sit beside the application's. A password change has no event of its own: no single hook sees the user and the password write together (a single update, a bulk update whose after-hook gets no row, and a create), so the docs point at `revokeSessionsOnPasswordReset`, which ends the sessions and sends one event each. The application still runs its own copy; it moves when it takes an rc that has the plugin.
- **The Cloudflare guide did not say how the settings reach the Worker.** It has a section for a Worker configured by `cloudflare.config.ts`: declare each setting under `env`, what is silently absent in development, and that setting a secret deploys. Checked on `@cloudflare/vite-plugin` 2.0.0-rc.6 and `cf` 1.0.0-rc.6 only.
- **`hooks` that failed could not say so without failing the request.** The `outbox` plugin keeps such work and retries it, and `accountEvents` delivers through it when it is configured (same `webhook-id`, signed anew each time). The mail application can replace its own signed events with the two when it moves to this release.

Not the library's, worth knowing for the next one:

- **Deploy the issuer before the verifier.** The Worker serves the key set, so it went first and was proven alone (key set, a planted code, the token's claims) while the API still trusted the old provider; people already signed in at the API kept working throughout. The API followed, and its own deploy script would have put the previous image back.
- **A token without a name must not overwrite one.** The API used to fill a missing name with the start of the address and write it over the person's own on every sign-in. Whoever keeps the profile is the one to keep the name.
- **Between two sign-outs something has to wait.** Ending the sign-in session first makes the API refuse the sign-out it no longer has a session for; ending the API's first makes the bridge open a new one. The API's goes first and the bridge is told a sign-out is under way.
- **Read the provider's sign-up mode before choosing the new flow.** It took public sign-ups, so a code that makes the account opened nothing new.
- **Check that the pipeline runs at all.** Every run had been failing at its start for weeks on a spending limit, so a push deployed nothing and the Linux-only suite could not run; both deploys were made by hand with the project's own scripts.
- **Setting a secret deploys.** It makes a new version of the live Worker and routes traffic to it; harmless here, and the version to go back to afterwards is that one, not the one before.
- **A subprocessor list changes when the provider holds nothing, not when the code stops calling it.** The provider's row stays on the public page until its application is deleted; that is on the owner's list.

### idominikos.com (a static Next.js site whose only signed-in person is its owner, GitHub the only way in, no database at all; ported on a branch, not deployed)

Held up, on a production build and in tests with GitHub stood in:

- **Stateless mode as the whole design.** With no `database` the session and the provider account live in encrypted cookies; an instance built fresh from the same settings reads who is signed in from the cookies alone, cookies signed with another secret are nobody, and signing out clears them. Nothing is constructed or dialled at import.
- **`customSession` with `getAccountCookie`** hands the provider's own id for the account (`accountId`) out with the session, checked against the session's user, so an account cookie from another sign-in proves nothing.
- **`baseURL` as `{ allowedHosts, fallback }`** keeps the callback at the site's own address whatever host a request names.

Fixed since:

- **`listUserAccounts` was empty on an instance that did not make the sign-in.** Without a database it now adds the account from the signed cookie, under the rule the token endpoints apply to it and without its tokens. With a database the rows stay the only record. `unlinkAccount` has nothing to remove in that mode and answers `ACCOUNT_NOT_FOUND`; the sessions page says so.
- **No documented way to carry a provider's stable id.** The OAuth page says it is the account's `accountId`, why a user field is the wrong place for it, and how to read it; the accounts page points there.

Not the library's, worth knowing for the next one:

- **Look at the repository's history before designing.** The admin area had run on the upstream library before the hosted provider; that commit was most of the port.
- **A site that is deployed by hand may have commits waiting.** Three dependency bumps sat on the main branch, not yet deployed, so deploying the port would have shipped them too; it stays on its branch until the owner says.
- **The provider's keys were never in production**, so the admin area answered 500 there. The port answers with which settings are missing.

## Found by the third dogfood (Entrolytics, 2026-11-27)

Entrolytics has a dashboard on one host and an API on another. The dashboard serves sign-in; the API is sent a token from the `jwt` plugin and checks it in process against the same database. Its own accounts live in its own table and are attached to an identity as the session is made. On `1.8.0-rc.4`:

Fixed since:

- **`verifyJWT` answered "not valid" when it could not read the keys.** Fixed 2026-11-29: a failed key read throws, and `null` means only a token that was checked and refused. Entrolytics can go back to `auth.api.verifyJWT` when it moves to this release; not done.
- **A refused token said nothing above debug level, and the issuer is `baseURL` to the character.** Fixed 2026-11-29: a token refused for its issuer or audience is logged at warn with both values, and the JWT page says the two are `baseURL` exactly as written.
- **"A code first, a password later" was a supported shape that the docs did not show.** Documented 2026-11-29 on the email OTP page, with what happens to a password set before the address was proven.
- **Refusing a session from `databaseHooks.session.create.before` worked and was not documented.** Documented 2026-11-29 on the database page, and pinned by a test (`db/db.test.ts`).
- **The instance's type could not be written down.** Fixed 2026-11-29. The inferred type named five `zod` internals, three `@simplewebauthn/server` types, `StandardSchemaV1.Issue` of `better-call`, and two types of our own that were not exported (`SchemaCheck`, `BatchResponseItem`); the opsisid package carried a private copy of `better-call`'s types. They are exported from the entry that leaks them, the one namespace member is written out in place, and opsisid lists `better-call` as a peer. It shows only against packed packages in an install of their own, so `pnpm typecheck:packed` (`scripts/check-consumer-types.mjs`) packs them, installs them outside the workspace and compiles one file a plugin package; it is part of a release. An application that imports only `/minimal` built, but its declaration named four types through the core package, which it cannot resolve; the minimal entry exports the core's types since `1.8.0-rc.11`, and the check compiles such an application as a second program.

## Found by adding passkeys to Nami (2026-11-26)

Nami got passkeys on the web and the phone on `1.8.0-rc.3` (sign in, manage, and sign up with one in place of a password). What it had to build for want of it here:

Fixed since:

- **No passkey client for a native app.** Fixed 2026-11-26: `passkeyClient({ ceremony })` takes the app's own sheet (`create` and `get`), so the client's actions work without `navigator.credentials`; `passkeyCeremonyEnded` is how the sheet says it was closed. The docs showed `passkeyClient()` beside the Expo client as if it ran natively; that section is rewritten. Run against the server with a software authenticator, beside the real Expo client (`packages/expo/test/passkey-ceremony.test.ts`): the challenge cookie goes through its store, signed in and signed out. Not on a device, and Nami still uses its own calls.
- **The options carried no `hints`.** Fixed 2026-11-26: `registration.hints` and `authentication.hints` on the plugin, and `hints` on `addPasskey` and `signIn.passkey` for one call. `preferredAuthenticatorType` of the options generator was not used: it also sets `authenticatorAttachment`, which restricts where a hint only orders.
- **A sheet the person closed came back as a failure, under three codes.** Fixed 2026-11-26: the client tags the error where the ceremony threw (`reason`: `"cancelled"` or `"already-registered"`) and `getPasskeyCeremonyEnd(error)` reads it. The codes are unchanged, so `signIn.passkey` still codes a browser without WebAuthn or a lost request as `AUTH_CANCELLED`; those carry no reason.
- **Removing a passkey asked for no fresh session; adding one does.** Fixed 2026-11-26: `/passkey/delete-passkey` answers 403 `SESSION_NOT_FRESH` from a stale session (off where `session.freshAge` is 0). The Iris block already asks "is it you?" for it. An account without a password answers with the emailed code only where the app has `emailOTP` and sets `emailCode`; BizAtlas has no mail sender, so a provider-only account there signs in again before it can remove a passkey. Nami can drop its own before-hook for it when it moves to this release.
- **Naming an Android app took two encodings of one certificate.** Fixed 2026-11-26: `androidPasskeyOrigin` gives the `android:apk-key-hash:` origin and `androidAssetLinks` the statement for `assetlinks.json`, both from the fingerprint as Play Console prints it. Checked against the encoding Android documents, not against a device.
- **The Iris sign-up handlers had no passkey in place of a password.** Built 2026-12-03, as designed on 2026-11-29: `signUpHandlers(client, { credential: "passkey" })` with the `SignupForm` block's `credential="passkey"`. The form's details send a sign-in code, the code signs in and so creates the account, and the block's last step adds the passkey from a button, beside "Not now"; no password is set. An address that has an account is signed into it; where that account has two-factor on, the code step says to sign in and nothing is added. Tested on a server with a software authenticator, through the handlers and through the block. Left to the application, and said in the docs: the sign-in page has to offer the emailed code, and the captcha plugin has to be told to cover `/email-otp/send-verification-otp`. Its limits: the passkey sheet of a real browser never ran, since the tests use a software authenticator and the browser pass was the block's simulation; a client without `emailOTPClient` fails at the code step and not when the handlers are made, because a client answers for any path; the sentence for an account with two-factor on is the application's to translate (`existingAccountMessage`); and no test asks for a code without a captcha token, the docs carry that instruction.

Waiting on the owner:

- **The Iris UI side of it is not published.** It is commit `08da22a` on that repository's local `main`. The look of the passkey step and whether "Not now" stays are the owner's to confirm, and pushing publishes the design system's site. Until then an application cannot add the block with the new step.

Not a fault: `/two-factor/passkey-options` and `/two-factor/verify-passkey` are registered whatever `secondFactor` says, and refuse when it is off.

## Found by moving the dogfoods to 1.8.0-rc.2 (2026-11-26)

Both moved without a schema change: BizAtlas from beta.11, Nami from beta.12.

Fixed since:

- **An account with two-factor on cannot add a provider unless the app offers linking.** The refusal of an unlinked provider (`PROVIDER_NOT_LINKED`) leaves `linkSocial` as the only way, and Nami had `/link-social` in `disabledPaths` (opened and given a screen on both apps the same day; BizAtlas got providers and the Iris connections section). The upgrade guide says so, and since 2026-11-26 a warning at start-up does too, when a social provider is configured, provider sign-ins are held to the second step and `/link-social` is in `disabledPaths`. It does not look at providers that plugins add (generic OAuth, SSO).
- **A native app could not tell that refusal from any other.** Fixed 2026-11-26: the Expo client read the held-back mark and the cookie from the address the browser returned to, and dropped `error`. `signIn.social` and `linkSocial` now resolve with `error` and `errorDescription` in their data. It needs an `errorCallbackURL` of the app's own, under `callbackURL`: Android resolves the browser session only for an address that starts with it. Nami's phone does not read it yet.
- **The Iris handlers named no address for a refused provider return.** Fixed 2026-11-26: `signInHandlers`, `signUpHandlers` and `accountSecurityHandlers` take `errorCallbackURL`. Released in `1.8.0-rc.3`; BizAtlas dropped its own `onProvider` and `onConnect` for it.
- **The Iris `AccountSecurity` block could not answer `SESSION_NOT_FRESH`.** Fixed 2026-11-26, in three places: the block asks "is it you?" in a dialog and makes the change again (Iris UI `17584ea`, live on its site); `loadAccountSecurity` answers `identityWays` and `accountSecurityHandlers` answers `onConfirmIdentity`; and a passkey used from a signed-in session of an account with two-factor on now renews the session, which it did not. An account with no password and no two-factor (made through a provider, or with a passkey) had no way to answer; since 2026-11-26 `emailCode` in the options offers a code sent to its address (`emailOtp.renewSession`), in the handlers here and in the block (Iris UI branch `feat/identity-email-code`, merged to its local `main`, not pushed). Which second steps an account set up was not told to a signed-in client, so the block offered the ones the app offers; since 2026-11-29 `GET /two-factor/list-methods` answers them and `loadAccountSecurity` names the authenticator app only for an account that has one.
- **The release.** npm asks for an approval on every publish and every `dist-tag add`; `scripts/entro-publish.mjs` publishes directly with a token that is let past the second factor, and stages for one approval otherwise. The direct path ran for `1.8.0-rc.3`: 21 packages, no approval.
- **The seam tests sometimes ended with a stray error.** Fixed 2026-11-29. happy-dom's `Element.animate` rejects a cancelled animation with nothing to catch it. The seam environment removes the method, so Motion takes its path without it, and each test unmounts its roots before the page is cleared (`seam/environment.ts`, `seam/dom.tsx`). 5 of 12 full runs ended on the error before, none of 16 after.

Still open:

- **Upstream tests written for the standalone approval endpoints fail when taken alone.** Not a fault here, a note for the next sync: `next` carries the adapted forms.

## A passkey whose delete the database does not confirm stays marked

If the database refuses or never answers a passkey delete, for example because a row elsewhere still points at it, that passkey stays marked. It still signs in, and no other passkey of the account can be removed until its removal goes through. An error cannot tell a delete that was refused from one that is still on its way, so the mark is only cleared when a delete comes back without an error.

- Where: the announcement in the account's claim (`packages/entro-auth/src/plugins/two-factor/claim.ts`, `removing` / `removingPasskey` / `removedPasskey`) and the delete guard (`packages/passkey/src/second-factor-guard.ts`, `PASSKEY_REMOVAL_PENDING`).
- What it would take: a way to tell the two cases apart, such as a delete the database can be asked about afterwards, or adapters that run the claim and the delete in one transaction. Short of that, the options are a second announcement slot, so other passkeys can still be removed, and refusing sign-in with a marked passkey.
- Narrowed 2026-12-15 (owner's choice): a marked passkey no longer signs in or answers a second step (`isPasskeyBeingRemoved`, passkey plugin); retrying its removal clears it. Still open: other passkeys of the account cannot be removed until it is.
- Added 2026-11-24.
- Narrowed 2026-11-29: where the adapter runs transactions the delete gets one of its own. A statement the database refuses inside it is rolled back, so it is known not to be on its way: the announcement is withdrawn and the answer is 409 `PASSKEY_NOT_REMOVED`. What is left is a database without transactions, and a commit whose outcome is not known. The claim itself cannot share the transaction: other requests have to see it the moment it is taken.

## Found by the first dogfood (BizAtlas, 2026-11-24)

BizAtlas replaced Clerk with the packages as published (`1.8.0-beta.11`): TanStack Start on Cloudflare Workers, CapyDB, a Python API that verifies the JWT, the Iris blocks in Greek.

### Fixed the same day

Unreleased until the next version is published; each has a changeset.

- `verify-totp` answered a stale user and the token of the session it had just replaced when it finished a setup. Inherited from upstream.
- The CLI could not be run with `pnpm dlx`: the rename had scoped the command's name. Commands are `entro-auth`, `entro-auth-cli` and `auth`.
- New package `@entro-auth/cloudflare`: `perRequest` (one connection and auth instance per request; the module-level setup fails under parallel requests on Workers) and the `cloudflare()` plugin (the visitor's address from `CF-Connecting-IP`; without it every visitor shared one rate limit).
- New package `@entro-auth/tanstack-start`: `authHandlers`, and `sessionToken` / `tokenStore`, which keep one JWT between the browser and the server instead of signing one per rendered page.
- Docs: the Cloudflare guide says what a request costs and how to keep page views off the database (cookie cache, the JWT header on `/get-session`, rate-limit rules, `enabled: true` with database storage) and how to give the schema generator a config of its own; the CapyDB page warns about module scope on Workers; the JWT page says a token outlives its session and user; the Iris page says the blocks show the server's messages.
- A Greek locale (`el`), and `formatDevice` for the session names of the Iris handlers.

BizAtlas moves onto the two packages once they are published: the change is saved as `.nope/entro-auth-packages.patch` in its `feat/entro-auth` worktree (9 files, 200 lines fewer), and was run in the Worker against packed tarballs.

### Fixed since

- **Correction:** an earlier version of this list said the first `generate` fails because the config imports `./auth-schema` before it exists. It does not: the CLI recognizes that import (`packages/cli/src/utils/get-config.ts`, `resolvesMissingOutputModule`), checked by running it. The claim was never tested during the dogfood.
- **Tables could only land in `public`.** Fixed by the upstream sync of 2026-11-26: `drizzleAdapter(db, { provider: "pg", schemaName: "auth" })` makes `generate` write `pgSchema("auth")` and `authSchema.table(...)` (`packages/drizzle-adapter/src/generate-drizzle-schema.ts`, with tests). BizAtlas still keeps its tables in `public`; not moved.
- **The built-in locales translated the 35 core codes only.** Fixed in `1.8.0-beta.15`: the packs cover every plugin code (237 messages), two-factor and passkey among them. BizAtlas can drop its own Greek for them (`app/web/src/server/auth-messages.ts`); not done.
- **In Iris UI and live on its site (2026-11-25):** `SignupForm` takes `productUpdatesChoice` and `terms` to leave those parts out, and `email` to start with an invited address; `SignIn` and `SignupForm` take `labels.showPassword` / `labels.hidePassword`; `SignIn` takes `resume` and opens on its second step for a sign-in that came back held; a `Waitlist` block joins the waitlist. Seam tests in `packages/iris/seam` render each against a real server.
- **The auth chunk of a Worker was 2.3 MB (512 KB compressed).** Looked at 2026-11-29, nothing trimmed. Bundled for a Worker from `1.8.0-rc.9` with the Drizzle adapter, `drizzle-orm` left out: `/minimal` with no plugin is 1.1 MB (550 KB minified, 161 KB compressed after that); with email OTP, two-factor, organization and JWT 1.5 MB (735 KB, 200 KB); with the passkey plugin added 2.2 MB (1.09 MB, 299 KB), which is the figure above before minifying. The largest parts, minified: organization 107 KB, the core routes 102 KB, `zod` about 100 KB, the social providers 60 KB (all of them, whether configured or not), `jose` 46 KB, the core database layer 44 KB, two-factor 34 KB. The passkey plugin costs about 350 KB, nearly all of it `@simplewebauthn/server` with `asn1js` and `@peculiar/x509`, which check attestation certificates. The main entry in place of `/minimal` adds Kysely, 186 KB. A plugin imported from the barrel weighs the same as from its own path. What could be trimmed, each a change of its own: load a social provider only when configured (up to 55 KB, and it drifts from upstream), keep the Drizzle schema generator out of the adapter's run-time entry (10 KB), and nothing on our side for the passkey plugin's dependencies. Looked at once more the same day for a trim that changes nothing at run time: there is none. Every package already declares `sideEffects: false`, so what is in the bundle is reached: the social providers through the registry that makes a provider from its name, the memory adapter as the fallback of a configuration without a database, the schema generator through the adapter's `createSchema`. Loading any of them on demand does not make a Worker's upload smaller, since the bundle holds the module either way; leaving one out means the application names what it uses, which is a change of the configuration's shape and not a trim.

### Still open

- **Round trips from Cloudflare (measured 2026-12-16).** From a Worker in Amsterdam to PostgreSQL in Helsinki (about 28 ms apart), `postgres` with `max: 1`, `prepare: false`, 32 samples each: connection and first query 279 ms median (about nine round trips), each further query 28 ms; through Hyperdrive with caching off 48 ms and 43 ms (its cold first call 268 ms); D1 14 ms a query. Statements per request on 2.0.0 (SQLite, all sequential): valid `/get-session` 2, `/sign-in/email` 3, `/sign-up/email` 4 (6 with `transaction: true`), `/update-user` and `/list-sessions` 3, `/sign-out` 5; database rate limiting adds 2 before every counted request and a third, awaited sweep when a window rolls over; the JWT plugin's `set-auth-jwt` makes a valid `/get-session` 3. The Kysely adapter's schema check runs on the first request of each instance (2 round trips on SQLite/D1, 2 catalog queries on PostgreSQL), so under `perRequest` every request, `/ok` included, opens a connection; Drizzle checked in memory when this was measured, and since 2026-12-23 also runs one catalog query. Since the same day `perRequest` keeps a pass for the life of the isolate, so only its first requests pay for either. In production: app.entropost.com (1.10.2, Drizzle, PostgreSQL per request) answered `/get-session` without a cookie in 7 ms server wall time (p50), `/jwks` (connection and one query) in 326 ms, and the rate-limited `/ok` in 396 ms; demo.auth.entro314.com (D1) `/ok` in 29 ms. The Cloudflare guide now has these numbers, recommends Hyperdrive with caching off, and `validateSchema: false` with `check schema` at deploy on Kysely. Not measured: Drizzle on PostgreSQL statement counts (expected equal), Hyperdrive with caching on, a database far from the Worker. Scripts and raw data were kept only in a scratch folder.
- **`set-auth-jwt` is still signed on every `/get-session`** unless turned off. Documented now; changing the default would drift from upstream.

### Iris UI (its own repository)

- **Default labels are sample copy from the owner's other products**, on purpose (Iris UI `docs/demo-world.md`): "Sign in to CapyDB", "CapyDB member", another product's name in the SignupForm region label, "Remembered for 30 days". An app that overrides only some labels ships the rest, and Entro Auth sessions last 7 days by default, not 30. Open question for the design system: neutral words when a block runs real handlers, or a note in each block's docs to replace them all. Changed 2026-12-15 (owner's choice): with real handlers, SignIn, SignupForm and LoginCentered default to neutral wording (no product name, no fixed "remembered" duration), product copy only in the simulation; Iris UI `d1f397e`, pushed, its CI green. With real handlers and no brand passed, LoginCentered's top bar is empty.
- **`shadcn add` stops at an overwrite prompt** when a block shares a file with what is installed; `--yes` does not answer it, and without a terminal the command ends there (`yes n |` gets past it).
- **A press on "Create account" could submit nothing.** Reproduced 2026-11-29 in a browser against the block's preview. With a field still focused and not valid, the press blurs the field, its error appears, and the button moves down 11 to 16 px between the press and the release: a press in the upper part of the button is released above it and the click goes to the form. Fixed in Iris UI `d5c8855` (the submit button keeps the focus where it is on a press), on its local `backlog/iris` branch, not pushed. The four other blocks that show an error on blur were checked the same way. `SignIn` lost a press in the upper two thirds of its button (it moves 24 px) and `LoginCentered` one near the top (12 px): fixed alike in Iris UI `34d13d6`, local too. In `NewsletterSignup` and `SiteFooter` the button sits beside the field and does not move; they are unchanged. That fix and its SignIn and LoginCentered counterpart (`34d13d6`) are on Iris UI's main since 2026-11-29.

### Not exercised

Passkeys were run on 2026-11-25 in the BizAtlas Worker, in a headless Chrome with a virtual authenticator: registration, sign-in with the passkey alone, two-factor turned on with it, and the second step after a password. Nothing was deployed, so the gate, the Cloudflare address header in production and the round trips from the edge are untested there. Single sign-on, emailed codes and password reset are not configured in BizAtlas (no mail sender).

## Found by the second dogfood (Nami, 2026-11-25)

Nami (Next.js and Expo, raw postgres-js, an MCP server) was rebuilt on Entro Auth on a branch: the Kysely adapter in a Postgres schema of its own, emailed codes, Google and Apple, two-factor with an authenticator app, the Expo client, and the MCP authorization server. Nami works around each one in its own configuration, on the beta it was built against; what the fork has fixed since is listed first.

### Fixed since

- **An unverified sign-up kept its password after someone else verified the address.** A second sign-up for an unverified address that gives a different password now removes the pending one, and is sent its own verification (`sign-up.ts`).
- **Two-factor gated only password sign-in.** Every sign-in path is held to the second step by default (`enforceOn: "credentials"` is the earlier scope), and a held-back redirect is marked with `twoFactorRedirect=true`.
- **A held-back callback gave the page nothing to go on.** A redirecting sign-in that is held back carries `twoFactorRedirect=true` and `twoFactorMethods` on its address; the Expo client's `signIn.social` reports both, and the Iris handlers read them with `secondFactorFromRedirect` and offer the second step for every way in. The Iris UI `SignIn` block takes that as `resume` and opens on its second step.
- **Codes checked for a live session were not counted.** Wrong ones now count toward the account lockout, and a right one renews the session, which is fresh (`verify-two-factor.ts`).
- **Endpoints that took any live session, however old.** A fresh session is now required by `/link-social`, by enabling, disabling, reading the TOTP URI and generating backup codes when `allowPasswordless` leaves no password to ask for, and by a change of address the current address does not confirm (`/change-email` without `sendChangeEmailConfirmation`, `/email-otp/request-email-change` without `verifyCurrentEmail`). `/unlink-account` already required one; this list was wrong to name it. The session revocations are left to the session-list item below.
- **`/delete-user` answered 400 `SESSION_EXPIRED` for a session that is not fresh.** It now answers 403 `SESSION_NOT_FRESH`, as every other endpoint does.
- **An account screen could not list devices without re-authenticating, or revoke one without its token.** `/list-devices` lists the sessions by id with no token, for any live session, and `/revoke-session` takes an id. Revocation stays open to any live session on purpose: it only removes access, and a fresh-session rule would stop an owner evicting a thief.
- **The origin check is off under `NODE_ENV=test`.** Kept (the suite and upstream rely on it) and documented in `reference/security.mdx`: set `advanced.disableOriginCheck: false` to test `trustedOrigins`.
- **The Expo client had no helper for a bearer token.** `authClient.getBearerToken()` returns the signed session token for an `Authorization` header; the Expo guide shows it, and the bearer plugin's docs now say what `set-auth-token` carries and what `requireSignature` needs.
- **Apple's client secret had to be signed and re-signed by the application.** The provider takes `signingKey: { teamId, keyId, privateKey }` and signs the secret itself, renewing it before it ends.
- **The i18n cookie strategy matched only an exact locale key.** Every strategy now matches a tag, then its language (`el-GR` → `el`), and a dictionary keyed by a full tag is reachable from the header.
- **`generate` printed a bare `ECONNREFUSED` when it could not reach the database.** It now says the database could not be reached, why the command needs it, and exits with 1.
- **The MCP protected resource document had no option for `resource_name` or `resource_documentation`.** `mcp({ resourceMetadata })` takes the describing fields.
- **The Iris account blocks broke on a session that was no longer fresh.** The sessions section reads `/list-devices` and revokes by id (no tokens on the page, any live session), and the handlers call `onSessionNotFresh` when the server asks for a recent sign-in. BizAtlas has to pass that option and move to this release.
- **The Kysely adapter could not share a client that returns timestamps as strings.** `database: { …, datesAsStrings: true }` sends ISO strings and reads strings back as dates. Proved against a stand-in client behind the real PostgreSQL compiler; Nami dropping its second client is the real check.
- **Locale packs held core codes only.** All 23 now translate the two-factor and email OTP codes (21 messages each), checked against the plugins' own code lists. Not reviewed by native speakers.
- **`generate` for Kysely wrote statements that could not be run twice.** `generate --if-not-exists` writes `IF NOT EXISTS` on every table, column and index, on PostgreSQL only.
- **Renewing a session ended what was bound to it.** `internalAdapter.renewSession` changes the token and `createdAt` and keeps the id, in the database, in secondary storage and with both; a code checked for a live session uses it, so an OAuth grant issued in that session stays valid.
- **No step-up for an account without two-factor.** `POST /renew-session` takes the account's password and `POST /email-otp/renew-session` a sign-in code sent to the account's own address; both renew the current session through `renewSession` and are rate limited as sign-in is. An account with two-factor on is refused with `SECOND_FACTOR_REQUIRED` (403), by a `session.update.before` hook that does not depend on hook order, and checks a code instead. Known limit: for a session that arrives as a bearer token the refusal comes after the proof is checked, so the answer there says whether the password was right, and a right emailed code is spent.
- **Turning two-factor on or off ended the session and started another**, which ended OAuth grants issued in it. All six places (`enable` for sent codes and with `skipVerificationOnEnable`, `disable`, the first app code, the first sent code, and the passkey step) renew through `renewSessionAfterChange` (`plugins/two-factor/utils.ts`). A session that cannot be renewed does not undo the change: one that ended meanwhile is not brought back, and one an application hook refused keeps its token.
- **The client's `$fetch` error type had no `code`.** Its default error type is now `{ code?, message? }` (`client/config.ts`); a call that names its own keeps it. The `EntroFetch` type handed to plugins is unchanged.
- **Ten email OTP refusals had a message and no code.** Each carries one of eight new codes now (`plugins/email-otp/error-codes.ts`), with its message and status as they were, and all 23 locale packs translate them.
- **An error thrown from a before hook was never translated.** Dispatch ended the request without after hooks, and translation is one. `alsoOnRefusal` (`api/dispatch.ts`) marks an after hook to run for such a refusal as well; only the i18n hook is marked, so no other after hook sees anything new. The refusal's own headers are carried over, and a redirect thrown from a before hook is untouched.
- **The docs did not say which metadata documents an application serves itself.** `plugins/oauth-provider` now lists, for a handler mounted under a base path, which well-known paths reach it and which need a route (the RFC 8414 path-insertion one), with the helpers' `Cache-Control` default and how to set it; `plugins/mcp` says the same of the protected resource document and shows the route.
- **The Expo guide named SDK 55 and said nothing about the app's language.** It now states what the package is developed against (SDK 58, React Native 0.88, read from its `package.json`) and its peer ranges, and shows how to send `Accept-Language` from the client, for one call, and how an email callback reads it. A test sends it through the Expo client.
- **No waitlist or invitation feature.** The `waitlist` plugin (`plugins/waitlist`): a public join that answers the same for any address; invite, list and remove from server code, or over HTTP for the users `canManage` names; an invitation opened by an emailed token that lets its address sign up in any way. The rule sits on `user.create.before`, with an earlier refusal on `/sign-up/email` so that it does not tell registered addresses apart. `signUp: "open"` lifts the rule and keeps the list. The invitation reaches a sign-up by cookie, by the `x-invitation-token` header, or through the OAuth state of a provider sign-in (`addOAuthServerContext`), which is how a native app's provider sign-up is let through; an Expo test covers that. Still refused: a person invited to an organization or provisioned through SSO who has no invitation here.
- **Locale packs left most plugins in English.** All 23 now hold 237 messages: every code of the core (17 were missing) and of the plugins in the main package, and the passkey plugin's. The coverage test reads the code lists from the plugins themselves, so a new code fails it until it is translated. Translated by model, 171 codes at a time; not reviewed by native speakers.
- **A provider account was linked before the second step was passed.** Closed by refusing, not by deferring: where a provider sign-in is held to the second step, a provider that is not linked yet is not linked to an account with two-factor on. The sign-in is refused with `PROVIDER_NOT_LINKED` and writes nothing, and the provider is linked from a signed-in session with `linkSocial`. Core marks the implicit link for the write (`setImplicitAccountLink`, `core/utils/auth-completion.ts`) and the two-factor plugin refuses it in `account.create.before`. The trade: such a person can no longer start with the provider and take the second step in the same sign-in. Deferring the link until the step passes would keep that, at the cost of a pending link stored with the challenge and replayed later; not built. Tested through every caller of the OAuth handler: `/callback/:id`, an ID token, One Tap, the OAuth proxy, and SSO by OIDC and by SAML. Each turns the refusal into its own redirect or JSON answer.
- **A sign-in finished through the OAuth proxy was not held to the second step.** Its two endpoints were missing from `ALL_SIGN_IN_PATHS` (`plugins/two-factor/constant.ts`), found while checking every caller of the OAuth handler against that list. Both are in it now, with a test for each.
- **The rest of what the i18n plugin answered in English.** The packs hold 294 messages now, with the API key and CIBA codes and the SSO plugin's seven declared ones. A refusal before any endpoint (rate limiter, origin check) is translated in the plugin's `onResponse`, which is handed the request and is now called for the rate limiter's answer too; that answer carries `TOO_MANY_REQUESTS`. Only the `header` and `cookie` strategies apply there.
- **`next build` in `docs` failed** while prerendering, from `fumadocs-ui` 16.19.7. Fixed 2026-11-26, three causes: the version dropdown in the sidebar groups its tabs by the page tree, which it reads from the docs layout, and the sidebar is drawn beside that layout (it now gets the tree handed in); the blog used the Glass layout's table of contents, which now reads that layout's context (the blog draws its own from the generic pieces); and the `layout:` variant now matches a direct child of the layout only, so the blog's contents column had no width (the layout marker moved to the column's parent). Built, and both seen in headless Chrome; the search index upload that follows a build (`sync-typesense`) was not run.
- **A re-link for more scopes needed a fresh session.** Fixed 2026-11-29: going back to a provider with exactly one link needs none, and the signed state names that account; the callback refuses another account, or one unlinked meanwhile, with `account_does_not_match`. A provider that is not linked, a second account of the same provider, and the id-token path are as before.
- **No endpoint set a password from a fresh session.** Fixed 2026-11-29: `emailAndPassword.allowSetPassword` serves `POST /set-password` for a session inside `freshAge` and an account with no password, held to the length limits, the breach check and the password rate limit. Off by default; `setPassword` stays server-only and pinned.

### Security

- **A provider profile with an unverified email is refused only where the provider is configured with `requireEmailVerification`.** The option exists per provider (`concepts/oauth.mdx`) and is off by default, so the earlier wording here (nothing requires it) was wrong. Nami can replace its `databaseHooks.user.create.before` refusal with it. Open: whether the default should be on.

### Providers, OAuth and MCP

- **An authorization request waiting at the login page resumes after any sign-in whose request carries `oauth_query`** (`sign-in-flow.mdx`); `oauthProviderClient` adds it. The earlier wording here was wrong: Nami's sign-in calls bypass the client, which is why only one path resumed. To check when Nami moves to the new beta: the social callback and the second step, through the client. Checked 2026-11-29 in the library's own tests, through the client: a provider callback resumes, and one case did not, a provider sign-in held to the second step, where the request was gone by the time the step was passed. Fixed: the held sign-in keeps the request in a signed cookie (`oauth_held_query`, ten minutes) and the sign-in that completes it resumes from there (`oauth-provider/src/oauth.ts`, `social-resume.test.ts`). Nami read 2026-11-29: it never depended on this. Its sign-in calls go through the client's `$fetch`, and it hands the provider `callbackURL` and `errorCallbackURL` set to the sign-in page with its whole query, so the waiting request stays in the address through a provider sign-in and a second step, and the page calls `/oauth2/continue` once signed in.

### Adapters, CLI and i18n

- **Plugin error codes, one import shape (2026-12-08).** Every plugin exports `<PLUGIN>_ERROR_CODES` from its server and its client entry point, and each client plugin with codes carries them as `$ERROR_CODES`; `plugins/error-codes.test.ts` in the main package fails when the two entry points differ or a plugin answers with codes it does not export, and the i18n test finds every exported `*_ERROR_CODES` by name and fails when the English pack lacks one of its codes. The packs hold 391 messages a language (SIWE, DBSC, OpsisID, three codes that had been written inline and, since 2026-12-23, the agent auth plugin's; the new ones machine-translated). An agent auth body keeps the protocol's lowercase `error` and adds `code`, its key in `AGENT_AUTH_ERROR_CODES`, unless its message is more specific than the declared one. Not covered, on purpose: OAuth-shaped `error`/`error_description` bodies (OAuth provider, MCP, CIMD, device authorization's token endpoint); SSO's codes kept out by `sso/src/error-codes.test.ts`. Still without a code: errors that give a message alone (one-tap's "invalid id token", Have I Been Pwned's 500s, SIWE's "Invalid SIWE signature" and two others, JWT and open-api 404s). Two codes written inline stay as they are: two-factor's `FAILED_TO_CREATE_SESSION` (its lowercase message differs from the core code of the same name, which the packs already translate) and the bare `UNAUTHORIZED` of two-factor and the waitlist, which is the core's own code: the session, update-user and as-user routes write it inline too, so it belongs in `BASE_ERROR_CODES` and a translation, not in a plugin's codes.
- **Left in English on purpose:** the OAuth error responses of the OAuth provider (`error`, `error_description`). Client software reads them, and RFC 6749 keeps `error_description` to ASCII. Also: `UNKNOWN_ERROR` is one message for two plugins (captcha says "Something went wrong", passkey "Unknown error"), because a dictionary is keyed by code.
- **SSO errors: translatable where a person reads them (finished in `1.8.0-rc.11`; the rest stay English on purpose, see the end of this entry).** As first found, the packs held the seven codes `SAML_ERROR_CODES` declares. The package raises errors at about 120 places: 10 use a declared code, 45 write one of 33 codes inline (`SSO_PROVIDER_CHANGED`, `SAML_AUDIENCE_MISMATCH`, …), and the rest give a message alone. Translating them means declaring those codes first. Most reach the browser as a redirect with `error=<code>`, where the application words the message, so the JSON ones (registering and verifying a provider, `/sign-in/sso`) are where it would show. Partly closed 2026-11-29: the nine codes answered as JSON when a provider is registered or changed and a domain is verified are declared (`SSO_ERROR_CODES`) and in the packs, 307 messages a language now. The places that raise them are as upstream wrote them; `sso/src/error-codes.test.ts` reads the source and fails on a code that is neither declared nor on its list of the 23 kept out (a rejected SAML response, a failed user resolution, a set-up the plugin cannot run on). Finished for what an application's own client is answered, in `1.8.0-rc.11`: 37 places that gave a message alone (registering, changing, reading and deleting a provider, starting a sign-in) carry a code beside the same message and status. The eleven a person using the application reads are declared and in the packs, with the three a callback sends on as `error=<code>` (`MISSING_USER_INFO`, `SSO_PROFILE_MAPPING_FAILED`, `SSO_USER_RESOLUTION_FAILED`), which the application's page looks up itself; 321 messages a language. Left in English on purpose, each listed in the test with its reason: the 19 codes that name an option or a field of the request, which the developer reads; the codes of a rejected SAML response, which answer the identity provider's own request or arrive as `error=invalid_saml_response` with the code only logged; the ones that name a set-up the plugin cannot run on. Fifteen errors still have no code, all where the identity provider is answered (the metadata it fetches, the response it posts, a callback's own navigation); the test counts them a file, so a new one elsewhere fails it.

### Not exercised

- Claude.ai itself and a transaction pooler. (Google and Apple with real credentials on a phone and simulator: tested by the owner, 2026-12-15.)

## Cross-app access (ID-JAG, 2026-12-08)

A design for every limit below and for the device-bound session limits, with costs, decisions and a build order: `DBSC-IDJAG-DESIGN.md` (2026-12-16). One correction from it: the issuing side ignores a DPoP header on the token exchange instead of refusing it (the draft allows that); the sentence below that says such requests are refused holds for the accepting side.

`oauthTokenExchange({ idJag })` and `oauthIdentityAssertionGrant()` follow draft-ietf-oauth-identity-assertion-authz-grant-06. Left out, and refused rather than ignored where a request or grant carries them:

- Subject tokens other than this server's own ID tokens: refresh tokens and SAML assertions (`urn:ietf:params:oauth:token-type:refresh_token`, `saml2`). A client whose ID token has expired signs the user in again. Since 2026-12-16, refresh tokens are accepted when `idJag.subjectTokenTypes` includes `"refresh_token"` (off by default; refresh-grant checks, DPoP proof for bound tokens, no rotation, reuse revokes the grant); `allowIssuance` gets `subject`, and `idToken` became optional (owner chose this over a separate callback). SAML assertions stay refused.
- An ID token of a client with pairwise subjects: its `sub` cannot be traced back to the user. Supporting it needs a lookup from pairwise subject to user, or the session (`sid`) the token names. Since 2026-12-16, one that names its session (`sid`, sent to clients with logout or end session) is traced through the session, whose user must yield the same pairwise `sub`; without `sid` it is still refused, and the client can exchange a refresh token instead.
- The ID-JAG's `sub` was always the user's ID, where the draft wants the subject the IdP would give the target authorization server as a relying party (§5.2). Since 2026-12-23 an audience's `relyingPartyClientId` gives it; without the option `sub` stays the user's ID.
- Sender-constrained ID-JAGs (`cnf`, the `jwt-dpop` grant, §9.11), `authorization_details`, `act` and `actor_token`: neither side issues them, and the accepting side refuses an ID-JAG that carries them. Without `cnf`, the accepting side requires client authentication.
- `sub_id` and `aud_sub` are not used to find the user, and no user is created for an unknown subject (just-in-time provisioning).
- `id_jag_signing_alg_values_supported` is not published: it must list RS256, which the JWT plugin signs with only when configured. Since 2026-12-16 it is published as `["RS256"]` when ID-JAGs are signed with RS256 and left out otherwise; an `idJag.signingAlgorithm` the JWT plugin does not provision logs a start-up warning (not a refusal: a key created with `createJwk()` would work).

## Audit log and the wider account events (2026-12-21)

`auditLog()` stores account events as plain rows: one insert per event after the change commits, per-reader visibility, retention by whole days. Left out or limited:

- Tamper evidence. A hash chain with `verify`, signed removal records and an optional keyed mode was built and taken out before release: under 100 to 300 concurrent sign-ins on Postgres it lost rows (read-last-then-insert), a backdated `occurredAt` let the app's own prune erase keyed rows, and a rotated secret stopped verification at the first row. The work is on the local branch `feat/audit-log-chain`. A new design has to allocate places without a read-then-insert, take the time from what was hashed, and survive rotation, before any code.
- ~~Derived events fall back to a plain `user.updated` without `fields` in four cases.~~ Closed on `feat/hooks-written-data`: `update.after` is told what was written (`{ data, where }`), and the catalogue derives every event from it, with no pairing state.
- ~~Inside a transaction, another plugin's after hook that throws skips the audit rows of later writes.~~ Closed on `feat/hooks-written-data`: database after hooks can opt into `independentAfter`, and both plugins do.
- Derived events say what a write set, not what it changed: `user.banned` repeats on a re-ban, and `user.unbanned` follows a write of `banned: false` to a user whose ban had run out. ~~`user.email_verified` repeated at every `overrideUserInfo` sign-in, and an admin unban of a user who was not banned sent `user.unbanned`.~~ Both writes now happen only when the value changes.
- Membership events come from endpoint after hooks, which still run one after another: another plugin's endpoint after hook that throws before them, or answers with an `APIError`, stops them.
- On SQL Server the payload is stored in `varchar`, so text outside the column's code page may not survive. Under investigation for every string column, not only this table.
- Reads filter on `userId` or `organizationId` and sort on `orderKey` with single-column indexes; the plugin schema has no composite index. `pruneAuditLog` is one `DELETE`.
- Phone-number updates clear the number on other claimants with a direct `updateMany`; those changes are not reported.
- ~~The Greek and Polish account-events pages lag the English one.~~ Brought in line on `feat/hooks-written-data`. The audit-log page has no Greek or Polish version yet.

## Agent directory (`directory/`, 2026-12-22)

A Worker and web front end that list services implementing the Agent Auth Protocol, verified from each origin's own `/.well-known/agent-configuration`. Deployed at `directory.entroauth.com` on 2026-12-22 (D1 `entro-auth-directory`, an exclusion route for the host on the zone, the cron and both rate limiters). Seen after the deploy: the wildcard route does not capture the host, the other hosts of the zone answer as before, `/_headers` is answered by the page fallback, the security headers are on the pages, an origin without a document is refused with its 404, and a host of the directory's own zone is refused. Still open:

- The zone sends no `Strict-Transport-Security` header. Turning it on is a setting of the whole zone, so it is the owner's decision.
- No listing exists yet, so FTS5 on D1 with real rows, CPU per check, fetching a hosted-service tenant on the same zone, and a 409 from another proxied provider are unverified in production. The first real listing settles them.

- Done (`@entro-auth/agent`): the SDK asks for the exact host (`www.` included), uses a listing only as a pointer to the origin's own document (refusing a non-verified listing or a different issuer), never resolves a URL by name, and selects by name only when exactly one stored provider has it.
- Done: `agentConfigurationHandler(auth)` from `@entro-auth/agent-auth` serves the document at the well-known path (with `listInDirectory: false` as the opt-out), and `entro-auth-agent directory check <origin> [--submit]` checks and submits an origin.
- Across midnight UTC one address can make twice its daily number of new listings (fixed windows); the 500-a-day total is a rolling 24 hours.
- On a shared parent domain that is not in the Public Suffix List, five tenants fill the domain's allowance.
- Names are self-declared. A name ending in a common suffix word is refused, but "stripe io" is accepted; the host is shown beside every name.
- A host that changes issuer is unlisted for about 97 days (7 days stale, then 90 days before a new issuer is accepted).
