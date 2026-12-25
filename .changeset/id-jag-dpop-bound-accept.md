---
"@entro-auth/oauth-provider": minor
---

`oauthIdentityAssertionGrant()` now accepts ID-JAGs an identity provider bound to a client's DPoP key (`cnf.jkt`), which it refused before. The client presents one with the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`, exported as `JWT_DPOP_GRANT_TYPE`, and a DPoP proof of that key, and the access token is bound to the same key. The JWT bearer grant takes one too, with the same proof, so clients that send it that way work as well; the draft would have it refused there. Without the proof, or with another key's, the request fails with `invalid_grant`, the server logs why, and the ID-JAG can be presented again. A client can use only the grants it is registered for, and discovery now lists the new one. ID-JAGs without `cnf` work as before.
