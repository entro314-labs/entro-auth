---
"@entro-auth/sso": minor
---

An OpenID Connect provider's client secret can now be encrypted at rest. Set the new `storeClientSecret` option to `"encrypted"` to use a key derived from your Entro Auth secret, or pass `encrypt` and `decrypt` functions to use your own key management. The secret was always stored as given, inside the `oidcConfig` column, so a copy of the database held every customer's identity provider secret.

Secrets already stored keep working, and updating a provider's OIDC configuration stores its secret the way the option is set. The new server-only `auth.api.migrateSSOClientSecrets` stores the existing ones again without touching each provider: it works through the providers a page at a time and reports those it could not migrate. The default stays `"plain"`. `provisionUser` and `organizationProvisioning.getRole` receive providers as before.
