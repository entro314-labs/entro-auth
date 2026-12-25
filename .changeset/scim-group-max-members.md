---
"@entro-auth/scim": minor
---

You can now choose how many members a SCIM Group may hold. Set `groups.maxMembers` in `scim()` when your directory has Groups of more than 1,000 members, which stays the default. To let one PATCH add more than 4,000 members, raise `patch.maxTargets` as well. When a Group is refused for its size, the server log now names the option to raise.
