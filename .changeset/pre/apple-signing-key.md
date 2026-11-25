---
"@entro314labs/entro-auth-core": minor
"@entro314labs/entro-auth": minor
---

The Apple provider signs its own client secret. Pass `signingKey: { teamId, keyId, privateKey }` (the contents of the `.p8` file) in place of `clientSecret`, and the secret Apple asks for is signed when a token request needs one, reused for a day, and signed again before it ends. An application no longer has to sign the JWT itself with `jose`, or replace it before Apple's six-month limit. A `clientSecret` passed in is still sent as it is.
