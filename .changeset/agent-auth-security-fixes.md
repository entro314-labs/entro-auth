---
"@entro-auth/agent-auth": patch
---

Fixes security problems in the Agent Auth plugin. **Upgrade the server and `@entro-auth/agent` together**, then act on the points below that apply to your deployment.

What could happen before this release:

- A signed-in user could take over hosts and agents that had no owner yet (hosts that registered themselves): update, revoke or switch them, link them to their account through `/host/create` or `/host/enroll`, or register a host's key before the host itself did and so own it later. With dynamic host registration on, one host could also register agents as another host.
- A signed-in user could approve or deny requests that were not addressed to them, and claim autonomous agents nobody had asked them to claim.
- `/agent/grant-capability` granted capabilities, including ones that require proof of presence, without that proof, and for agents the user did not own.
- The server could be made to fetch internal URLs, and to fetch a host's key set again and again.
- Keys outside `allowedKeyAlgorithms` were accepted on some paths, keys with private members or keys that could not be used were stored, and a proof of presence was not tied to what was being approved.

What changed:

- **Ownership.** A host or agent nobody owns is nobody's to manage by id (404). It becomes a user's only through an approval that proves the request reached them: the device `user_code`, or a CIBA request addressed to them. `/host/create` and `/host/enroll` answer `409` for a key another host holds. Organization colleagues manage each other's hosts only as `owner` or `admin` of a shared organization, and only the host's own user replaces its key.
- **Proof of a host key.** `/host/create`, `/host/update`, `/host/enroll` and `/host/rotate-key` store a host key only with a `proof` (a short-lived `host-key-proof+jwt` signed by the key). `@entro-auth/agent` 2.2.0 and earlier send none: set `requireHostKeyProof: false` to keep them working until they are upgraded. In that mode a bare key is accepted only when no host holds it, which leaves registering a host's key before the host itself does possible, so turn it off again after the upgrade.
- **Approvals.** Every approval, denial and claim needs that proof or ownership of the agent; an `approval_id` must name a pending, unexpired request; a denial no longer makes the user the agent's owner; proof of presence and the fresh-session check run before a claim takes effect; a claim must come from the agent's own host, and a CIBA request may name only the signing host's agents.
- **Direct grants.** `/agent/grant-capability` is for the agent's owner only and passes the same proof of presence and fresh-session check as an approval.
- **Proof of presence.** A WebAuthn challenge is bound to exactly what the request approves (the grants approved or denied, the `ttl`, the kind of approval). An approval page must send the same `capabilities` and `ttl` on the call that returns the challenge and on the answer; a mismatch is refused with a message naming what differs.
- **JWKS.** A JWKS URL is fetched only for a registered host or agent, never for an unverified JWT, and only from a public HTTPS host (redirects included); a host that registers itself must carry its key in the JWT. Fetches have one deadline including the body, a streamed 1 MiB cap, and an unknown key id refetches at most once a minute.
- **Keys.** Every key is checked against `allowedKeyAlgorithms` on every path; keys with private members, keys that cannot be imported and RSA keys under 2048 bits are refused when submitted; stored keys with these problems, or stored values that are not keys, now get `401 invalid_public_key` instead of a `500`; host JWTs are accepted once.

What to do:

- Upgrade the server and the SDK together, or set `requireHostKeyProof: false` until your clients are upgraded.
- If dynamic host registration was enabled, review the hosts and agents created or claimed while it was, and the grants made through `/agent/grant-capability`.
- If your hosts or agents use P-256 or RSA keys, list them in `allowedKeyAlgorithms` (for example `["Ed25519", "P-256", "RSA"]`); they are now refused otherwise.
- Check for duplicate host keys (`SELECT kid, COUNT(*) FROM "agentHost" WHERE kid IS NOT NULL GROUP BY kid HAVING COUNT(*) > 1`). New databases get a unique `kid` column; `migrate` does not add the constraint to an existing table, so add the unique index yourself once duplicates are resolved.
- An approval page must send the same `capabilities` and `ttl` on both proof-of-presence calls. A host that registers itself only through a `host_jwks_url` must now also send `host_public_key`. JWKS URLs on private or `.local` hosts are refused.
