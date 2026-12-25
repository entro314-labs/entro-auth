---
"@entro-auth/sso": patch
---

With `domainVerification` on, sign-in by e-mail address or domain now goes through the verified provider for that domain when an unverified provider names the same domain. The lookup took the first provider it found and then refused it as unverified, so anyone allowed to register a provider could block single sign-on for a domain they do not own by registering it first. When no provider for the domain is verified, the answer is still `SSO_DOMAIN_NOT_VERIFIED`.
