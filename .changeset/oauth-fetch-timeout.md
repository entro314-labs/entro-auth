---
"@entro-auth/core": minor
---

Server-side requests to an OAuth or OpenID provider now stop after 10 seconds by default; before, they had no limit, so a provider that accepted the connection and never answered held the sign-in open indefinitely. This covers the code exchange, token refresh, client credentials, pushed authorization requests, signing-key fetches and remote token introspection, for social providers and generic OAuth. The SSO plugin's OIDC requests are not covered yet.

**If your provider can take longer than 10 seconds, sign-ins and refreshes through it will now fail.** Raise the limit with the new `timeout` option on that social provider (milliseconds; `0` for no limit):

```ts
socialProviders: {
  microsoft: { clientId, clientSecret, timeout: 30_000 },
}
```

`timeout` applies to the code exchange, token refresh, client credentials and pushed authorization requests. Signing-key fetches always use 10 seconds.
