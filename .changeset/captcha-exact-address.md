---
"@entro314labs/entro-auth": patch
---

The captcha plugin sends the visitor's own address to the provider. It sent the address the rate limit uses, which for an IPv6 visitor is their /64 network, so a provider that compares `remoteip` with the address that solved the challenge refused IPv6 visitors. IPv4 visitors are unaffected.
