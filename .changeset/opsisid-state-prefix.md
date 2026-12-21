---
"@entro-auth/opsisid": patch
---

`opsisid()` takes a `statePrefix`, so several apps can share one OpsisID workspace. A workspace registers only a few redirect URIs; with `redirectURI` set to a shared address and a prefix per app, each verification's `state` is `<statePrefix>.<random>`, and the shared address reads the prefix and sends the browser on to that app's own `/opsisid/callback`.
