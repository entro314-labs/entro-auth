---
"entro-auth": patch
---

`POST /organization/leave` now runs the `beforeRemoveMember` and `afterRemoveMember` hooks. Leaving deletes the membership but skipped both, so a rule in `beforeRemoveMember` that refuses a removal could be got around by leaving, and work done in `afterRemoveMember`, such as freeing a seat, did not happen for someone who left.

A `beforeRemoveMember` that throws now refuses the leave and keeps the membership.
