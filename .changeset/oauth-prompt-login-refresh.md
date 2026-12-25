---
"@entro-auth/oauth-provider": patch
---

An authorization request with `prompt=login` now always shows the login page. When the browser's session was due for a refresh (`session.updateAge`) or was given a new token, the session cookie was set again, which was taken for a new sign-in: the request went on with the account already signed in, and the person was never asked to sign in again. Only a sign-in made since the request, which creates a new session, answers `prompt=login` now.
