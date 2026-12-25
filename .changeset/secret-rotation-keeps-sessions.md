---
"entro-auth": patch
"@entro-auth/core": patch
---

Adding a new secret to `secrets` (or `ENTRO_AUTH_SECRETS`) no longer signs everyone out. The session cookie, the marker of a session that is not to be remembered and the cookie cache are accepted when any configured secret signed them, and are signed again with the newest one the next time the session is read, for no longer than they had left. Where a database or secondary storage keeps the sessions, it has to confirm the session first. An app without a database keeps the provider's account too, and a bearer client gets its new token in `set-auth-token`. Signing out ends such a session as well. A secret you remove stops being accepted, and an app with a single `secret` works as before.

**An earlier secret now vouches for cookies.** It used to decrypt only. This holds for as long as it is configured, in `secrets` or as `secret`, `ENTRO_AUTH_SECRET` or `AUTH_SECRET` beside it, so a secret that has leaked has to be removed, not kept for decryption. One shorter than 32 characters is named in a warning at startup.

**After a leak, a stateless app has more to do.** Without a database or secondary storage, removing a secret does not revoke a cookie that was already signed again with the newer one. Also replace the newest secret, or wait out the session lifetime (`session.expiresIn`).

Plugins and hooks can read their own signed cookies the same way, with `getSignedCookie(ctx, name)` from `entro-auth/cookies`.
