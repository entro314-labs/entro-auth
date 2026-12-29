---
"@entro-auth/oauth-provider": minor
---

BREAKING: An `oauth_query` sent with a request continues the authorization only when that request signs somebody in. Any other request that carried it, such as `/update-user`, `/change-password`, `/renew-session`, `/organization/set-active` or `/multi-session/set-active`, could answer with the redirect to the next step, or with a code for the client. It now gives its own answer, and the authorization can still be continued.

- A new session that takes the place of the request's own, as after a password change with `revokeOtherSessions`, is not a sign-in. Neither is a session renewed with a password or a code, an impersonation or a switch between signed-in accounts.
- An `oauth_query` that was changed or has expired is still refused with `invalid_signature`, whatever request carries it.

**What to do:** send `oauth_query` with the request that signs the person in; apart from the provider's own `/oauth2/continue` and `/oauth2/consent`, nothing else resumes an authorization. A page that relied on the redirect from another request, such as one where an organization or an account is chosen, calls `authClient.oauth2.continue` with `postLogin: true` or `selected: true` after it. A login page that renewed the session to answer `prompt=login` signs the person in instead.
