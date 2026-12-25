---
"@entro-auth/oauth-provider": minor
---

Public clients, such as desktop apps, can redeem DPoP-bound ID-JAGs without client authentication when you allow it. Set `publicClients: "dpop-bound"` on an entry of `oauthIdentityAssertionGrant({ trustedIssuers })`, and register the client with `token_endpoint_auth_method: "none"` for the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`. The proof of the ID-JAG's key then takes the place of a secret, and the client still gets only what it is registered for. It is off by default. Confidential clients, and every request with the JWT bearer grant, must still authenticate.
