---
"entro-auth": patch
---

Verifying a magic link or email OTP no longer fails with a server error when another verification for the same unverified user finishes at the same moment. A single-use marker that its holder has already released is taken over instead of reported as a failure, and when an insert fails for another reason, the original database error is reported.
