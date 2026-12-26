<!-- cspell:words parecki WICG -->

# Device bound sessions and cross-app access: protocol design for the known limits

**Built 2026-12-26:** the rest of J5. Certificates (`x5t#S256`): the accepting side takes the one a `clientAuthentication` strategy proved or `getClientCertificateThumbprint` finds, on `jwt-bearer`; the issuing side binds to it only for an audience with `bindClientCertificate`, because a target without support must refuse it and a client cannot ask for an unbound ID-JAG on a connection that has its certificate. Where mutual TLS is optional, a client can still connect without one; `allowIssuance` can require a binding through `request.confirmation`. Client authentication: `publicClients: "dpop-bound"` on a trusted issuer lets a public client redeem a DPoP-bound ID-JAG on `jwt-dpop`, off by default. J6 (`authorization_details`), with the owner's change to how locations are matched.

**Built 2026-12-25:** J5a and J5b for a DPoP key, together: `cnf.jkt` at issuance, `allowIssuance` gets it as `confirmation`, and the `jwt-dpop` grant on the accepting side, client authentication still required. Unlike the proposal below, `jwt-bearer` takes a bound ID-JAG too when the request proves its key: the owner chose this over the draft's MUST, for clients of other implementations. A `cnf` with `x5t#S256` stays refused. Binding at issuance is a breaking change: `createDpopFetch` sends a proof on every request, and a DPoP-bound refresh token requires one, so clients that never asked for a bound ID-JAG get one.

**Built 2026-12-23:** J4 (`relyingPartyClientId` on an audience). `allowIssuance` gets the value as `sub`, because `subject` is the subject token there.

**Built 2026-12-16:** J10 (metadata, with a start-up warning instead of the refusal proposed below, because a key created with `createJwk()` is valid), D2 (fresh offer at renewal), J1 with J3(b) (refresh-token subjects, opt-in; pairwise ID tokens through `sid`). `allowIssuance` gets `subject`, and `idToken` is optional and deprecated.

Status: design proposal, no code changed. Written 2026-12-16 against `main` at `b0a7f25fe`.

Scope: the "Left:" list under "Device bound sessions (ported 2026-12-08)" and the list under "Cross-app access (ID-JAG, 2026-12-08)" in `BACKLOG.md`. Paths below are relative to the repository root. Line numbers are from this commit.

## Sources read

| Source | Revision read | Notes |
|---|---|---|
| draft-ietf-oauth-identity-assertion-authz-grant | **-06**, dated 31 October 2026 | The latest as of 2026-12-16. Datatracker lists -06 as the current revision, and `https://www.ietf.org/archive/id/draft-ietf-oauth-identity-assertion-authz-grant-07.txt` returns 404. The only -06 changes (Appendix "Document History") are that a failed subject token is now `invalid_request` instead of `invalid_grant`, and an explanation of `access_denied` versus `invalid_target`. The code already answers `invalid_request` (`deny()` in `packages/oauth-provider/src/id-jag.ts:171-173`). |
| draft-parecki-oauth-jwt-dpop-grant | -02, 2026-10-30 (datatracker API) | An individual submission: datatracker lists its group as "Individual Submissions", with no stream and no replacing draft. It defines the `urn:ietf:params:oauth:grant-type:jwt-dpop` grant type that ID-JAG -06 §4.4 refers to. |
| W3C Device Bound Session Credentials | Editor's Draft of 14 December 2026 (`https://w3c.github.io/webappsec-dbsc/`) | An early draft "provided for discussion only". The section numbers below are from this ED and may move. |
| Chrome developer guide | `https://developer.chrome.com/docs/web-platform/device-bound-session-credentials` (no date on the page) | Says "It does not support Partitioned cookies." Names no versions. |
| Google security blog | "Protecting cookies with Device Bound Session Credentials", 9 April 2026 | "entering public availability for Windows users on Chrome 146". macOS was announced for "an upcoming release". |
| RFC 9449 (DPoP) | RFC text | §4.3 checking proofs, §5 token request, §6.1 `cnf.jkt`, §8 server nonce. |
| RFC 8693 (Token Exchange) | RFC text | §2.1 request (`actor_token`), §2.2.1 `N_A`, §3 token type identifiers (`refresh_token`, `id_token`, `saml2`), §4.1 `act`. |
| OpenID Connect Core 1.0, incorporating errata set 2 | §8 Subject Identifier Types, §8.1 Pairwise Identifier Algorithm | §8.1: the pairwise value "MUST NOT be reversible by any party other than the OpenID Provider". |
| mozilla/standards-positions #912, WebKit/standards-positions #281 | Read through the GitHub API on 2026-12-16 | Used for the browser-support status. |

---

# Part 1: Device Bound Session Credentials (`packages/dbsc`)

## How binding works today

- At sign-in, the plugin's after-hook (`packages/dbsc/src/index.ts:550-606`) stores a single-use registration challenge whose value is the **session token** (`issueChallenge(..., newSession.token, ...)`, `index.ts:575-580`). It sends the challenge in `Secure-Session-Registration`, or holds it in a `dbsc_registration` cookie for the next same-site request.
- `/dbsc/register` (`index.ts:430-485`) consumes the challenge and finds the session by that token (`index.ts:444-455`). It refuses a session older than five minutes (`createdAt` check, `index.ts:450-452`), stores the public key in `session.dbscPublicKey`, and answers with session instructions. Those instructions carry `session_identifier`, which is `symmetricEncrypt({ token, userId, sessionId })` (`index.ts:137-150`).
- `/dbsc/refresh` (`index.ts:494-548`) decrypts the identifier and finds the session by token. When the token is gone it lists the user's sessions and picks the one with that id (`findIdentifiedSession`, `index.ts:181-194`). It verifies the proof against the stored key and sets a fresh signed bound cookie `dbsc_<sessionId>`.
- `validateSession` (`index.ts:389-420`) accepts a bound session only together with a valid bound cookie.
- `internalAdapter.renewSession` (`packages/entro-auth/src/db/internal-adapter.ts:1077-1180`) gives a session a new token and also **resets `createdAt` and `updatedAt` to now** (`internal-adapter.ts:1079-1083`). The id, expiry and other fields stay. Renewals happen after a two-factor change (`plugins/two-factor/utils.ts:31-46`), on a code check while signed in (`plugins/two-factor/verify-two-factor.ts:248`), on `/renew-session` (`api/routes/session.ts:864-881`), and in email OTP renewal. Each of these then calls `setSessionCookie`, which sets `ctx.context.newSession` (`cookies/index.ts:573`).

Spec constraint used throughout: the DBSC ED §9.6 says that during refresh `session_identifier` "MUST be the identifier for the current session". §8.9 "Create session" terminates the session if a refresh answer names another identifier. **The server cannot hand Chrome a new identifier after a renewal.** Whatever the identifier names at registration must keep resolving for the life of the bound session.

---

## D1. A refresh after a renewal lists the user's sessions

**Limit.** After a renewal, the token inside the identifier is dead. Each refresh then pays `findSession(oldToken)` (a miss) plus `listSessions(userId, { onlyActiveSessions: true })` and a scan by id (`packages/dbsc/src/index.ts:185-193`). Secondary storage has no lookup of a session by id.

