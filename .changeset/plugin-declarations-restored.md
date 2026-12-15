---
"entro-auth": patch
"@entro-auth/agent-auth": patch
"@entro-auth/ciba": patch
"@entro-auth/cimd": patch
"@entro-auth/expo": patch
"@entro-auth/i18n": patch
"@entro-auth/oauth-provider": patch
---

The plugins' types are back: in 1.10.1 the published declarations typed `bearer`, `jwt`, `emailOTP`, `twoFactor`, `admin` and the other plugins as the bare `EntroAuthPlugin`, so `auth.api` lost their endpoints and applications failed to type-check. The code is unchanged; upgrade from 1.10.1 to 1.10.2.
