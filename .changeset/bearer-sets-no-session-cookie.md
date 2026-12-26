---
"entro-auth": minor
"@entro-auth/core": minor
"@entro-auth/oauth-provider": minor
---

BREAKING: A request that brings its session as a bearer token no longer gets that session in a cookie. When the session is refreshed, changed (`updateUser`, switching the active organization) given a new token, or replaced by a password change that revokes the other sessions, the response carries it in the `set-auth-token` header only. Before, such a request was handed a cookie as well, and a session signed in without "remember me" got one that lasts 7 days at its first read.

- Whatever starts or switches to another session sets both the cookie and the header, as before: a sign-in, impersonating a user, `multiSession.setActive`.
- Stopping an impersonation with a bearer token gives the administrator's session back in the header only. It used to replace the session cookie as well.
- A request that also carries the cookie of the same session has it refreshed, as before.
- The cookies of another session are left as they are. Signing out ends the bearer token's session and no other; with the multi-session plugin it used to end every session of the browser.
- A bearer token whose session has ended, or that never was one, does not count beside a session cookie. The request is answered as the cookie's, and signing out ends the cookie's session. It used to be answered as signed out. If the token cannot be looked up because the session store fails, the request answers 500 and leaves both sessions as they are.

Impersonating a user is the one place where a bearer token's session is still written to a cookie on purpose. The signed `admin_session` cookie holds the administrator's session while the impersonation lasts, because it is the only way back to it for `stopImpersonating`.

The account cookie (`account.storeAccountCookie`) is still kept up for such a request, since it holds the provider's tokens and not the session. Beside the cookie of another session it is left as it is, and gets new provider tokens only if it holds the account they were refreshed for.

**What to do:** in a client that sends a bearer token, store the value of `set-auth-token` from every response that has it, not only from the sign-in. If a browser client sent a bearer token once and counted on the cookie from then on, let it sign in with cookies, or send the token with each request. If a server forwards a person's cookies and adds a bearer token of its own, stop forwarding the cookies where it means to act as itself: once its token no longer stands for a live session, the request acts as the person the cookies belong to, where it used to fail.
