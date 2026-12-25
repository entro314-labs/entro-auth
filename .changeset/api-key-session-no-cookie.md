---
"@entro-auth/api-key": patch
"entro-auth": patch
---

With `enableSessionForAPIKeys` on, a request authenticated by an API key no longer gets session cookies. Routes that write the request's session back, such as `/update-user` and e-mail verification, answered such a request with a session cookie whose token is the API key itself, and with a cookie cache that kept working after the key was revoked. The session an API key stands for is now marked as one without a row in the session store, and no cookie is written for it.
