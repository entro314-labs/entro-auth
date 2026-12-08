---
"@entro314labs/entro-auth-passkey": patch
---

`passkey({ registration: { algorithms } })` now refuses, when the plugin is created, a list that is empty, repeats an algorithm, names one SimpleWebAuthn cannot verify, or names ML-DSA on a runtime without it, instead of storing passkeys that can never sign in. ES384 (`-35`) is accepted.
