---
"@entro314labs/entro-auth": patch
"@entro314labs/entro-auth-api-key": patch
"@entro314labs/entro-auth-dbsc": patch
"@entro314labs/entro-auth-i18n": patch
"@entro314labs/entro-auth-sso": patch
---

Every plugin now exports its error codes as `<PLUGIN>_ERROR_CODES` from both its server and its client entry point (CIBA, which has no client entry point, from its server entry), and every client plugin that has codes carries them as `$ERROR_CODES`, so an application or the i18n plugin can import any plugin's codes the same way.

- Newly exported from the server entry: `ADMIN_ERROR_CODES`, `ANONYMOUS_ERROR_CODES`, `CAPTCHA_ERROR_CODES`, `DEVICE_AUTHORIZATION_ERROR_CODES`, `EMAIL_OTP_ERROR_CODES`, `GENERIC_OAUTH_ERROR_CODES`, `HAVE_I_BEEN_PWNED_ERROR_CODES`, `MULTI_SESSION_ERROR_CODES`, `ORGANIZATION_ERROR_CODES` and `PHONE_NUMBER_ERROR_CODES`. `GENERIC_OAUTH_ERROR_CODES` and `HAVE_I_BEEN_PWNED_ERROR_CODES` are also exported from `@entro314labs/entro-auth/client/plugins`, since those plugins have no client plugin.
- The device authorization, DBSC and SSO client plugins carry `$ERROR_CODES` and export their codes (`SSO_ERROR_CODES` and `SAML_ERROR_CODES` from `@entro314labs/entro-auth-sso/client`). The SSO server plugin carries `$ERROR_CODES` too.
- The Sign-In With Ethereum plugin declares the codes it already answered with as `SIWE_ERROR_CODES`, from `plugins/siwe` and the client entry, and `siweClient()` carries them.
- Codes that were answered but not declared are declared with the same message and status: `ORGANIZATION_DELETION_DISABLED` (organization), `FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE` (two-factor) and `RATE_LIMITED` (API key).
- The multi-session plugin's `ERROR_CODES` export still works and is deprecated: import `MULTI_SESSION_ERROR_CODES`.
- The i18n packs translate the SIWE, DBSC and OpsisID codes and the three newly declared ones in all 23 languages, 334 messages a language, which covers every exported code except the agent auth plugin's (its errors carry no `code`). The new translations were machine-translated and not reviewed by native speakers.
