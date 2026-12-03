---
"@entro314labs/entro-auth": patch
---

Sending a phone number or email OTP no longer fails with `Model "verification" not found in schema` when verification values are kept only in secondary storage. It failed with an adapter that looks a model up to choose the shape of an id; none of the adapters shipped here does, so this concerns an adapter of your own or a community one.
