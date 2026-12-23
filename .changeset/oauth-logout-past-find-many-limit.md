---
"@entro-auth/oauth-provider": patch
---

Signing out now revokes every OAuth access token of the session, and every refresh token without `offline_access`, however many there are. They were read with a plain `findMany`, which stops at 100 rows: a session with more unrevoked tokens than that left the rest valid after sign-out. The tokens are read page by page and revoked in batches, and so are the clients told of the logout.
