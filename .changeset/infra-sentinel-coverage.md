---
"@entro-auth/infra": minor
---

`sentinel()` checks Google One Tap, single sign-on (OpenID Connect and SAML, from `@entro-auth/sso`) and wallet sign-ins. They are checked like the other provider sign-ins: before the user is created or before the session is created, with the provider's address. A wallet has no address, so its check carries the one the request gave, or none. A blocked single sign-on redirects to the sign-in's `errorCallbackURL` or `callbackURL` with `error=SENTINEL_BLOCKED`; a blocked One Tap or wallet sign-in answers `403`.