**What it actually costs.** Per refresh of a renewed session, for each storage mode, as `internal-adapter.ts` implements them:

| Mode | Today | Note |
|---|---|---|
| Database only | 1 miss by token + 1 `findMany` by `userId` | 2 indexed queries, the same order as a lookup by id. |
| Secondary storage + `storeSessionInDatabase` (no `preserveSessionInDatabase`) | 1 KV miss + 1 DB miss + 1 DB `findMany` (`listSessions` reads the DB in this mode, `internal-adapter.ts:499-515`) | Small. |
| Secondary storage only, or with `preserveSessionInDatabase` | 1 KV miss + 1 KV get of `active-sessions-<userId>` + N KV gets, one per active session (`internal-adapter.ts:516-560`) | The only mode where cost grows with the user's session count. |

Chrome refreshes about once per `boundCookieMaxAge` (600 s by default) while the browser is active, so this is at most a few reads per browser per ten minutes, and only for renewed sessions. Core already resolves a session by id the same way: `tokenOfOwnSession` (`packages/entro-auth/src/api/routes/session.ts:760-772`) lists and scans for `/revoke-session` by id.

**Mechanisms considered.**

1. **Leave as is.** The cost is bounded, and the pattern matches core's own.
2. **A pointer inside the plugin.** When a bound session is renewed, store `dbsc-session:<sessionId>` → new token as a verification value. Use `createVerificationValue` with `expiresAt` set to the session's `expiresAt`, after `deleteVerificationByIdentifier` removes the previous pointer.
   - Detecting the renewal: use the same hooks D2 adds (`session.update.before` flags a renewal, `session.update.after` sees the full session). The after hook writes the pointer when the updated session has `dbscPublicKey`.
   - Refresh flow: by token → on a miss, `findVerificationValue("dbsc-session:<id>")` → `findSession(pointer)` → require the same `id` and `userId`. If that fails, fall back to the list read, for renewals made outside a request, where request state does not exist.
   - Cost: no schema change, plugin only. It adds one write per renewal of a bound session. A refresh after a renewal then costs 3 reads in every mode. That is cheaper only in the secondary-storage-only mode with many sessions per user, and **more expensive** than today in database modes.
3. **`internalAdapter.findSessionById` in core.** Database modes: `findOne({ model: "session", where: [{ field: "id" }] })`, then `findSession(row.token)`, so the revocation rules stay in one place. Secondary-storage-only mode: core keeps a `session-id-<id>` → token key on create, renew and delete. That costs every application one more KV write per sign-in and one more delete per sign-out, whether it uses DBSC or not. `tokenOfOwnSession` and the DBSC refresh would both use it. It adds to the `InternalAdapter` contract in `packages/core/src/types/context.ts`, which is not a breaking change, but it is core work.

**Security.** None of the options changes what a refresh accepts. The key proof against `dbscPublicKey` is the authority, and the session must be live and match the identifier's `userId` and `sessionId`. The pointer in option 2 holds a session token, the same class of secret that the session table and KV already hold in plain text. A pointer left after sign-out names a deleted token and resolves to nothing.

**Decision.** None needed now. **Recommendation: leave it (never, unless measured).** If secondary-storage-only deployments with many sessions per user show refresh latency, prefer option 3, because core's revoke-by-id has the same cost. Option 2 is plugin-only, but it is slower in database modes and adds a second lookup path.

---

## D2. A registration offer made before a renewal names the old token

**Limit.** The offer stores the session token (`index.ts:575-580`). Registration looks the session up by that token only (`index.ts:444-455`). If the session is renewed between sign-in and registration, the lookup misses and registration fails with `INVALID_REGISTRATION`. Offers are made only at sign-in: `isSignIn` requires the token to be in `createdSessionTokens` (`index.ts:568-573`), and a renewal is not a creation. So the session stays unbound until it ends. Typical trigger: sign in, then turn on two-factor or step up within five minutes, while the offer is still waiting in the `dbsc_registration` cookie (redirect sign-ins) or Chrome has not yet registered.

**A constraint that rules out the obvious fix.** The obvious fix is to make the old offer follow the session: store `{ token, userId, sessionId }` in the offer and resolve it by id at registration, as a refresh does. That is unsafe.

- `/dbsc/register` reads no session cookie. Anyone holding the challenge can register (`index.ts:433-446`).
- The response carries a fresh cookie-cache copy of the session (`setCookieCache`, `index.ts:469-478`). That copy includes the session's token (`cookies/index.ts:292-345`), readable unless the cache is encrypted.
- The challenge can sit in the copyable `dbsc_registration` cookie for five minutes. It is handed to any later same-site request (`index.ts:585-603`).

Today a renewal makes an outstanding offer useless. A thief who copied the browser's cookies before the user stepped up holds a dead token and a dead offer. If the offer followed the session, that thief could register their own key to the *renewed* session and receive its new token in the cookie cache. The renewal is meant to cut off exactly that thief.

**Mechanism: issue a fresh offer at renewal.** Leave the old offer to die, as now.

- Detect renewals in the plugin, the same way it detects sign-ins. A `session.update.before` hook sees `data.token` only on a renewal: `renewSession` is the only update that sets `token`. It sets a request-state flag. A `session.update.after` hook then adds the updated session's token to a `renewedSessionTokens` request-state set, mirroring `createdSessionTokens` (`index.ts:115`, `374-383`). The after hooks get the full session in every storage mode (`db/with-hooks.ts:146-196`, `internal-adapter.ts:1127-1129`).
- In the after-hook (`index.ts:568-594`), treat `newSession` as offerable when its token is in `createdSessionTokens` **or** in `renewedSessionTokens`, provided `dbscPublicKey` is still null and the session is not impersonated. The renewal endpoints all call `setSessionCookie`, which sets `ctx.context.newSession` (`cookies/index.ts:573`). The offer names the new token and goes out as a header, or as a replacement `dbsc_registration` cookie, the same way as at sign-in.
- Registration is unchanged. The registration window check (`index.ts:450-452`) passes because `renewSession` reset `createdAt` (`internal-adapter.ts:1079-1083`). The cookie-cache guard in `validateSession` (`index.ts:393-412`) is keyed on the same `createdAt`, so it covers copies made between the renewal and registration.
- Renewals made outside a request (server code calling `internalAdapter.renewSession`) have no request state, so they get no offer, as today.

**What this changes beyond D2.** `createdAt` is reset on every renewal, so this offers registration to **any** unbound session at step-up, not only to sessions renewed within five minutes of sign-in. That includes sessions created before the plugin was installed, and sessions whose browser did not register at sign-in. Any extra rule to limit it would need the original sign-in time, which renewal overwrites, so it would need new state.

**Cost.** Plugin only: two database hooks, one request-state set, and one changed condition. No schema change. Each renewal of an unbound session gets one verification write, as a sign-in does. Not breaking.

**Security.**

