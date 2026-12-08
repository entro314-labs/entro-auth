---
"@entro314labs/entro-auth-core": patch
---

`rsa.importKey` from `@entro314labs/entro-auth-core/utils/rsa` imports a JWK marked `ext: false` as a non-extractable key; before, every imported key was extractable.
