---
"entro-auth": patch
---

Signing out with a bearer token answers 500 when the session could not be looked up, checked or deleted. It answered success while the token went on working.
