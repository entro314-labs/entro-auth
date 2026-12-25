---
"@entro-auth/oauth-provider": minor
---

A client can now ask for an ID-JAG with `authorization_details` (RFC 9396), structured permissions beyond scopes. Declare the types you accept for each target with `authorizationDetailsTypes` on an entry of `oauthTokenExchange({ idJag: { audiences } })`, each with a `validate` function that returns the detail to grant. The granted details are in the ID-JAG and in the response, and `allowIssuance` receives them. An undeclared type, a refused detail, or a location outside the target's `resources` fails the whole request with `invalid_authorization_details`. Without declared types, the parameter is refused as before.
