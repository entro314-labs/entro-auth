---
"@entro-auth/oauth-provider": minor
---

`oauthIdentityAssertionGrant()` now accepts ID-JAGs an identity provider bound to a client's DPoP key (`cnf.jkt`), which it refused before. The client presents one with the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`, exported as `JWT_DPOP_GRANT_TYPE`, and a DPoP proof of that key, and the access token is bound to the same key. Without the proof, or with another key's, the request fails with `invalid_grant` and the ID-JAG can be presented again. Clients must be registered for the grant, which discovery now lists. ID-JAGs without `cnf` work as before.
