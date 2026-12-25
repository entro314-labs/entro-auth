---
"@entro-auth/oauth-provider": patch
---

An ID-JAG request that names this server's own issuer as the `audience` is now refused with `invalid_target`, even where `idJag.audiences` lists it, and the misconfiguration is logged. An assertion a server makes out to itself could be handed back to it as if a trusted issuer had made it.
