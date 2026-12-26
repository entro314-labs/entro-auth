---
"entro-auth": minor
---

BREAKING: When the session store fails and the server cannot tell whether a bearer token's session is live, the request answers 500. Two kinds of request are affected:

- Signing out with a bearer token, when the session could not be looked up, checked by a plugin or deleted. It answered success while the token went on working.
- Any request with a bearer token beside the cookie of another session, on every endpoint, when the token's session could not be looked up or checked by a plugin.

No session is ended in the store and no cookie is set, so the request can be sent again as it was. Signing out with a session cookie still clears the browser's cookies and answers success.

**What to do:** in a client that sends a bearer token, retry a request that answers 500. Treat a sign-out as done only when its answer is a success, and keep the token until then.
