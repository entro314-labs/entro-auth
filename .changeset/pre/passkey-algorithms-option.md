---
"@entro314labs/entro-auth-passkey": minor
---

The passkey plugin takes `registration.algorithms`, the WebAuthn algorithm identifiers offered for a new passkey, most preferred first; a passkey made with any other is refused. Left unset, ML-DSA-44 (`-48`), a post-quantum signature, is offered first where the server runtime can verify it (Node.js 24.7.0 or later, Deno 2.8.2 or later), as since SimpleWebAuthn 14. Set `[-8, -7, -257]` to keep to the classical algorithms when sign-in may run on a runtime without ML-DSA.
