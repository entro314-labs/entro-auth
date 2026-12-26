---
"@entro-auth/oauth-provider": minor
---

`oauthIdentityAssertionGrant()` can accept ID-JAGs with `authorization_details` (RFC 9396), which it refused before. Declare the types your APIs understand with `authorizationDetailsTypes`, each with a `validate` function that returns the detail to grant. The access token and the token response carry the granted details, and discovery lists the types. An ID-JAG with an undeclared type, a refused detail, or a location outside its resources fails with `invalid_grant`, however trusted its issuer is. With types declared, an `authorization_details` parameter on the request itself is refused with `invalid_authorization_details`, because it cannot narrow the grant; a server without declared types ignores it, as every server did until now. Nothing changes until you declare types. An extension with a grant of its own that issues details can list their types in `authorizationDetailsTypes` too, so that clients can register them.
