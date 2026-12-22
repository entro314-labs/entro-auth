---
"@entro-auth/agent": patch
---

Discovery no longer follows a redirect to another origin, and refuses plain http except on loopback hosts: a provider whose well-known document redirects elsewhere could have had another server's name, key set and capability locations cached as its own. Redirects within the origin are followed up to three times. A document's `jwks_uri` must be https on the origin it was fetched from, and a capability `location`, where the SDK sends an agent JWT and arguments, must be https without credentials (another service is allowed: the provider names it, and the JWT sent there is bound to it); anything else is refused with `untrusted_discovery`.
