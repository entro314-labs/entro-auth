---
"@entro314labs/entro-auth-i18n": patch
"@entro314labs/entro-auth-oauth-provider": patch
---

The i18n plugin lists `better-call` as a peer dependency, and the OAuth provider lists `@standard-schema/spec` as a dependency. Their type declarations name types from those packages, so without the entry a strict install could not resolve them and the affected types (the plugin's hook handler, the issues passed to `onRequestValidationError`) fell back to `any`.
