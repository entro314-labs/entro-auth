---
"@entro-auth/core": minor
"entro-auth": minor
"@entro-auth/sso": patch
---

Server-side requests to an OAuth or OpenID provider now stop after 10 seconds by default. Before, they had no limit, so a provider that accepted the connection and never answered held the sign-in open indefinitely. This covers the code exchange, token refresh, client credentials, pushed authorization requests, profile and userinfo requests, signing-key fetches and remote token introspection, for social providers and generic OAuth, and the SSO plugin's OIDC token and userinfo requests.

**If your provider can take longer than 10 seconds, sign-ins and refreshes through it will now fail.** Raise the limit with the new `timeout` option, in milliseconds (`0` for no limit), on that social provider or generic OAuth provider:

```ts
socialProviders: {
  microsoft: { clientId, clientSecret, timeout: 30_000 },
}
```

`timeout` applies to the code exchange, token refresh, client credentials, pushed authorization requests and profile requests, and to the token checks Facebook and LINE make. Signing-key fetches always use 10 seconds.
