---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-passkey": patch
---

Turning two-factor on or off no longer ends what was issued in the session. `twoFactor.enable` when it takes effect at once, the first authenticator or sent code that finishes a setup, a passkey that finishes one, and `twoFactor.disable` now renew the session that asked: a new token, the same id and expiry. Before, they ended it and started another, which cut off OAuth access tokens issued in it. `session.update` database hooks fire there now in place of `session.create` and `session.delete`, and the session keeps its expiry. `renewSessionAfterChange` is exported from the two-factor plugin for plugins that change an account's second step.
