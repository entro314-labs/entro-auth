---
"@entro-auth/oauth-provider": minor
---

BREAKING: An `oauth_query` sent with a request continues the authorization only when that request signs somebody in. Any other request that carried it, such as `/update-user`, `/change-password`, `/renew-session` or `/organization/set-active`, could answer with the redirect to the next step, or with a code for the client. It now gives its own answer, and the authorization can still be continued.

- A new session that takes the place of the request's own, as after a password change with `revokeOtherSessions`, is not a sign-in. Neither is a session renewed with a password or a code, nor an impersonation.
- A session that was made elsewhere and is handed to the browser, as `/one-time-token/verify` does, is a sign-in only for a browser that holds no session cookie. With one, even of a session that has ended, the request gets its own answer. A client that asked for `prompt=login` is then sent back to the login page: sign the person in there with a method that makes its session in the request.
- A switch between signed-in accounts (`/multi-session/set-active`) is not a sign-in while the browser holds a session cookie. When only the cookies of its other accounts are left, the switch gives the browser a session and still continues the authorization, as before.
- An `oauth_query` that was changed or has expired is still refused with `invalid_signature`, whatever request carries it.

**What to do:** send `oauth_query` with the request that signs the person in. A page that relied on the redirect from another request calls `authClient.oauth2.continue` after it: with `postLogin: true` or `selected: true` where an organization or an account is chosen, and with `created: true` on a registration page, the only one that answers `prompt=create`. A login page that renewed the session to answer `prompt=login` or `max_age=0` signs the person in instead. A provider's callback, and the cookie the provider keeps for a held request, continue an authorization as they did.
