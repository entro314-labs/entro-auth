---
"@entro-auth/sso": patch
---

An OpenID Connect sign-in whose UserInfo request fails outright, by timing out or losing the connection, now sends the person to the error page with `error=invalid_provider`, as a failed token request already did. The callback answered with a server error instead.
