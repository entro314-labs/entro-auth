---
"@entro-auth/i18n": patch
---

The 23 language packs now carry the SAML identity provider's errors: 32 messages, from "Unknown SAML service provider" to the signing-key rotation refusals. A person stopped on the way into an application was shown them in English whatever language the rest of the page was in. Three of its codes (`ACCESS_DENIED`, `EMAIL_NOT_VERIFIED`, `INTERNAL_ERROR`) are shared with other parts of the library and keep the packs' existing wording.
