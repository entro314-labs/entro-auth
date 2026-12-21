---
"@entro-auth/opsisid": patch
---

OpsisID ID tokens signed with `Ed25519`, the fully-specified name RFC 9864 gives EdDSA over Ed25519, are now accepted when OpsisID's discovery document advertises it, and `algorithms` accepts `Ed25519`. `OPSISID_ID_TOKEN_ALGORITHMS` is now Entro Auth's shared allow-list, `ASYMMETRIC_SIGNING_ALGORITHMS`, which includes it.
