# @entro314labs/entro-auth-agent-cli

## 2.5.0

### Patch Changes

- @entro-auth/agent@2.5.0

## 2.4.0

### Patch Changes

- @entro-auth/agent@2.4.0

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
- 8ac6693: `entro-auth-agent directory` finds providers in the agent directory and checks your own origin before you submit it. `directory search <intent>` and `directory show <host>` print listings as unverified pointers, the host first and the provider's own words under `self_declared`, with any change warning (`search <intent>` prints the same). `directory check <origin>` fetches the origin's `/.well-known/agent-configuration` the way the directory does and prints what it would refuse; `--submit` then asks the directory to list the origin, only once its host answers as an agent directory, and nothing is submitted without the flag. The CLI reads `https://directory.entroauth.com` by default; `--directory-url` or `AGENT_AUTH_DIRECTORY_URL` points it elsewhere.
- 43999fa: `entro-auth-agent host-key-proof --provider <url> --user-id <id>` prints a proof of this machine's host key, valid for 60 seconds, to paste where a provider's own dashboard registers the host. Before the proof it says which server and which user it is for, and to paste it only into that provider's dashboard. Every command sends the request-bound JWTs and proofs `@entro-auth/agent-auth` now requires; earlier versions of the CLI cannot use a server on this release.
- d7c3a81: The `entro-auth-agent` CLI and its MCP server take `--key-algorithm <Ed25519|ML-DSA-44|ML-DSA-65|ML-DSA-87>` to choose the algorithm of the host and agent keys they generate. Without the flag, keys stay Ed25519; an unknown value is refused.
- ef9307c: `disconnectAgent` no longer forgets an agent the server did not revoke: it removes the local connection only once the server has revoked the agent (or has no such agent), and otherwise throws the server's error and keeps the connection, where it used to report success and leave the agent active on the server. `disconnectAgent(id, { localOnly: true })`, and `entro-auth-agent disconnect <agent-id> --local-only`, remove only the local connection.

### Patch Changes

- Updated dependencies [d0d2ac7]
- Updated dependencies [8ac6693]
- Updated dependencies [8ac6693]
- Updated dependencies [ef9307c]
- Updated dependencies [aeec35c]
- Updated dependencies [8ac6693]
- Updated dependencies [43999fa]
- Updated dependencies [d7c3a81]
- Updated dependencies [8ac6693]
  - @entro-auth/agent@2.3.0

## 2.2.0

### Patch Changes

- Updated dependencies [00a7326]
  - @entro-auth/agent@2.2.0

## 2.1.0

### Patch Changes

- @entro-auth/agent@2.1.0

## 2.0.0

### Patch Changes

- @entro-auth/agent@2.0.0

## 1.10.5

### Patch Changes

- @entro-auth/agent@1.10.5

## 1.10.4

### Patch Changes

- @entro-auth/agent@1.10.4

## 1.10.3

### Patch Changes

- @entro-auth/agent@1.10.3

## 1.10.2

### Patch Changes

- @entro-auth/agent@1.10.2

## 1.10.1

### Patch Changes

- @entro-auth/agent@1.10.1

## 1.10.0

### Patch Changes

- @entro-auth/agent@1.10.0

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

### Patch Changes

- Updated dependencies [53d8120]
  - @entro-auth/agent@1.9.0

## 1.8.0

### Minor Changes

- d56566b: The Agent Auth SDK's client and storages are created by factory functions instead of classes: the `AgentAuthClient` class is `createAgentAuthClient(options)`, `MemoryStorage` is `createMemoryStorage()`, `KVStorage` is `createKVStorage(kv, options)`, and the CLI's `FileStorage` is `createFileStorage(dir, encryptionKey)`; call them without `new`. `AgentAuthClient` stays as the client's type, the storages return the `Storage` interface, and `AgentAuthSDKError` is still a class. Methods behave as before and can be destructured or passed as callbacks.
- 760bc9c: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` and `@entro314labs/entro-auth-agent-cli`, whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL; their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

### Patch Changes

- d0cf59e: Provider configs given in `AGENT_AUTH_PROVIDERS` or `AGENT_AUTH_PROVIDERS_FILE` are checked against the `ProviderConfig` type: a config that does not match (a missing `issuer`, `endpoints` or other required field, or a value of the wrong type) is ignored with a warning that names the field, instead of reaching the client unchecked. Unknown fields are kept. An invalid file now falls back to `AGENT_AUTH_PROVIDERS`, as an unreadable one already did.
- 1ad1fbf: `entro-auth-agent --version` and the MCP server's info report the package's version instead of `0.1.0`.
- Updated dependencies [d56566b]
- Updated dependencies [760bc9c]
  - @entro314labs/entro-auth-agent@1.8.0

## 1.8.0-rc.14

### Patch Changes

- @entro314labs/entro-auth-agent@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- 8014b8a: The Agent Auth client SDK and CLI are released with Entro Auth: `@entro314labs/entro-auth-agent` (from `@auth/agent` 0.6.2) and `@entro314labs/entro-auth-agent-cli` (from `@auth/agent-cli` 0.6.2), whose command is `entro-auth-agent`. They use no directory of providers by default, so providers are found by their URL (upstream defaulted to its own directory); their links go to `https://auth.entro314.com/docs/plugins/agent-auth`. The CLI's `ai` command installs and configures them instead of upstream's packages, and passes a directory you give it as `--directory-url`, the flag the agent CLI reads (it passed `--registry-url`, which was ignored). The SDK's `fetch` option takes any function with the standard `fetch` signature (`FetchFn`), and `directoryUrl: null` turns the directory off, as the runtime already did.

### Patch Changes

- Updated dependencies [8014b8a]
  - @entro314labs/entro-auth-agent@1.8.0-rc.13
