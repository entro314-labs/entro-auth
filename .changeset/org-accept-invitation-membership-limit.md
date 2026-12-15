---
"entro-auth": patch
---

Accepting an invitation checks the membership limit again after creating the member, so two acceptances can no longer both take the last place. A refused acceptance removes only the membership and the team memberships it added, and returns the invitation to pending. A `membershipLimit` of `0` is now honoured by acceptance and `addMember` instead of falling back to 100, an invitation is refused for someone who is already a member, and an invitation that lists the same team twice still selects that team.
