---
"@entro314labs/entro-auth": patch
---

Creating an organization runs `afterCreateOrganization` before `afterAddMember` and `afterCreateTeam`. The creator's membership, and the default team, were announced before the organization they belong to, so an application that mirrors them into its own tables had to make the organization row from the member hook. All three still run after every write, and each sees at least what it saw before.