- The new challenge goes only to the response that answered the renewal, which is the browser that just proved it is the user (password or code).
- A thief with a pre-renewal copy holds a dead token and a dead challenge, as today.
- Binding at step-up rests on the same kind of proof as binding at sign-in.
- The window during which a copied challenge works is five minutes after the renewal, the same exposure as after a sign-in.

**Decision (owner).** Offer registration on every renewal of an unbound session, which also binds older sessions at step-up, or keep today's behavior. **Recommendation: build it.** It is small, inside the plugin, and binding at step-up is at least as trustworthy as binding at sign-in. Do **not** build the "offer follows the session" variant.

---

## D3. `crossSubDomainCookies` is refused at start-up

**Limit.** `init` throws when `advanced.crossSubDomainCookies.enabled` is set (`index.ts:361-365`). Today the session instructions are origin-scoped (`scope: { include_site: false }`, `index.ts:303`). With cross-subdomain cookies the session cookie also goes to sibling hosts, which an origin-scoped DBSC session does not cover, so requests there would carry no fresh bound cookie.

**Spec rules (ED §8.9 "Create session", §9.6, §9.7, §11.6).**

- `include_site: true` makes the session site-scoped. The scope `origin`'s host must equal the registrable domain of the registration URL, and §9.6 says it "can only be true if the origin's host is the root eTLD+1".
- If the registering host is not the registrable domain itself, the browser fetches `https://<site>/.well-known/device-bound-sessions` with credentials omitted. It requires a 200 response and a JSON body whose `registering_origins` includes the registering origin. Otherwise the session is not created. Refreshes skip this check.
- `refresh_url` must be HTTPS (or localhost) and same-site with the registration URL.
- §8.6: a credential whose cookie would not be attached to a request is skipped. A bound cookie whose `Domain` is narrower than the site therefore does not hold up requests to hosts outside that `Domain`.

**Mechanism.**

- Start-up: drop the refusal. Compute `site` from the base URL's host with `tldts` `getDomain` (already used in `packages/dbsc/src/protocol.ts:135-140`). Require the cookie domain (`crossSubDomainCookies.domain`, or by default the base URL's hostname, `packages/entro-auth/src/cookies/index.ts:211-214`) to equal or end with `.<site>`, and require HTTPS outside localhost. Otherwise refuse with a message naming the rule.
- Instructions (`sessionInstructions`, `index.ts:277-316`): when cross-subdomain cookies are on, send `scope: { origin: "https://<site>", include_site: true }`. The bound cookie from `createAuthCookie` already carries the `Domain` attribute when cross-subdomain cookies are on, and `serializeCookieAttributes` passes `domain` through (`protocol.ts:108-130`), so the credential's attributes match. `refresh_url` stays relative to the auth origin. `allowed_refresh_initiators` is not needed for same-site hosts, which are in scope.
- With a dynamic base URL, compute `site` per request.
- When the auth host is not the apex, the apex must serve `/.well-known/device-bound-sessions` with `{ "registering_origins": ["https://auth.example.com"] }`. The plugin cannot serve it, because it sits on another host outside the auth base path. The docs give the JSON. If the file is missing, Chrome does not create the session and the user keeps an ordinary, unbound session. Sign-in does not fail.

**Cost.** Plugin only. No schema change, no extra queries. Not breaking: it removes a start-up error. Docs need the well-known file and the domain rule. The repository has no e2e workspace (see "Out of scope"), so Chrome's site-scoped behavior could only be checked by hand.

**Security.**

- The bound cookie goes to every host the session cookie goes to. A compromised sibling host can replay it for at most `boundCookieMaxAge`, just as it can use the session cookie today. DBSC protects against copying off the device, not against a sibling server.
- `registering_origins` grants site-wide registration and should list only the auth origin.
- A sibling host can toss a cookie with the bound cookie's name. It cannot forge one, because the value is signed with the secret (`index.ts:223-259`), but it can make the server reject requests until the next refresh. That is a denial of service available only to a host that can already toss the session cookie.

**Decision (owner).** Support site-scoped sessions now, or wait for a user who needs them? **Recommendation: later, on request.** It is moderate work and cannot be tested in Chrome here.

---

## D4. Partitioned cookies are refused at start-up

**Limit.** `init` throws when `advanced.defaultCookieAttributes.partitioned` is set (`index.ts:366-370`).

**Why it stays.** ED §8.9 "Create session" requires that none of the session's credentials have the `Partitioned` attribute, and otherwise terminates the session. Chrome's developer guide says "It does not support Partitioned cookies." No server-side mechanism can change this.

**Decision.** None. **Recommendation: never.** Keep the start-up refusal. It turns a silent no-op into a clear error.

---

## D5. Lookups left without the check

**Limit.** These session lookups do not run `validateSession` (`isSessionAccepted`, `packages/entro-auth/src/api/routes/session.ts:35-50`):

| Lookup | Where | Why the check is not needed |
|---|---|---|
| `revokeSession` | `api/routes/session.ts:1019-1048` (`findSession` at 1031) | Runs behind `sensitiveSessionMiddleware`, which already accepted the caller's session. The looked-up session is only deleted, never used. |
| Admin revoke | `plugins/admin/routes.ts:1539-1595` (`findSession` at 1589) | Reads after the delete, only to report `success`. The admin's own session was accepted by the middleware. |
| Two-factor before-hook | `plugins/two-factor/index.ts:860-875` (`findSession` at 867) | Can only refuse (`SECOND_FACTOR_REQUIRED`). The endpoint behind it runs the session middleware, which checks. |
| `renewSessionAfterChange` fallback | `plugins/two-factor/utils.ts:42-43` | Runs inside a request whose session was accepted. Re-sets the cookie for that same session. |
| `isLinkSessionLive` | `oauth2/link-account.ts:80-100` | Only checks that the session that started the link (through the checked session middleware) still exists and belongs to the user. |
| OAuth provider post-login | `packages/oauth-provider/src/oauth.ts:940-981` (`findSession` at 979-980) | Fires when a response sets the session cookie. For a sign-in, the session was just created and cannot be bound yet. For a refresh or renewal, the endpoint that set the cookie had already accepted the session. |

The invariant these rely on: **every path that sets the session cookie for an existing session checks it first.** That holds for `getSession` (`session.ts:224`, `355`), multi-session switching (`plugins/multi-session/index.ts:230`, `310`), one-time tokens (`plugins/one-time-token/index.ts:207`), stopping impersonation (`plugins/admin/routes.ts:1506`), and `$asUser` (`api/as-user.ts:69`).

**Mechanism.** None.

**Decision.** None. **Recommendation: never add checks to these.** Keep the table in the backlog. Review it whenever a new path calls `setSessionCookie` for a session it did not resolve through `getSession`.

---

## D6. Browser support (status only)

