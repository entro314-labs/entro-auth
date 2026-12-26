---
"@entro-auth/oauth-provider": patch
---

`issueAuthorizationCode` gives the sign-up and post-login gates, `beforeAuthorization` and `authenticationContext.resolve` headers of the session the code is issued for. They were given the request's own, which name another session, or none, when your endpoint has just signed the person in.
