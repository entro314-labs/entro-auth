# @entro314labs/entro-auth-agent

## 2.5.0

No changes in this release.

## 2.4.0

No changes in this release.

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
- 8ac6693: The SDK can find providers through the agent directory at `https://directory.entroauth.com` by default, and treats every listing as a pointer: it uses the provider's own discovery document, never the directory's copy. `searchProviders(intent)` returns candidates (exact `host`, self-declared `name` and `description`, `state`, `keysChangedAt`, `documentChangedAt` and `warnings` for changes in the last 7 days) and no longer caches them or makes them usable by name; `getDirectoryListing(host)` returns one listing by exact host; `discoverFromDirectory(host)` refuses a listing that is not `verified` (`directory_listing_not_verified`) or whose host is not a public DNS name, fetches the origin's own `/.well-known/agent-configuration`, and refuses it when its issuer differs from the listing (`directory_listing_mismatch`). The directory is read only for these calls; capability `search` no longer queries it. A directory that is unreachable, slower than 5 seconds, redirects, or answers anything but its documented JSON (a 404 counts as "no listing" only when it is the directory's own `not_found`) throws `directory_unavailable` from those calls and never affects discovery by URL. `directoryUrl: null` turns the directory off. `allowDirectDiscovery` now defaults to `true` whether or not a directory is set; with `false`, only origins the directory lists as verified are discovered, still from the origin itself.
- 8ac6693: The `search_providers` tool now shows directory results as unverified pointers, and a new `get_directory_listing` tool shows one listing by exact host. Each result leads with its host, then its state, change times and any warning, and carries the provider's own name and description only under `self_declared`, with control and bidirectional characters removed and the length capped; a notice tells the model to confirm the host with the user before calling `discover_provider`. The `search` tool and the server instructions no longer say that capability search covers the directory.
- ef9307c: `disconnectAgent` no longer forgets an agent the server did not revoke: it removes the local connection only once the server has revoked the agent (or has no such agent), and otherwise throws the server's error and keeps the connection, where it used to report success and leave the agent active on the server. `disconnectAgent(id, { localOnly: true })`, and `entro-auth-agent disconnect <agent-id> --local-only`, remove only the local connection.
- 43999fa: The SDK refuses a discovery document whose issuer or endpoints are on another origin than the one it was fetched from (`untrusted_discovery`), and leaves out directory entries whose endpoints are not on their issuer's origin. Every host and agent JWT it signs is bound to the request it is sent with: `htu` (the endpoint URL), `htm` (the method), `ath` (the SHA-256 digest of the body bytes, which it serializes once and sends unchanged) and `htq` (the digest of the query string). An execution on this server's own execute endpoint names the server's base URL as `aud`; one at a capability `location` elsewhere names that location. It proves it holds its host key when it registers it: `enrollHost` and `rotateHostKey` send a host key proof, `signHostKeyProof` signs one, and `createHostKeyProof({ provider, userId })` returns one with the server, endpoint and user it is bound to, for an app's dashboard. `rotateHostKey` sends the rotation `@entro-auth/agent-auth` now requires, and `rotateAgentKey` now sends the host JWT and `agent_id` the endpoint takes (it did not work before). `claimAgent` for an agent on another host is refused with `404`. Upgrade together with the server: a server on this release refuses every request from earlier versions.
- d7c3a81: The agent SDK can generate and sign with ML-DSA keys: `generateKeypair({ algorithm: "ML-DSA-65" })` (also `"ML-DSA-44"` and `"ML-DSA-87"`), or `createAgentAuthClient({ keyAlgorithm: "ML-DSA-65" })` for every host and agent key the client generates. Ed25519 stays the default, and keys already in storage are kept. On a runtime whose Web Crypto API has no ML-DSA, generating such a key throws an `AgentAuthSDKError` with the code `unsupported_algorithm`. Signing with a key whose type names no algorithm the SDK signs with now throws the same error instead of trying EdDSA.

### Patch Changes

- aeec35c: Discovery no longer follows a redirect to another origin, and refuses plain http except on loopback hosts: a provider whose well-known document redirects elsewhere could have had another server's name, key set and capability locations cached as its own. Every other request to a provider (capability lists and descriptions, registration, status, execution, rotation, approval flows) follows the same rule, so a body or capability arguments are never sent to another origin: a `GET` or `HEAD` follows a redirect within the provider's origin up to three times, and a redirect to another origin or to http, or of a request with a body, fails with `provider_redirect`, naming the endpoint and the target's origin. A document's `jwks_uri` must be https on the origin it was fetched from, and a capability `location`, where the SDK sends an agent JWT and arguments, must be https without credentials (another service is allowed: the provider names it, and the JWT sent there is bound to it); anything else is refused with `untrusted_discovery`.
- 8ac6693: A host or URL given as a provider now always selects the provider at that origin, never one whose self-declared name matches: `github.com` is discovered from `https://github.com` even when a stored provider calls itself "github.com", and a directory lookup asks for the exact host it was given (`www.example.com` no longer returns the `example.com` listing). A name that looks like a host or URL never selects a provider; other names are compared after Unicode normalization and case-folding and select a stored provider only when exactly one has that name, otherwise `provider_ambiguous`.
- 8ac6693: The agent tools' MCP annotations now say what each tool does, where every tool used to claim to be read-only: `execute_capability`, `batch_execute_capabilities`, `disconnect_agent`, `rotate_agent_key` and `rotate_host_key` are destructive; `discover_provider` (which stores the provider), `agent_status` (which refreshes stored grants), `connect_agent`, `request_capability`, `reactivate_agent`, `enroll_host` and `claim_agent` change state. The tools still marked read-only now write nothing: `search`, `list_capabilities` and `describe_capability` no longer store a provider discovered for the call or cache capability lists. Each tool also states whether it is idempotent and whether it reaches other services.

## 2.2.0

### Patch Changes

- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.

## 2.1.0

No changes in this release.

## 2.0.0

No changes in this release.

## 1.10.5

No changes in this release.

## 1.10.4

No changes in this release.

## 1.10.3

No changes in this release.

## 1.10.2

No changes in this release.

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

- d56566b: The Agent Auth SDK's client and storages are created by factory functions instead of classes: the `AgentAuthClient` class is `createAgentAuthClient(options)`, `MemoryStorage` is `createMemoryStorage()`, `KVStorage` is `createKVStorage(kv, options)`, and the CLI's `FileStorage` is `createFileStorage(dir, encryptionKey)`; call them without `new`. `AgentAuthClient` stays as the client's type, the storages return the `Storage` interface, and `AgentAuthSDKError` is still a class. Methods behave as before and can be destructured or passed as callbacks.
- 760bc9c: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

## 1.8.0-rc.14

No changes in this release.

## 1.8.0-rc.13

### Minor Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.
