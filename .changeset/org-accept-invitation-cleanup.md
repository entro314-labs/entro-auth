---
"entro-auth": patch
---

When an invitation acceptance fails after the member was added, on a database without transactions, undoing it now removes only the membership and the team memberships that acceptance added. It used to remove every team membership the user had in the organization, including ones from before.
