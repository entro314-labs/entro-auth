---
"@entro314labs/entro-auth-passkey": minor
---

The passkey plugin can tell the browser where to offer a passkey first: `registration.hints` and `authentication.hints` on the server, and `hints` on the client's `addPasskey` and `signIn.passkey` for one call. With `["client-device"]` a desktop browser offers the device's own fingerprint reader before a phone or a security key. A hint orders the choices and removes none.
