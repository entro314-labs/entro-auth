---
"entro-auth": patch
"@entro-auth/core": patch
---

Adding a new secret to `secrets` (or `ENTRO_AUTH_SECRETS`) no longer signs everyone out. The session cookie, the marker of a session that is not to be remembered and the cookie cache are accepted when any configured secret signed them, and are signed again with the newest one the next time the session is read, for no longer than they had left. Signing out ends such a session too. A secret you remove stops being accepted, and an app with a single `secret` works as before.

An earlier secret used to decrypt only; now it also vouches for cookies for as long as it is configured, whether in `secrets` or as `secret`, `ENTRO_AUTH_SECRET` or `AUTH_SECRET` beside it. Remove one that may have leaked instead of keeping it.

Plugins and hooks can read their own signed cookies the same way, with `getSignedCookie(ctx, name)` from `entro-auth/cookies`.
