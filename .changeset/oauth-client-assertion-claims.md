---
"@entro-auth/oauth-provider": patch
---

A `private_key_jwt` assertion must now carry both `sub` and `iss`, as the same non-empty string of at most 255 characters, matching any `client_id` sent with it. They are checked before the database or client discovery is asked, so an unverified token can no longer send an arbitrary value there; an assertion with only one of the two claims was accepted before and is now refused with `400 invalid_client`, as RFC 7523 requires both.

An extension's client-authentication strategy is held to the same rule: it must return a non-empty `clientId` that matches a `client_id` in the body.
