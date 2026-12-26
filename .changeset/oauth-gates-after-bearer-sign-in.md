---
"@entro-auth/oauth-provider": patch
---

The sign-up and post-login gates see the person who just signed in when the sign-in request carried a bearer token of another session. The headers they were given still had that token, so a gate that read the session from them decided for the wrong person.
