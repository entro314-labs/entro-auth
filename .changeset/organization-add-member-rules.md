---
"entro-auth": patch
---

`addMember` in the organization plugin holds the member limit and its hook more tightly. The limit is counted again after the member is written, so two requests for the last place can no longer both get it; the one that takes the organization over the limit is removed and refused. What `beforeAddMember` returns can no longer change which organization or user the member belongs to, a role it returns is normalized, the hook is not handed `teamId`, and required additional fields may come from the hook where the request leaves them out; a member that still lacks one is refused with `VALIDATION_ERROR`.

A role list is stored without repeats: `"admin, member, admin"` is stored as `"admin,member"`. A required additional field that has a `defaultValue` may be left out of a request.
