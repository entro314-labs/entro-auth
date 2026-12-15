---
"entro-auth": patch
---

`getFullOrganization` without `membersLimit` now returns up to `membershipLimit` members (100 by default), as documented. It used to stop at the database adapter's page size, so raising `membershipLimit` did not show more members. A `membersLimit` above `membershipLimit` no longer fails with "User not found for member", and `membersLimit: 0` returns no members. An app that raised `advanced.database.defaultFindManyLimit` above 100 without setting `membershipLimit` now gets 100 members here, not the page size; set `membershipLimit` or pass `membersLimit` for more.
