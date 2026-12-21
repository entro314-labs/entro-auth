---
"@entro-auth/agent-auth": minor
"@entro-auth/agent": minor
"@entro-auth/agent-cli": minor
---

**Security release for Agent Auth. Clients older than this release cannot use a server on this release at all: `@entro-auth/agent` and `@entro-auth/agent-cli` 2.2.0 and earlier get `401 request_binding_mismatch` on every request, with a message saying to upgrade. Upgrade the server, `@entro-auth/agent` and `@entro-auth/agent-cli` together to this release**, then go through "What to do" below.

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
- **`verifyAgentRequest(request, auth)`** checks an agent JWT on one of the app's own routes against that request: `htu` is the configured base URL's origin plus the request's path. `auth.api.getAgentSession({ headers })` without a request is refused. A service at a capability `location` on another origin checks the token with `/agent/introspect`, which now returns the verified `aud`, `htu`, `htm`, `ath`, `htq`, `jti` and `exp` to compare with the request it received, and treats a token without `aud` as inactive.
- **Base URL.** In production the plugin refuses to start without a configured base URL (`baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`). In development it starts, checks JWTs against the origin of each request, and logs one warning. `trustProxy` has no effect and logs one warning when set. Without one configured base URL, `proofOfPresence` needs `rpId` and `origin`, and the plugin refuses to start without them.
- **Dynamic `baseURL.allowedHosts`.** A JWT's `aud` must be the base URL the request was resolved to, and a host, with its agents, is used only under the base URL it was created under. Hosts record it in a new `agentHost.audience` column: run `npx @entro-auth/cli@latest migrate` (or `generate`). A host created before this release is bound to the base URL of its first verified request, and introspection reports an agent of a host created under another base URL as inactive.
- **Replay protection is shared by every instance where it matters, with no configuration.** On register, claim, both key rotations, revoke, device code and every host key proof (create, update, enroll, rotate), each `jti` is recorded in secondary storage when verification values are kept there, otherwise in the verification table with an atomic insert (rows with identifiers starting `agent-auth:jti:`, written without `databaseHooks` and removed by the verification cleanup once expired). A host JWT's `jti` is recorded under the thumbprint of the key that verified it. Other routes keep the per-process record unless `jtiCacheStorage: "secondary-storage"`.
- **JWKS URLs** are set only by a host's owner (`/host/create`, `/host/update`, with a proof signed by a key the URL serves); `/agent/register` refuses `host_jwks_url` with `400`. `agent_jwks_url` is accepted only on the origin of the host's own JWKS URL. Besides once a minute per URL, at most four key sets not fetched before are fetched from one origin a minute; key sets already known keep being refreshed. URLs must be HTTPS on a public host.
- **Hosts and agents are managed only by their owner.** Updating, revoking and reading a host, and reading, updating, revoking or granting to an agent, answer `404` to anyone else, including organization owners and admins. `/host/switch-account` is removed; moving a host to another user goes through an approval with the device's code (`force_approval`).
- **Registering a host key takes a proof** (`host-key-proof+jwt`, signed by the key and bound to this server, the endpoint and the user, enrollment token or rotation). An app dashboard that registers hosts pastes the proof the CLI's `host-key-proof` prints instead of a bare key. `requireHostKeyProof` stays `true` by default.
- **Key rotation keeps the host's id.** A host whose keys come from a JWKS URL rotates them there.
- **Approvals** need the device `user_code`, a CIBA request addressed to the user, or ownership of the agent; an expired code no longer blocks the fresh one; an approval acts only on what its request named; a denial no longer makes the user the agent's owner; a claim needs a claim request from the agent's own host and passes proof of presence. An approval page must send the same `capabilities` and `ttl` on both proof-of-presence calls.
- **Keys** outside `allowedKeyAlgorithms` are refused on every path: list P-256 or RSA there if your hosts use them. Keys with private members, keys that cannot be imported and RSA under 2048 bits are refused, and stored ones answer `401 invalid_public_key`.
- **Answers:** anything a caller may not act on answers `404`, where some routes answered `403`.

What to do:

- Upgrade `@entro-auth/agent` and `@entro-auth/agent-cli` everywhere they run, with the server.
- Configure the base URL in production, and run the schema migration.
- Review hosts and agents created while an earlier version was deployed: hosts that registered themselves (no `userId`), hosts and agents with a JWKS URL (`jwksUrl` set on a host without `userId`, or an agent's JWKS URL on another origin than its host's), grants made through `/agent/grant-capability`, and hosts or agents claimed through an approval. The host `kid` column is unique on new databases; `migrate` does not add that to an existing table, so check for duplicates (`SELECT kid, COUNT(*) FROM "agentHost" WHERE kid IS NOT NULL GROUP BY kid HAVING COUNT(*) > 1`) and add the unique index yourself.
