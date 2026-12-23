---
"entro-auth": patch
---

The organization plugin's limits and checks now hold in large organizations. Several read their rows with a plain `findMany`, which stops at `advanced.database.defaultFindManyLimit` (100 by default), and then counted or searched that partial list:

- `invitationLimit`, `teams.maximumTeams` and `organizationLimit` above 100 were never reached.
- An owner could not leave, or change their own role, when another owner's membership lay past the first 100 members: the answer was "you cannot leave the organization as the only owner".
- Removing a member took them out of the first 100 teams only, and they stayed a member of the rest.
- Custom roles past the first 100 of an organization granted nothing.
- Lists of teams, team members, a user's teams and invitations stopped at 100 rows.

These now read every row, a page at a time.
