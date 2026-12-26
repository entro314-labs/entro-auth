# @entro-auth/agent-auth

## 2.5.0

No changes in this release.

## 2.4.0

### Patch Changes

- 4cda0b5: An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.

## 2.3.0

### Minor Changes

- d0d2ac7: **Security release for Agent Auth. Clients older than this release cannot use a server on this release at all: `@entro-auth/agent` and `@entro-auth/agent-cli` 2.2.0 and earlier get `401 request_binding_mismatch` on every request, with a message saying to upgrade. Upgrade the server, `@entro-auth/agent` and `@entro-auth/agent-cli` together to this release, and run `npx @entro-auth/cli@latest migrate` (or `generate`) on every deployment**, then go through "What to do" below.
  
  What could happen before this release:
  
  - A host or agent JWT captured on its way to one endpoint, or seen by another server, could be sent to another endpoint, with another body or query, or to this server under another allowed host name, and act there.
  - A signed-in user could take over hosts and agents that had no owner yet, link a host to their account by posting its public key, or register a host's key before the host did and own it later; with dynamic host registration on, one host could register agents as another.
  - Members of an organization could manage, move or re-key a colleague's host.
  - A signed-in user could approve or deny requests that were not addressed to them, and claim autonomous agents; an approval could act on more capabilities than its request named.
  - `/agent/grant-capability` granted capabilities, including ones that need proof of presence, without that proof and for agents the user did not own.
  - A host that registered itself could make the server fetch a JWKS URL of its choice, name JWKS URLs for its agents on any server, and one origin could make the server fetch many URLs.
  - On several instances, a JWT that registers, claims, rotates, revokes or asks for a device code could be accepted once per instance, and a host's first registration JWT could be accepted again once the host existed.
  - Keys outside `allowedKeyAlgorithms`, keys with private members and keys that could not be used were accepted on some paths.
  
  What changed, and what a client or operator must do:
  
  - **Every host and agent JWT is bound to its request, on every route, with no option to turn it off.** It must carry `htu` (the configured base URL plus the endpoint's path), `htm` (the method), `ath` (the SHA-256 digest of the exact body bytes) and `htq` (the digest of the exact query string); one made for another endpoint, body or query is refused. `aud` must be this server's base URL; its bare origin, the execute endpoint and a capability's `location` are no longer accepted on this server's routes. This release's SDK and CLI send all of them, serialize each body once and send those bytes. Key rotation no longer uses `new_key_thumbprint`: the body digest binds the new key.
  - **`verifyAgentRequest(request, auth)`** checks an agent JWT on one of the app's own routes against that request: `htu` is the configured base URL's origin plus the request's path. `auth.api.getAgentSession({ headers })` without a request is refused. A service at a capability `location` on another origin checks the token with `/agent/introspect`, which now returns the verified `aud`, `htu`, `htm`, `ath`, `htq`, `jti` and `exp` to compare with the request it received, and treats a token without `aud`, or without all four binding claims, as inactive.
  - **`/capability/list` and `/capability/describe`** answer a JWT that does not verify with `401` and the `AgentAuth` challenge instead of the anonymous answer; without a JWT they still answer anonymously. An older SDK listing capabilities without an agent retries without its JWT and gets the anonymous list.
  - **Base URL.** Without a configured base URL (`baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`) the plugin refuses to start unless `NODE_ENV` is `development`, `dev` or `test`; an unset `NODE_ENV` is not development. In development and test it checks JWTs against the origin of each request, serves loopback hosts only (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`), and logs one warning. `trustProxy` has no effect and logs one warning when set. Without one configured base URL, `proofOfPresence` needs `rpId` and `origin`, and the plugin refuses to start without them.
  - **Dynamic `baseURL.allowedHosts`.** A JWT's `aud` must be the base URL the request was resolved to, and a host, with its agents, is used only under the base URL it was created under, however the host is found. Hosts record it in a new `agentHost.audience` column, written on every host the plugin creates. A host created before this release is bound to the base URL of the first request its own JWT (or one of its agents') verifies on, only while the column is empty; introspection reports an agent of a host created under another base URL as inactive.
  - **Replay protection is shared by every instance where it matters, with no configuration.** On register, claim, both key rotations, revoke, device code, `/agent/ciba/authorize`, `/agent/request-capability` and every host key proof (create, update, enroll, rotate), each `jti` is recorded in secondary storage when verification values are kept there, otherwise in the verification table with an atomic insert (rows with identifiers starting `agent-auth:jti:`, written without `databaseHooks` and removed by the verification cleanup once expired). `/capability/execute` and `/capability/batch-execute` record it in secondary storage when the deployment has one. A host JWT's `jti` is recorded under the thumbprint of the key that verified it. Other routes keep the per-process record unless `jtiCacheStorage: "secondary-storage"`.
  - **JWKS URLs** are set only by a host's owner (`/host/create`, `/host/update`, with a proof signed by a key the URL serves); `/agent/register` refuses `host_jwks_url` with `400`. `agent_jwks_url` is accepted only on the origin of the host's own JWKS URL. Besides once a minute per URL, key sets not fetched before are charged to whoever asks (the signed-in user, or the host whose key sets they are): four a minute per origin each, and 60 a minute per origin in all, so one user cannot spend another's; key sets already known keep being refreshed. URLs must be HTTPS on a public host.
  - **Hosts and agents are managed only by their owner.** Updating, revoking and reading a host, and reading, updating, revoking or granting to an agent, answer `404` to anyone else, including organization owners and admins. `/host/switch-account` is removed; moving a host to another user goes through an approval with the device's code (`force_approval`).
  - **Registering a host key takes a proof** (`host-key-proof+jwt`, signed by the key and bound to this server, the endpoint and the user, enrollment token or rotation). An app dashboard that registers hosts pastes the proof the CLI's `host-key-proof` prints instead of a bare key; a bare key is refused with `400 host_key_proof_required`, and no option accepts one.
  - **Key rotation keeps the host's id.** A host whose keys come from a JWKS URL rotates them there.
  - **Approvals** need the device `user_code`, a CIBA request addressed to the user, or ownership of the agent; an expired code no longer blocks the fresh one; an approval acts only on what its request named; a denial no longer makes the user the agent's owner; a claim needs a claim request from the agent's own host and passes proof of presence. An approval page must send the same `capabilities` and `ttl` on both proof-of-presence calls.
  - **Keys** outside `allowedKeyAlgorithms` are refused on every path: list P-256 or RSA there if your hosts use them. Keys with private members, keys that cannot be imported and RSA under 2048 bits are refused, and stored ones answer `401 invalid_public_key`.
  - **Answers:** anything a caller may not act on answers `404`, where some routes answered `403`.
  
  What to do:
  
  - Run `npx @entro-auth/cli@latest migrate` (or `generate`) on every deployment: without the `agentHost.audience` column the server refuses to start with a schema mismatch.
  - Configure the base URL; only `NODE_ENV=development`, `dev` or `test` starts without one.
  - Upgrade `@entro-auth/agent` and `@entro-auth/agent-cli` everywhere they run, with the server.
  - On Node, mount body parsers after the auth handler: a body rebuilt from its parsed value can differ from the bytes the client signed, and is refused with `401 request_binding_mismatch` ("The JWT's ath does not match the request body.").
  - With `baseURL.allowedHosts`, set the base URL of existing hosts before you deploy if you do not want their first request to choose it: `UPDATE "agentHost" SET "audience" = '<base URL>' WHERE "audience" IS NULL;`.
  - Agents that an older `disconnectAgent` removed locally after the server refused the revoke are still active: find active agents unused since the deploy and revoke them with `POST /agent/revoke` from their owner's session.
  - Review hosts and agents created while an earlier version was deployed: hosts that registered themselves (no `userId`), hosts and agents with a JWKS URL (`jwksUrl` set on a host without `userId`, or an agent's JWKS URL on another origin than its host's), grants made through `/agent/grant-capability`, and hosts or agents claimed through an approval. The host `kid` column is unique on new databases; `migrate` does not add that to an existing table, so check for duplicates (`SELECT kid, COUNT(*) FROM "agentHost" WHERE kid IS NOT NULL GROUP BY kid HAVING COUNT(*) > 1`) and add the unique index yourself.
- d0d2ac7: `/agent/approve-capability` and `/agent/grant-capability` now answer `fresh_session_required`, `webauthn_not_enrolled` and `webauthn_required` with HTTP `403` instead of `200`; the body is unchanged. An approval page that looked for `webauthn_options` in a successful response must read it from the `403` response instead.
- 75fc1a8: The Agent Auth plugin accepts ML-DSA host and agent keys (JWK key type `AKP`, RFC 9964) when `allowedKeyAlgorithms` lists `"ML-DSA-44"`, `"ML-DSA-65"` or `"ML-DSA-87"`. The default stays `["Ed25519"]`. ML-DSA is advertised in the discovery document and accepted only where the runtime's Web Crypto API verifies it (Node.js 24.7.0 or later, Deno 2.8.2 or later, Cloudflare Workers with `webcrypto_modern_algorithms`); elsewhere it is dropped from the list with a warning. Like every other key type, an ML-DSA key is accepted only when its parameter set is in `allowedKeyAlgorithms`, whether it arrives in a request body, inside a host JWT, from a stored row or from a JWKS URL; a host that rotates to an ML-DSA key takes that key's JWK thumbprint as its ID.
  
  A key that names no algorithm the plugin verifies is now refused instead of being verified as EdDSA: an unknown key type, or a key whose `alg` does not match its `kty` and `crv` (for example an Ed25519 key with `alg: "ML-DSA-65"`). This also applies to keys already stored by an earlier version. Registration and key endpoints answer `invalid_public_key` or `unsupported_algorithm`, an agent or host JWT made with such a key gets `401`, and introspection reports it as inactive. RSA keys now pass registration when `allowedKeyAlgorithms` lists `"RSA"`; they used to be refused because the plugin looked for an `x` member. An `AKP` key sent to a deployment that does not allow ML-DSA now gets `unsupported_algorithm`, where it used to get `invalid_public_key`.
- c3d115e: The i18n plugin now translates the agent auth plugin's errors, in all 23 languages. An agent auth error body keeps the protocol's `error` and `message` and gains `code`, its key in `AGENT_AUTH_ERROR_CODES`, which the translations are looked up by. An error with a message more specific than the declared one has no `code` and stays in English. The packs also gain `UNAUTHORIZED`, which the core answers some requests with.
- 8ac6693: `agentConfigurationHandler(auth)` serves your discovery document at the origin root, where agents and the agent directory read it: mount it at `/.well-known/agent-configuration` and it answers `GET` with what `auth.api.getAgentConfiguration()` returns for that request, as JSON with an hour of caching, `HEAD` with the same headers and no body, and other methods with `405`. `agentConfigurationHandler(auth, { listInDirectory: false })` adds `X-Robots-Tag: entro-auth-directory: noindex` (after any `X-Robots-Tag` you pass in `headers`), which asks the agent directory not to list the origin.

### Patch Changes

- e55731f: The Agent Auth plugin's warnings now go through the Entro Auth logger instead of `console.warn`, so `logger.level`, `logger.disabled` and a custom `logger.log` apply to them. The warnings are the same: replay protection turned off with `dangerouslySkipJtiCheck`, proof of presence without the passkey plugin, in-memory JTI or JWKS caches while secondary storage is configured, and capability names accepted unchecked. The `dangerouslySkipJtiCheck` warning is now written when the auth instance initializes rather than when the plugin is created.
- 36f5914: Proof of presence no longer fails when the request that issues the WebAuthn challenge and the request that answers it reach different instances (Cloudflare Workers isolates, serverless functions, several processes): the answer was refused with "WebAuthn challenge expired or not found". Challenges were kept in one process's memory; they are now stored as verification values, bound to the user and the agent, valid for two minutes and usable once, also when two instances receive the answer at the same time. Approvals that need proof of presence now write verification rows with identifiers starting `agent-auth:webauthn:`; if a `databaseHooks.verification.create.before` hook refuses them, the approval request fails instead of offering a challenge that could never be answered.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

No changes in this release.

## 2.0.0

### Patch Changes

- Updated dependencies [bdeaed4]
- Updated dependencies [1e17dce]
- Updated dependencies [7fa80a2]
- Updated dependencies [1255749]
- Updated dependencies [ef59598]
- Updated dependencies [4cbb4f9]
- Updated dependencies [582ed60]
- Updated dependencies [b758948]
- Updated dependencies [453495d]
- Updated dependencies [2ebbd8c]
- Updated dependencies [4eff481]
- Updated dependencies [060ad56]
- Updated dependencies [fdc7a80]
- Updated dependencies [229b868]
- Updated dependencies [e24c357]
- Updated dependencies [d7b0a34]
- Updated dependencies [3ae34a2]
- Updated dependencies [a45b968]
- Updated dependencies [2d6fa00]
- Updated dependencies [71576d0]
- Updated dependencies [9ab5fe6]
- Updated dependencies [45758f2]
- Updated dependencies [e97398a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [bd6794a]
- Updated dependencies [a118d10]
- Updated dependencies [e831c36]
- Updated dependencies [ce78fc7]
- Updated dependencies [59445af]
- Updated dependencies [2086ab7]
- Updated dependencies [2d95d50]
- Updated dependencies [a7cf91d]
- Updated dependencies [026934a]
- Updated dependencies [1121070]
- Updated dependencies [b4b6b8c]
- Updated dependencies [1b45c56]
- Updated dependencies [806354c]
- Updated dependencies [cf67965]
- Updated dependencies [dd576a9]
- Updated dependencies [b758948]
- Updated dependencies [6653cc7]
- Updated dependencies [6653cc7]
- Updated dependencies [f1dc9c2]
- Updated dependencies [5259950]
- Updated dependencies [2ebbd8c]
- Updated dependencies [a7b78a1]
- Updated dependencies [8f9f705]
- Updated dependencies [ac4ba35]
- Updated dependencies [45b49f8]
- Updated dependencies [9cb20c1]
- Updated dependencies [040f00a]
- Updated dependencies [2f6503b]
- Updated dependencies [ef255c6]
- Updated dependencies [3a38c32]
- Updated dependencies [ceae3de]
  - entro-auth@2.0.0
  - @entro-auth/call@2.0.0
  - @entro-auth/core@2.0.0

## 1.10.5

No changes in this release.

## 1.10.4

### Patch Changes

- 643b95c: The plugins' types are back again: 1.10.3 was built by the publish workflow, whose build had the same problem as 1.10.1, and typed the plugins as the bare `EntroAuthPlugin`. Every build now produces the full types. Upgrade from 1.10.3 to 1.10.4.

## 1.10.3

No changes in this release.

## 1.10.2

### Patch Changes

- 8e99a52: The plugins' types are back: in 1.10.1 the published declarations typed `bearer`, `jwt`, `emailOTP`, `twoFactor`, `admin` and the other plugins as the bare `EntroAuthPlugin`, so `auth.api` lost their endpoints and applications failed to type-check. The code is unchanged; upgrade from 1.10.1 to 1.10.2.

## 1.10.1

No changes in this release.

## 1.10.0

No changes in this release.

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

## 1.8.0

### Minor Changes

- cc8fecd: Add `@entro314labs/entro-auth-agent-auth`, the Agent Auth Protocol server plugin (agent identity, registration, and capability-based authorization).
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- aa3a30d: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.
- 760bc9c: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

## 1.8.0-rc.14

No changes in this release.

## 1.8.0-rc.13

### Minor Changes

- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.

### Patch Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

## 1.8.0-rc.12

No changes in this release.

## 1.8.0-rc.11

No changes in this release.

## 1.8.0-rc.10

### Patch Changes

- cb6e12c: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.

## 1.8.0-rc.9

No changes in this release.

## 1.8.0-rc.8

No changes in this release.

## 1.8.0-rc.7

No changes in this release.

## 1.8.0-rc.6

No changes in this release.

## 1.8.0-rc.5

No changes in this release.

## 1.8.0-rc.4

No changes in this release.

## 1.8.0-rc.3

No changes in this release.

## 1.8.0-rc.2

No changes in this release.

## 1.8.0-rc.1

No changes in this release.

## 1.8.0-beta.15

No changes in this release.

## 1.8.0-beta.14

No changes in this release.

## 1.8.0-beta.13

No changes in this release.

## 1.8.0-beta.12

### Minor Changes

- 4723bd1: Add `@entro314labs/entro-auth-agent-auth`, the Agent Auth Protocol server plugin (agent identity, registration, and capability-based authorization), vendored from better-auth/agent-auth 0.6.2 and ported to this version.

## Unreleased

Vendored from better-auth/agent-auth at `e89bd03` (`@better-auth/agent-auth` 0.6.2). For the history before that, see the upstream repository.
