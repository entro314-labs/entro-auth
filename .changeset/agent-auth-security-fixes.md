---
"@entro-auth/agent-auth": minor
---

Fixes security problems in the Agent Auth plugin and changes defaults that released clients rely on. **Upgrade the server, `@entro-auth/agent` and `@entro-auth/agent-cli` together**, then go through "What to do" below.

What could happen before this release:

- A signed-in user could take over hosts and agents that had no owner yet, link a host to their account by posting its public key, or register a host's key before the host did and own it later; with dynamic host registration on, one host could register agents as another.
- Members of an organization could manage, move or re-key a colleague's host.
- A signed-in user could approve or deny requests that were not addressed to them, and claim autonomous agents; an approval could act on more capabilities than its request named.
- A provider could collect host JWTs signed for another server and use one to replace that server's host key; JWTs were also accepted when the request's `Host` header named the server they were made for.
- `/agent/grant-capability` granted capabilities, including ones that need proof of presence, without that proof and for agents the user did not own.
- The server could be made to fetch internal URLs, or to fetch one URL again and again.
- Keys outside `allowedKeyAlgorithms`, keys with private members and keys that could not be used were accepted on some paths.

What changed, and what a client or operator must do:

- **The plugin needs a configured base URL** (`baseURL`, `ENTRO_AUTH_URL`, or `baseURL.allowedHosts`) and refuses to start without one. JWT audiences are compared with it only; `trustProxy` no longer has an effect.
- **Hosts and agents are managed only by their owner.** Updating, revoking and reading a host, and reading, updating, revoking or granting to an agent, answer `404` to anyone else, including organization owners and admins. `/host/switch-account` is removed; moving a host to another user goes through an approval with the device's code (`force_approval`).
- **Registering a host key takes a proof** (`host-key-proof+jwt`, signed by the key and bound to this server, the endpoint and the user, enrollment token or rotation). `@entro-auth/agent` 2.2.0 sends none: upgrade it, or set `requireHostKeyProof: false` while you do (create and enroll only; replacing a key or setting a JWKS URL always needs a proof). An app dashboard that registers hosts pastes the proof the CLI's `host-key-proof` prints instead of a bare key.
- **Key rotation is bound to the new key and keeps the host's id.** `/host/rotate-key` and `/agent/rotate-key` need a host JWT with `htu`, `htm` and `new_key_thumbprint`, which 2.2.0 does not send. A host whose keys come from a JWKS URL rotates them there.
- **Approvals** need the device `user_code`, a CIBA request addressed to the user, or ownership of the agent; an expired code no longer blocks the fresh one; an approval acts only on what its request named; a denial no longer makes the user the agent's owner; a claim needs a claim request from the agent's own host and passes proof of presence. An approval page must send the same `capabilities` and `ttl` on both proof-of-presence calls.
- **JWKS URLs** must be HTTPS on a public host, and setting one needs a proof signed by a key it serves; a host that registers itself must send `host_public_key`. Each URL is fetched at most once a minute beyond its cached keys, whatever the outcome.
- **Keys** outside `allowedKeyAlgorithms` are refused on every path: list P-256 or RSA there if your hosts use them. Keys with private members, keys that cannot be imported and RSA under 2048 bits are refused, and stored ones answer `401 invalid_public_key`.
- **JWTs are used once per signer.** The record is per process by default: on serverless or several instances, configure `secondaryStorage` and `jtiCacheStorage: "secondary-storage"`.
- **Answers:** anything a caller may not act on answers `404`, where some routes answered `403`.

Also: review hosts and agents created or claimed while dynamic host registration was enabled, and grants made through `/agent/grant-capability`. The host `kid` column is unique on new databases; `migrate` does not add that to an existing table, so check for duplicates (`SELECT kid, COUNT(*) FROM "agentHost" WHERE kid IS NOT NULL GROUP BY kid HAVING COUNT(*) > 1`) and add the unique index yourself.
