# @entro314labs/entro-auth-opsisid

[OpsisID](https://opsisid.com) for Entro Auth: sign in with an EU eID, and verify a signed-in user's identity, through OpsisID's OpenID Connect provider.

- `opsisidSignIn()`: a Generic OAuth provider for signing in with an eID.
- `opsisid()`: verifies a signed-in user, stores the result, and takes OpsisID's webhook for decisions made later.
- `opsisidClient()`: `authClient.opsisid.verify()` and `authClient.opsisid.verifications()`.

Documentation: [OpsisID plugin](https://github.com/entro314-labs/entro-auth/blob/main/docs/content/docs/plugins/opsisid.mdx).
