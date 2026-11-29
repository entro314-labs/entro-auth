---
"@entro314labs/entro-auth-sso": patch
"@entro314labs/entro-auth-i18n": patch
---

Every error the SSO plugin answers to an application's own client carries a code. 37 places gave a message alone (registering, changing, reading and deleting a provider, starting a sign-in), so an application could tell one refusal from another only by its English wording. Each now has a `code` beside the same message and status: `SSO_PROVIDER_NOT_FOUND`, `SSO_PROVIDER_ACCESS_DENIED`, `SSO_PROVIDER_ALREADY_EXISTS`, `OIDC_CLIENT_SECRET_REQUIRED` and 26 more. The eleven a person using the application reads are declared in `SSO_ERROR_CODES` and translated in all 23 languages, with the three a callback sends on as `error=<code>` (`MISSING_USER_INFO`, `SSO_PROFILE_MAPPING_FAILED`, `SSO_USER_RESOLUTION_FAILED`), which a page looks up in the packs itself. The codes that name an option or a request field stay in English. A response body that was `{ message }` is now `{ code, message }`, and with the i18n plugin on the message of a declared code is the general one for that code.