- **Chrome on Windows:** the Google security blog of 9 April 2026 says "entering public availability for Windows users on Chrome 146". Secondary sources describe a gradual rollout on Windows that began in Chrome 145. The backlog's "145+" and Google's "146" may be rollout start versus public availability. Record both versions with their sources.
- **Chrome on macOS:** the Google post only promised "an upcoming release". Secondary sources disagree: Scott Helme's blog says 147 with a gradual rollout, and TechRepublic says 148. Secondary reports also describe the macOS rollout as gated by Chrome's field-trial configuration (Finch). This was not checked against a primary source.
- **Firefox:** mozilla/standards-positions #912 is closed with the label `position: negative`.
- **Safari:** WebKit/standards-positions #281 is open, labeled `concerns: usability`, `venue: WICG` and `from: Google`, with no position label.
- **Spec:** a W3C Editor's Draft (14 December 2026) marked "for discussion only".

Browsers without DBSC keep ordinary sessions. The plugin offers registration in a header that other browsers ignore, so nothing needs to change.

## Out of scope

- The original Playwright spec (`e2e/integration/dbsc`) is not ported, because this repository has no `e2e/` workspace. It is a test-infrastructure item, not a protocol limit.

---

# Part 2: Cross-app access (ID-JAG)

Code: issuing side `packages/oauth-provider/src/id-jag.ts`, wired through `oauthTokenExchange({ idJag })` (`packages/oauth-provider/src/token-exchange.ts:597-634`). Accepting side: `oauthIdentityAssertionGrant()` in `packages/oauth-provider/src/id-jag-grant.ts`. Both shipped in `@entro-auth/oauth-provider` 1.8.0 (`packages/oauth-provider/CHANGELOG.md:116-128`), so changes to defaults or types are breaking.

Facts used below:

- The OAuth provider requires session rows in the database when secondary storage is used (`oauth.ts:726-729`). `findActiveSessionId` therefore always has a row to read (`utils/index.ts:266-276`).
- Pairwise subjects are `HMAC(sector + "." + userId)` (`utils/index.ts:930-954`). The provider API already exposes `resolveSubject({ userId, client })` (`types/index.ts:856`), `getClient`, and `verifyDpopProof({ required, expectedJkt })` (`types/index.ts:774-798`). These return `VerifiedDpopProof` with `jkt`, `packages/core/src/oauth2/dpop.ts:211-222`.

## J1. Subject tokens: refresh tokens

**Limit.** Only `subject_token_type=urn:ietf:params:oauth:token-type:id_token` is accepted (`id-jag.ts:252-254`). Draft -06 §4.3 says implementations "MAY additionally accept Refresh Tokens to allow the client to obtain a new ID-JAG without performing a new single sign-on round trip". Today a client whose ID token has expired must send the user through sign-in again. ID tokens last `idTokenExpiresIn`, 10 hours by default (`token.ts:434`).

**Mechanism.** Opt-in `idJag.subjectTokenTypes?: ("id_token" | "refresh_token")[]`, defaulting to `["id_token"]`. With `refresh_token`:

1. Authenticate the client as now (`id-jag.ts:267`). §4.3.3 requires client authentication.
2. `findRefreshToken(ctx, opts, subject_token)` (`token-lookup.ts:148`). Apply the refresh grant's checks (`token.ts:3046-3125`), each failure answering `invalid_request` (-06):
   - The token exists and its `clientId` is the authenticated client.
   - `expiresAt` is in the future.
   - The grant's session has not ended (`resolveRefreshTokenSession`, `utils/index.ts:309`).
   - A revoked token outside the reuse interval triggers the same reuse detection (`invalidateRefreshFamily(..., "reuse_detected")`) and is then refused. A rotated token presented anywhere is a theft signal.
3. Sender constraint: if the record's `confirmation` has `jkt`, call `provider.verifyDpopProof({ required: true, expectedJkt })`. If it has `x5t#S256`, it must equal `authenticateClient().confirmation`.
4. Do **not** apply the RFC 6749 §6 scope comparison. -06 §4.3.3 says it applies only when `audience` is the IdP itself. Do not rotate or consume the refresh token, and issue no new one.
5. Assemble claims from current data, as -06 §4.3.3 asks: `user = findUserById(record.userId)`, and `auth_time`, `acr` and `amr` from the refresh token record (those columns exist on `oauthRefreshToken`, `schema.ts:336+`). `exp = min(iat + expiresIn, record.expiresAt)`.
6. `allowIssuance` receives the subject as a discriminated union: `subject: { type: "id_token", claims } | { type: "refresh_token", grantId, scopes, sessionId }`.

