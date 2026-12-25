---
"@entro-auth/oauth-provider": minor
---

BREAKING: `oauthTokenExchange({ idJag })` binds an ID-JAG to the client's DPoP key when the request carries a DPoP proof. The proof was ignored before. The ID-JAG now has the key's thumbprint in `cnf.jkt`, so the target authorization server accepts it only with a DPoP proof of the same key, and refuses it if it does not support bound ID-JAGs. A request whose proof is invalid or was already used is refused with `invalid_dpop_proof`, and the server logs why. `allowIssuance` receives the key as `confirmation`. Requests without a `DPoP` header get the same ID-JAG as before.

**What to do:** nothing, if your clients send no `DPoP` header when they request an ID-JAG. If they do, which includes every client that uses `createDpopFetch` for it or exchanges a DPoP-bound refresh token, present the ID-JAG with a proof of the same key. A target that runs `oauthIdentityAssertionGrant()` from this release takes it with the grant the client already uses. Another target may need the grant `urn:ietf:params:oauth:grant-type:jwt-dpop`, with the client registered for it. If the target does not support bound ID-JAGs, exchange an ID token without a `DPoP` header.
