---
"@entro314labs/entro-auth-sso": patch
"@entro314labs/entro-auth-i18n": patch
---

The SSO plugin's errors on registering a provider and verifying a domain are translated. The nine codes it answers with as JSON there (`DOMAIN_VERIFIED`, `IDENTIFIER_TOO_LONG`, `NO_PENDING_VERIFICATION`, `DOMAIN_VERIFICATION_FAILED`, `INVALID_DOMAIN`, `SSO_PROVIDER_CHANGED`, `SSO_PROVIDER_MUTATION_REJECTED`, `SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH`, `SAML_INVALID_SP_METADATA`) are declared as `SSO_ERROR_CODES`, exported from `@entro314labs/entro-auth-sso`, and the i18n packs hold them in all 23 languages. No code or status changed. With the i18n plugin on, the message of these codes is the general one for the code, in English too, where a few said more (the domain that could not be verified). The codes of a rejected SAML response and of a failed user resolution stay as they were: they reach the browser as a redirect, where the application words the message.
