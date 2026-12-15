---
"entro-auth": minor
---

The organization plugin has a new server-only `auth.api.checkMemberPermission({ userId, organizationId, permissions })` that checks a member's permissions without their session, for example for an API key or a background job. It includes dynamic roles, returns `success: false` for a user who isn't a member, and has no HTTP route. It answers for whichever `userId` it is given, so pass one from data you trust.
