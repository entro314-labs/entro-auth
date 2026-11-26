---
"@entro314labs/entro-auth": patch
---

Entro Auth warns at start-up when two-factor holds provider sign-ins to the second step, a social provider is configured, and `/link-social` is in `disabledPaths`. In that configuration an account with two-factor on can never add a provider: one that is not linked yet is refused at sign-in, and linking from the account is the only other way.