**Cost.** Inside `oauth-provider` only (`id-jag.ts`, importing the package's own `findRefreshToken` and `resolveRefreshTokenSession`). No schema change. Queries per issuance: one refresh token lookup, one session lookup for session-bound grants, one user lookup. That is the same order as the ID token path. Runtime is not breaking (opt-in). **Type-level breaking:** `OAuthIdJagIssuanceRequest.idToken` (`id-jag.ts:83-101`) can no longer be required.

**Security.**

- An `offline_access` refresh token outlives the session. With this on, a client can mint ID-JAGs while the user is away, for as long as the grant lives. That is the purpose of this feature, but it should be opt-in.
- `auth_time` stays the original sign-in, so the target can apply its own step-up rule (-06 §9.3).
- Refresh tokens travel more often (-06 §9.2), so DPoP-bound refresh tokens must prove their key here as on refresh.
- Without the reuse-detection parity, an attacker could use a stolen, already-rotated token here without tripping the family revocation.

**Decision (owner).** (a) Opt-in or on by default when `idJag` is set. (b) Accept the type change in a minor release, or hold it for the next major. 2.0.0 is released (tag `v2.0.0`) and `.changeset/pre` is empty, so the next major would be 3.0.0. **Recommendation:** opt-in, and ship the type change in a minor with a changeset that calls it out. Build it **now**, after the smaller items below. It also gives pairwise clients a way in (J3).

## J2. Subject tokens: SAML assertions

**Limit.** `urn:ietf:params:oauth:token-type:saml2` is refused (`id-jag.ts:252-254`).

**Why it stays.** -06 §4.3.3 requires the IdP to confirm "that the assertion is one it issued as an authentication assertion for the subject". This server issues no SAML assertions. `packages/sso` is a SAML service provider only, and the SAML bearer grant is not implemented (`types/oauth.ts:17` comment). -06 §4.5 routes SAML through a refresh token obtained for the SAML assertion, which needs the same missing SAML IdP side.

**Decision.** None. **Recommendation: never**, unless the project adds a SAML IdP. Then do §4.5 through J1.

## J3. ID tokens of pairwise-subject clients

**Limit.** An ID token of a client with `subject_type: "pairwise"` is refused (`id-jag.ts:297-301`). Its `sub` is an HMAC that the code cannot map back to a user. OIDC Core §8.1 allows only the OP to reverse it.

**Mechanisms.**

- **(a) Refresh tokens (J1).** The record holds `userId`. This needs no change to ID tokens, but it covers only clients that have `offline_access`, because refresh tokens are minted only with that scope (`token.ts:2078-2085`).
- **(b) The `sid` the ID token already carries.** The ID token has `sid` when the client has end-session or logout configured (`emitSid`, `token.ts:482-486`, `503`). The existing liveness check already reads the session row by that id (`id-jag.ts:304-310`). Read it once, take its `userId`, recompute `resolveSubject({ userId, client })` and require it to equal `idToken.sub`. Only then use that user. Without `sid`, keep refusing, with a message that says to use a refresh token or enable logout.
- **(c) An encrypted user id claim in pairwise ID tokens**, as `ENCRYPTED_SUBJECTS_CLAIM` does for JWT access tokens (`utils/index.ts:956-966`). This changes every pairwise client's ID token and adds a non-standard claim visible to the relying party.
- Rejected: emitting `sid` for every pairwise client. `sid` is the same for every relying party in one browser session, so two pairwise relying parties could link the user through it. That defeats pairwise subjects.

**Cost.** (b) is a change inside `id-jag.ts` with no extra query, because it reuses the existing `sid` read. No schema change, not breaking. (a) comes with J1.

**Security.** For (b), the ID token is this server's signed token, so `sid` and `sub` are both trustworthy. The HMAC comparison is defense in depth: it ties the session's user to this client's sector. Exchange stops at sign-out, as for public clients today.

**Decision.** None. **Recommendation:** build (b) together with J1. Never build (c) unless a pairwise client without `offline_access` and without logout needs it.

## J4. The ID-JAG's `sub` is always the user's ID

**Limit.** `sub: user.id` (`id-jag.ts:356`). -06 §5.2: "When the Resource Authorization Server uses OpenID Connect for SSO with the IdP Authorization Server, that value MUST be the sub the IdP Authorization Server would include in an ID Token issued to the Resource Authorization Server as a Relying Party." That requires knowing which relying-party registration corresponds to the target issuer. `OAuthIdJagAudience` (`id-jag.ts:59-80`) has no such link.

**Concrete failure.** A target that signs users in through this server with a pairwise registration stores the pairwise value as the account id. This library's own accepting side looks up `findAccountOwnerByKey({ providerId, accountId: sub })` (`id-jag-grant.ts:254-257`), so `user.id` matches nothing and the result is `access_denied`. With `trustEmail`, the user found by email already has an account at that `providerId`, so it is also refused (`id-jag-grant.ts:269-275`). It fails closed, but cross-app access does not work for pairwise relying parties. For a public-subject relying party, or a target that does not use this server for OIDC SSO, `user.id` is already correct.

**Mechanism.**

- Add `relyingPartyClientId?: string` to `OAuthIdJagAudience`: the client ID of the target's relying-party registration on this server.
- At issuance: `provider.getClient(relyingPartyClientId)`. If it is missing or disabled, answer `server_error` and log that the configuration names an unknown client. Then `sub = await provider.resolveSubject({ userId: user.id, client })`.
- `allowIssuance` receives the resolved `subject`.
- Without the option, `sub` stays `user.id`. The docs say when to set it.

**Cost.** `oauth-provider` only. One client lookup per issuance, only when configured. No schema change. Additive, not breaking.

**Security.** -06 §9.9: the client sees the pairwise `sub` chosen for the target and can link it to its own. The draft accepts this, and the docs should say it. A wrong `relyingPartyClientId` produces a subject from another sector, which matches no account at the target. It fails closed.

**Decision.** None. **Recommendation: build now.** It is a MUST of §5.2 for pairwise relying parties and is small.

## J5. Sender-constrained ID-JAGs (`cnf`, `jwt-dpop`)

The two sides must ship together. If the issuing side binds ID-JAGs before the accepting side accepts `cnf`, this library refuses its own bound grants (`id-jag-grant.ts:122`).

### J5a. Issuing side: a DPoP proof is ignored today

**Finding** (from reading the code, not from a run). `issueIdJag` never verifies or binds a DPoP proof (`id-jag.ts:242-388`). Only the token endpoint's nonce challenge runs before dispatch (`token.ts:151-153`). A client that sends `DPoP` gets an unbound ID-JAG with no error. The backlog line "refused rather than ignored where a request or grant carries them" does not hold for this header.

How that stands against -06:

- Key binding is optional. §9.11 says an ID-JAG "may support key binding".
- For an IdP that does bind, §9.11.1.1 step 2 says: "If the DPoP proof is valid, the IdP MUST include a cnf claim".
- The draft expects some IdPs to ignore the proof. §9.11.1.1 tells the client to inspect the ID-JAG for `cnf`, "preventing the IdP from silently ignoring the DPoP proof".

So today's behavior is a gap, not a conformance break. It should still be documented.

**Mechanism (with J5b).**

- After `authenticateClient()`, call `const proof = await provider.verifyDpopProof()` (proof optional). It throws `invalid_dpop_proof` on a bad proof and records the `jti` for replay protection.
- If there is a proof, add `cnf: { jkt: proof.jkt }` to the payload (RFC 9449 §6.1) and pass the confirmation to `allowIssuance`.
- Do not bind to an mTLS certificate (`x5t#S256` from a client-auth strategy) by default. -06 §9.11.2 says the IdP "MAY bind" to a certificate.

**Interim options until J5b ships.**

- Keep ignoring the proof, which the draft anticipates, and fix the backlog and docs wording.
- Or refuse a request that carries `DPoP` with `invalid_request`. That would break clients that send DPoP on every token request and work today.

**Cost.** About ten lines in `id-jag.ts`. No schema change. Behavior change: a client that sends `DPoP` gets a bound grant, which targets without `cnf` support must reject (-06 §9.11).

**Recommendation:** keep ignoring the proof for now and correct the wording. Build binding together with J5b.

### J5b. Accepting side

**Limit.** An ID-JAG with `cnf` is refused (`UNSUPPORTED_CLAIMS`, `id-jag-grant.ts:122`, `380-385`). That is conformant: -06 §9.11 says a server that does not support the confirmation method "MUST reject the request with an invalid_grant error". Only `jwt-bearer` is served (`id-jag-grant.ts:545-548`), and client authentication is always required (`id-jag-grant.ts:409-411`).

**Mechanism.**

- Remove `cnf` from the unsupported list. Accept `cnf` with exactly one member.
- `jkt`: `verifyDpopProof({ required, expectedJkt })` reports a missing or mismatched proof as `invalid_dpop_proof` (`types/index.ts:774-798`). -06 wants `invalid_grant` for both, so the handler checks those two cases itself:
  - No `DPoP` header (`getDpopProofJwt(ctx)` from `packages/oauth-provider/src/dpop.ts` is empty) → `invalid_grant` (-06 §9.11.1.2.2).
  - Otherwise call `provider.verifyDpopProof()` without `expectedJkt`. A malformed, stale or replayed proof throws `invalid_dpop_proof` (RFC 9449 §5), which is correct there.
  - Compare `proof.jkt` with `cnf.jkt` in the handler → `invalid_grant` on a mismatch (-06 §9.11.1.2.1 step 4).
  - Bind the issued access token to the same key: pass `confirmation: { jkt }` to `resolveConfirmation` and `issueTokens`, which skip re-verification when a confirmation is given (`types/index.ts:341-348`). -06 §9.11.1.2.1 step 5 says it "SHOULD be bound to the same key".
- `x5t#S256`: must equal `authenticateClient().confirmation["x5t#S256"]`, otherwise `invalid_grant` (-06 §9.11.2.2).
- Any other member → `invalid_grant`.
- Grant type: register `urn:ietf:params:oauth:grant-type:jwt-dpop` on the same handler, requiring `cnf.jkt` under it. A `jkt`-bound ID-JAG under `jwt-bearer` is refused with `invalid_grant`, because -06 §4.4 names `jwt-dpop` for DPoP-bound grants. Advertise `jwt-dpop` in `grant_types_supported`. Clients must register it in `grant_types`.
- Client authentication: -06 §4.4 and §9.1 allow a sender-constrained ID-JAG in place of client authentication. That would be `authenticateClient({ requireCredentials: false })` when the grant is `jwt-dpop` and the assertion has `cnf`, with the authenticated identity then resting on the IdP's `client_id` claim.

**Cost.** `id-jag-grant.ts` only. No schema change. One DPoP replay write per request (existing store). Additive.

**Security.**

- With client authentication still required, binding protects against a leaked ID-JAG (logs, caches) combined with leaked client credentials.
- Dropping client authentication moves trust to the IdP's client binding, and also lets public clients redeem.
- `dpop.nonce.required` applies through `verifyDpopProof`.

**Decision (owner).**

- (a) Build J5a and J5b now, or wait. `draft-parecki-oauth-jwt-dpop-grant` is -02, an individual submission: datatracker lists its group as "Individual Submissions", with no stream and no replacing draft (checked 2026-12-16). Its grant-type URN may still change.
- (b) Ever accept `jwt-dpop` without client authentication.

**Recommendation:** (a) later, both sides together, once the grant-type draft is adopted or stable. The current refusal on the accepting side is conformant. (b) No: keep requiring client authentication, which -06 §4.4 recommends ("SHOULD require client authentication").

## J6. `authorization_details`: built as proposed, with one change

**Status.** Proposed and built 2026-12-26. The owner approved the eight decisions and changed decision 6. The decisions below stand as proposed, with these points settled while building:

- **1 and 2.** `validate` returns the detail to grant, or nothing to refuse, where CIBA's returns a boolean. Only the returned value is signed and stored. It must keep the `type`, every field at every depth and every entry of a list (plain values in any order, objects at the same position), so a validator that strips an unknown field refuses the request instead of dropping a restriction unnoticed. Numbers JSON cannot carry exactly and fields named `__proto__`, `constructor` or `prototype` are refused before it runs. Since 2026-12-26 CIBA's `validate` does the same, through one shared function (`grantAuthorizationDetails`); one that still returns a boolean fails its requests with `server_error` and is logged.
- **5.** The parameter on the redemption request is refused only once the server declares types. Without them it is ignored, as before, so the change is additive. `/oauth2/authorize` already follows the same rule.
- **6, changed by the owner.** A location need not equal a resource identifier. It is accepted when it equals one or is a URL under one: the same scheme, host and port, and the identifier's path followed by the end or a `/`. The draft's own example is therefore accepted. An audience without `resources` accepts no locations.
- **6, nested resources.** A location belongs to the most specific of *all* registered resources (the audience's `resources` when issuing), and only then must that resource be enabled and among the claimed, linked and requested ones. Searching only the permitted resources would hand a location under a nested resource to its parent and skip the nested one's disabled flag, client link, scopes, DPoP requirement and lifetime. The accepting side therefore reads every registered resource when details name a location, after the seed of configured resources has completed.
- **6, canonical paths.** A location with a second possible reading is refused rather than normalized: anything outside printable ASCII, a user name, a fragment, a backslash, a host the URL parser changes beyond letter case and the default port, an empty, `.` or `..` segment, one that ends in a dot or a space or does so once look-alike characters are replaced, `;`, and an encoded unreserved character, delimiter (`#`, `/`, `;`, `?`, `\`), control character or second encoding. A registered identifier that itself has no such form, or that matches only by letter case, trailing slash or query, also counts: when it is at least as specific as the resource found, the location is refused. Two such identifiers are logged once as a warning: at start-up for an audience's `resources`, and when the resource table is read on the accepting side. The rule is in `resource-locations.ts`.
- **6 and `issueTokens`.** `issueTokens` leaves out a detail whose location does not equal a resource of the token. That stays so for CIBA: with `https://api.example/` and `https://api.example/payments` both registered, the wider rule would show a payment's details to a token for the first. The ID-JAG grant has already refused what does not match, and says so through an internal parameter.
- **7.** A location outside the audience's resources answers `invalid_authorization_details` when issuing, not `invalid_target`. Without declared types the parameter keeps answering `invalid_request`, so no error code changed.
- **8.** The helpers are in `packages/oauth-provider/src/authorization-details.ts`, exported from `/internal`. An extension lists its types in `authorizationDetailsTypes`, and the provider checks a client's registered types against all of them.
- **3, issuing.** A client's registered `authorization_details_types` limits it only at redemption. The registration lists types this server's own grants issue, and an audience's types are another server's.
- **9.** At most 64 details, beside the 4,096 encoded characters, on both sides. The issuing side also measures what `validate` returned, so it signs nothing this library's accepting side would refuse.

**Before.** A token exchange for an ID-JAG with `authorization_details` answers `invalid_request` (`issueIdJag`), and an ID-JAG with the claim answers `invalid_grant` (`UNSUPPORTED_CLAIMS` in `id-jag-grant.ts`). Both refusals have tests. An `authorization_details` parameter on the redemption request is ignored.

### What the specifications require

From -06 §4.3.3, §4.3.4 and §4.4.1:

- Each side MUST parse the value as a JSON array and process each object according to RFC 9396. Each side then applies its own policy and MAY modify, filter or omit objects.
- The issuer MUST put what it grants in the ID-JAG's `authorization_details` claim, and MUST return it in the response when it differs from the request.
- The accepting server MUST return what it grants in the token response.
- With `resource` or `scope` beside the details, both MUST be processed, and each side SHOULD keep them consistent. Resources an accepting server derives from details MUST be among those in the `resource` claim.

From RFC 9396:

- §5: a server MUST refuse an unknown type, and an object with unknown fields, fields of the wrong type, invalid values or missing required fields. The code is `invalid_authorization_details`, and §8 applies this to the token endpoint.
- §6: a request may ask for less than its grant allows. §6.1: "there is no standardized mechanism to compare two arbitrary authorization detail requests", and simple object comparison should not be relied on.
- §7: the token response MUST return the details assigned to the token. §9: the resource server MUST be able to read them, in the JWT or at introspection.
- §9.1: a JWT access token should carry only the details for its audience.

What neither defines, and an owner has to: which types an issuer accepts when the types belong to another server, how policy is expressed, and how details are compared.

### What exists

- `issueTokens({ authorizationDetails })` returns the details in the response, writes them into a JWT or stores them for introspection, protects them from claim hooks, and issues no refresh token with them. It leaves out a detail none of whose `locations` is a resource of the token, without an error.
- `ciba({ authorizationDetailsTypes })` declares types with a `validate` function, publishes them in `authorization_details_types_supported`, and limits a client to its registered `authorization_details_types`.

### Decisions

1. **Issuing side: the option.** `idJag.audiences[].authorizationDetailsTypes`, a record from type to `{ validate(detail, { client, user }, ctx) }`. Per audience, because a type means what the target defines and two targets can use one name differently. Without it, requests for that audience stay refused. *Alternative:* one list for all audiences, shorter but wrong as soon as two targets differ.

2. **Accepting side: the option.** `oauthIdentityAssertionGrant({ authorizationDetailsTypes })`, the same shape as in `ciba`, published in `authorization_details_types_supported`. Without it, an ID-JAG with the claim stays refused. *Alternative:* one registry on `oauthProvider()` for every grant. It is tidier, but a type an identity provider may grant is not always one a user should be asked to approve through CIBA.

3. **Which types an issuer accepts.** Only declared ones, each checked by `validate`, which must reject unknown fields. No pass-through of undeclared types: the issuer would sign a statement it never checked, and RFC 9396 §5 forbids it. A client's registered `authorization_details_types` limits it on the accepting side, as in CIBA.

4. **Policy.** `allowIssuance` receives the validated `authorizationDetails` and accepts or refuses the whole request, as it does for scopes. On the accepting side, `beforeTokenIssuance` keeps that role. Neither side filters or rewrites details in the first version. The draft allows both (MAY), and a caller that gets less than it asked for is easy to overlook. *Alternative:* let `allowIssuance` return the granted details. That changes its return type and can be added later without breaking anyone.

5. **Narrowing at redemption.** None in the first version. `authorization_details` on the redemption request is refused, not ignored as now, so a client never believes a token is narrower than it is. A client that needs less asks the identity provider for less. If a need appears, add an optional `covers(requested, granted)` to a type, and refuse narrowing for types without it. Never compare details generically (§6.1), and never take details from the request when the ID-JAG has none, because the identity provider did not grant those. *Note:* refusing the parameter is a breaking change of its own, though no request can rely on it today.

6. **`locations` and `resource`.** (Changed by the owner, see the status above.) A location is a resource identifier, compared as a string, as `issueTokens` does now.
   - Issuing: when the audience lists `resources`, every location must be among them, else `invalid_target`. When the request names `resource`, every location must be among those too.
   - Accepting: every location must be a resource this server serves and, when the ID-JAG has a `resource` claim, be in it, else `invalid_grant`. Without a `resource` claim, the locations become the token's resources, which the draft allows (MAY derive).
   - Refuse, never drop: a detail that `issueTokens` would leave out must fail the request first. When a `resource` parameter narrows the token at redemption, a detail for another resource therefore fails with `invalid_target`.
   - *Consequence:* the draft's own example uses the location `https://api.chat.example/channels`, a path under an API. It works only when that URL is itself a registered resource. *Alternative:* leave `locations` to `validate` alone, which accepts such values but loses the audience check.

7. **Error codes.** `invalid_authorization_details` for the parameter on either request (RFC 9396 §5, §8). `invalid_grant` for the claim in an ID-JAG that fails a check, because -06 §4.4.3 names it for a failed ID-JAG. `access_denied` when policy refuses. The refusal of the parameter for an audience without types then changes from `invalid_request` to `invalid_authorization_details`. That is a breaking change for a client that matches on the code, and is best made together with the feature.

8. **Where the helpers live.** Move parsing, the RFC 9396 §2 shape check and the loop that runs `validate` from `packages/ciba/src/authorization-details.ts` to `oauth-provider`, exported from `@entro-auth/oauth-provider/internal`, which `ciba` already imports.
   - They take the type record and an error callback. Today they depend on `ResolvedCibaOptions` and on CIBA's own error helper. Storage of a CIBA request's details stays in `ciba`.
   - The `authorization_details_types` client field moves too. `ciba` declares it now. Every extension's validator runs at registration, and that of `ciba` refuses a type missing from its own option, so with both plugins a client could not register a type only ID-JAGs use. The provider would check it against every type its extensions publish.
   - *Alternative:* a copy in `oauth-provider`. Two copies of a security check drift apart.

9. **Limits and responses.** The parameter is capped at 4,096 encoded characters, as in CIBA. Both responses always return the granted details, which is simpler for a client than returning them only when they differ. Scopes and details are checked independently.

### What stays refused

- `authorization_details` on a token exchange for an ID-JAG, and the claim in an ID-JAG, while no types are declared.
- A subject access token that carries details, in ordinary token exchange.

### Test plan

- Issuing: a declared and valid detail reaches the claim, the response and `allowIssuance`. Refused: an undeclared type, a failing `validate`, malformed JSON, an empty array, an oversized value, a type declared only for another audience, a location the audience does not govern.
- Accepting: a granted detail reaches the token response, the JWT and introspection. Refused without spending the ID-JAG: an undeclared type, a failing `validate`, a type the client did not register, a location outside `resource` or not served here. The parameter on the redemption request is refused.
- Round trip: an ID-JAG with details and a DPoP or certificate binding keeps both, and no refresh token is issued.
- Unchanged: both refusals without the options, ID-JAGs without details, and the full CIBA suite after the helpers move.
- `packages/ciba` and discovery: the published list combines both plugins' types, and a client can register a type from either.

**Cost.** `oauth-provider`, plus the move out of `ciba`. No schema change: details travel in the JWT, and access tokens already store them. Additive, except the error code in decision 7 and the refused parameter in decision 5.

## J7. `act` and `actor_token`

**Limit.** `actor_token` is refused on the issuing request (`id-jag.ts:255-257`), and `act` is refused in an ID-JAG (`id-jag-grant.ts:122`).

**Why it stays.** -06 §4.3.3: "If an actor_token is present, any processing of it is outside the scope of this specification." §9.10 leaves validation, authorization and the derivation of `act` to future profiles. §4.4.1 notes that the `client_id` check "does not by itself identify or authenticate any actor". The existing delegation support for access tokens (`token-exchange.ts`, `delegation`) follows RFC 8693 §4.1 within one trust domain. Carrying it across domains without a profile would invent semantics.

**Decision.** None. **Recommendation: never, until a profile defines it.** Keep refusing on both sides.

## J8. `sub_id` and `aud_sub` are not used to find the user

**Limit.** `resolveUser` (`id-jag-grant.ts:248-285`) matches only `sub` against an account of the trusted issuer's `providerId`, plus email linking with `trustEmail`.

**Mechanism (`sub_id`, accepting side).** Useful when this server, as the target, signs users in through SAML from the same IdP. The SSO plugin stores the NameID as the account id by default (`packages/sso/src/routes/saml-pipeline.ts:627`, `673`).

- Add `samlSubject?: { providerId: string; issuer: string; spNameQualifier?: string }` to a trusted issuer.
- When the ID-JAG has `sub_id` with `format: "saml-nameid"` (-06 §3.2.1), require `sub_id.issuer === samlSubject.issuer`, and `sp_name_qualifier` when configured. -06 §3.2.2 says to compare every member used and never resolve by `nameid` alone.
- Then `findAccountOwnerByKey({ providerId: samlSubject.providerId, accountId: sub_id.nameid })`.
- Missing or malformed when configured → `invalid_grant` (-06 §3.2.2).
- -06 §9.8: `sub_id.issuer` never establishes trust in the ID-JAG. The `iss` and signature checks stay first (already the case, `id-jag-grant.ts:292-393`).
- A SAML provider configured to map the account id from an attribute other than the NameID will not match. The docs must say so.

**`aud_sub`.** It is the target's own identifier for the user, which here is the local user ID. Resolving by it would let the IdP pick any local user. The account link is what proves the IdP speaks for that user.

**Issuing side.** This server has no SAML IdP, so it has no NameID to put in `sub_id`, and it does not know other servers' user IDs for `aud_sub`.

**Cost.** `sub_id`: `id-jag-grant.ts` only, additive, one account lookup (the same as today's). No schema change.

**Security.** As above: compare every member, and never use `sub_id` for trust.

**Decision.** None. **Recommendation:** `sub_id` on the accepting side later, on request. `aud_sub` for resolution never. Issuing `sub_id` or `aud_sub` never.

## J9. No just-in-time provisioning

**Limit.** An unknown subject is refused (`id-jag-grant.ts:284`). `trustEmail` links an existing user but never creates one (`id-jag-grant.ts:259-283`). -06 §3.1 allows a target to use `email` and `aud_sub` "for subject resolution, including JIT provisioning".

**Mechanism.**

- Opt-in per trusted issuer: `provisionUser?: boolean | ((claims) => Awaitable<false | { name?: string; email?: string; image?: string }>)`.
- When no account is linked and no email match applies, create the user and the account together with `internalAdapter.createOAuthUser` (`packages/core/src/types/context.ts:115`), so user-create hooks run.
- Email:
  - With `trustEmail` and an `email` claim not marked unverified, use the email, verified.
  - Otherwise use `createPlaceholderEmail({ identifier, namespace: providerId })` (`packages/core/src/utils/email.ts:24`), unverified, as the repository's guidance asks. A function-valued `provisionUser` can supply its own email.
- Do not reuse `handleOAuthUserInfo`: it creates a session (`packages/entro-auth/src/oauth2/link-account.ts:711`), and a token grant must not.
- If the email belongs to a user already linked to another subject at this issuer, refuse, as today.

**Cost.** `id-jag-grant.ts` only. One user and one account write on first use. No schema change. Additive.

**Security.**

- Any token the trusted IdP mints can create accounts here, without a user ever visiting.
- Placeholder emails must stay unverified, so they never satisfy email-based linking later.
- Each subject creates at most one user, because later grants match by account.
- Apps that gate sign-up (allow-lists, invitations) need the function form to refuse.

**Decision (owner).** Whether a machine grant may create users at all. **Recommendation: later, opt-in only, default off.** Today's refusal is the safe default, and the draft only allows provisioning (MAY).

## J10. `id_jag_signing_alg_values_supported` is not published

**Limit.** The token-exchange extension publishes only `identity_chaining_requested_token_types_supported` (`token-exchange.ts:610-619`). -06 §7.1 makes `id_jag_signing_alg_values_supported` OPTIONAL, and "If present, the list MUST include RS256". -06 §3 makes RS256 mandatory to implement. ID-JAGs are signed with `idJag.signingAlgorithm`, defaulting to the JWT plugin's ID token algorithm (ML-DSA-65 where available, otherwise EdDSA) (`id-jag.ts:125-137`, `350-354`). An unlisted `signingAlgorithm` fails only at the first request, when `signJWT` finds no key for it (`packages/entro-auth/src/plugins/jwt/sign.ts:197-226`).

**Mechanism.**

- Metadata: compute the effective algorithm as `idJag.signingAlgorithm ?? keyPairConfig.alg ?? the runtime default`. Publish `id_jag_signing_alg_values_supported: ["RS256"]` only when it is RS256. An ID-JAG is signed with exactly one algorithm, so listing others would be false. Never list RS256 when not signing with it.
- Start-up check in `oauthTokenExchange`'s `init` (`token-exchange.ts:621-631`): refuse when `idJag.signingAlgorithm` is neither `keyPairConfig.alg` nor listed in `keyPairConfigs`, so the error appears at start-up instead of on the first request.

**Cost.** `oauth-provider` only, a few lines. No schema change, no queries. The metadata part is additive. The start-up check turns a first-request 500 into a start-up error for a configuration that never worked, so it is not a real break.

**Security.** None beyond correct advertisement. Publishing RS256 without signing with it would make a target accept a downgrade it did not need to.

**Decision (owner).** The default ID-JAG algorithm: keep the JWT plugin default (ML-DSA-65, per the 2026-12-08 decision), or default `idJag` to RS256 and require `{ alg: "RS256" }` in `keyPairConfigs`. -06 §3 makes RS256 the only algorithm a target must implement, and says targets "SHOULD also support ES256". A target may therefore accept nothing else. **Recommendation:** build the metadata and start-up check **now**. For the default, keep ML-DSA-65 for now: changing a shipped default is breaking, and the docs already tell users to set RS256. Revisit RS256 as the `idJag` default for 3.0.0 if users hit interoperability failures.

---

# Backlog corrections this design implies

- DBSC browser support: record both "Chrome 145, gradual rollout on Windows" (secondary sources) and "public availability on Chrome 146 for Windows" (Google, 9 April 2026). Add Mozilla's negative position (#912) and WebKit's open request with no position (#281).
- DBSC D2: a registration offer does not survive a renewal by design, and making it survive would be unsafe (see D2). The fix is a fresh offer at renewal.
- ID-JAG: "refused rather than ignored" does not hold for a `DPoP` header on the issuing request. It is ignored (J5a).

# Build order

1. **J10: publish `id_jag_signing_alg_values_supported` only when signing with RS256, and check `idJag.signingAlgorithm` at start-up.** A few lines, no decision needed. It replaces a first-request failure with a start-up error.
2. **D2: a fresh registration offer at renewal.** Plugin only and small. It needs the owner's yes, because it also binds older sessions at step-up.
3. **J4: per-audience `relyingPartyClientId` for the §5.2 subject.** A MUST for pairwise relying parties. Additive and small.
4. **J1 with J3(b): refresh tokens as subject tokens (opt-in), and pairwise ID tokens through `sid`.** The largest near-term item. It needs the owner's call on opt-in and on the `allowIssuance` type change.
5. **Now, wording only:** correct the backlog and docs on DPoP being ignored at issuance (J5a).
6. **Later, on request:**
   - J5a and J5b together: `cnf` binding at issuance plus accepting `cnf` and `jwt-dpop`, once the grant-type draft settles.
   - D3: site-scoped DBSC for cross-subdomain cookies.
   - J8: `sub_id` with a SAML NameID.
   - J9: just-in-time provisioning, opt-in.
7. **Never, or only if measured:** D1, the refresh list read. If measurements show a need, add a core lookup by id.
8. **Never:**
   - D4: partitioned cookies, which the spec forbids.
   - D5: checks on the listed lookups, which are safe by the stated invariant.
   - J2: SAML subject tokens without a SAML IdP.
   - J7: `act` and `actor_token`, until a profile exists.
   - `aud_sub` as a way to find the user.
   - D2's "offer follows the session" variant.
