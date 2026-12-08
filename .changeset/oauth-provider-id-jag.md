---
"@entro314labs/entro-auth-oauth-provider": minor
---

The OAuth provider can issue and accept Identity Assertion JWT Authorization Grants (ID-JAGs), the grant behind MCP's Enterprise-Managed Authorization and Cross-App Access, so an enterprise identity provider can decide which apps a signed-in user's client gets access tokens for, without a browser redirect.

- Issuing: `oauthTokenExchange({ idJag: { audiences } })` trades an ID token the provider issued to a confidential client for a short-lived ID-JAG (`typ: oauth-id-jag+jwt`, five minutes by default, signed with the JWT plugin's keys) through token exchange with `requested_token_type=urn:ietf:params:oauth:token-type:id-jag`. `allowIssuance` approves or denies per client, user, audience, resource and scope, and `clientIds` maps each client to its ID at the target authorization server. Discovery lists the token type in `identity_chaining_requested_token_types_supported`.
- Accepting: `oauthIdentityAssertionGrant({ trustedIssuers })` serves the JWT bearer grant (`urn:ietf:params:oauth:grant-type:jwt-bearer`) for ID-JAGs only. It checks the issuer, signature, `typ`, `aud`, lifetime, single use of `jti` and that `client_id` is the authenticated client, finds the user through the account linked to the issuer, or by verified email with `trustEmail`, and issues an access token without a refresh token. Discovery lists the grant type and `authorization_grant_profiles_supported`.

Both are off by default. `OAuthTokenResponse.token_type` can now be `"N_A"`.
