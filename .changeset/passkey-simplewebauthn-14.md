---
"@entro314labs/entro-auth-passkey": patch
---

The passkey plugin moves to `@simplewebauthn/server` 14. Its transport type is now `AuthenticatorTransport` (`"ble" | "hybrid" | "internal" | "nfc" | "usb"`); a client using `@simplewebauthn/browser` should move to 14 with it.
