---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": patch
"@entro314labs/entro-auth-i18n": patch
---

A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.
