# Organization hooks, limits and schema

Sources: `packages/entro-auth/src/plugins/organization/types.ts` (`OrganizationOptions`), `packages/entro-auth/src/plugins/organization/routes/`, `docs/content/docs/plugins/organization.mdx` (Organization Hooks, Options, Schema).

## organizationHooks

Pass them as `organization({ organizationHooks: { ... } })`. Throwing in a `before` hook stops the operation. Throw `APIError` from `@entro314labs/entro-auth/api` to choose the status and message:

```ts
import { APIError } from "@entro314labs/entro-auth/api";
import { organization } from "@entro314labs/entro-auth/plugins";

organization({
  organizationHooks: {
    async beforeAddMember({ user, organization: org }) {
      if (await isBlocked(user.id, org.id)) {
        throw new APIError("FORBIDDEN", { message: "This user cannot join the organization" });
      }
    },
  },
});
```
`isBlocked` stands for your own lookup.

Hooks marked "may return `{ data }`" can change what is written by returning `{ data: { ... } }`.

| Hook | Arguments | May return `{ data }` |
| --- | --- | --- |
| `beforeCreateOrganization` | `organization`, `user` | yes |
| `afterCreateOrganization` | `organization`, `member`, `user` | no |
| `beforeUpdateOrganization` | `organization` (the update), `user`, `member` | yes |
| `afterUpdateOrganization` | `organization` (may be null), `user`, `member` | no |
| `beforeDeleteOrganization` / `afterDeleteOrganization` | `{ organization, user }`, `ctx` | no |
| `beforeAddMember` | `member`, `user`, `organization` | yes |
| `afterAddMember` | `member`, `user`, `organization` | no |
| `beforeRemoveMember` / `afterRemoveMember` | `member`, `user`, `organization` | no |
| `beforeUpdateMemberRole` | `member`, `newRole`, `user`, `organization` | yes (`role`) |
| `afterUpdateMemberRole` | `member`, `previousRole`, `user`, `organization` | no |
| `beforeCreateInvitation` | `invitation`, `inviter`, `organization` | yes (for example `expiresAt`) |
| `afterCreateInvitation` | `invitation`, `inviter`, `organization` | no |
| `beforeAcceptInvitation` | `invitation`, `user`, `organization` | no |
| `afterAcceptInvitation` | `invitation`, `member`, `user`, `organization` | no |
| `beforeRejectInvitation` / `afterRejectInvitation` | `invitation`, `user`, `organization` | no |
| `beforeCancelInvitation` / `afterCancelInvitation` | `invitation`, `cancelledBy`, `organization` | no |
| `beforeCreateTeam` | `team`, `user` (optional), `organization` | yes |
| `afterCreateTeam` | `team`, `user` (optional), `organization` | no |
| `beforeUpdateTeam` | `team`, `updates`, `user`, `organization` | yes |
| `afterUpdateTeam` | `team` (may be null), `user`, `organization` | no |
| `beforeDeleteTeam` / `afterDeleteTeam` | `team`, `user` (optional), `organization` | no |
| `beforeAddTeamMember` | `teamMember`, `team`, `user`, `organization` | yes |
| `afterAddTeamMember` | `teamMember`, `team`, `user`, `organization` | no |
| `beforeRemoveTeamMember` / `afterRemoveTeamMember` | `teamMember`, `team`, `user`, `organization` | no |

Notes:
- Creating an organization also runs `beforeAddMember` / `afterAddMember` for the creator, and, with teams, `beforeCreateTeam` / `afterCreateTeam` for the default team.
- `beforeAddMember` / `afterAddMember` run on organization create (for the creator) and in `auth.api.addMember`, **not** when an invitation is accepted: accepting writes the member directly. To refuse a join by invitation, throw in `beforeAcceptInvitation`. `afterAcceptInvitation` runs after the membership is written.
- `beforeCreateInvitation` runs after the permission, role and limit checks, so returning a different `role` there skips those checks. Prefer refusing over rewriting roles.
- Older examples use separate organization-creation hooks. The 1.8 source has only `organizationHooks`.

## Limits and switches

| Option | Default | Effect / error |
| --- | --- | --- |
| `allowUserToCreateOrganization` | `true` | boolean or `(user) => boolean`. `YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION`. Skipped for server calls with `userId` and no session. |
| `organizationLimit` | unlimited | number, or `(user) => boolean` returning `true` at the limit. `YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS`. |
| `creatorRole` | `"owner"` | Role given to the creator and protected as described in SKILL.md. |
| `membershipLimit` | 100 | number or `(user, organization) => number`. Checked when accepting and in `addMember`. `ORGANIZATION_MEMBERSHIP_LIMIT_REACHED`. |
| `invitationLimit` | 100 | Pending invitations per organization. Number or `({ user, organization, member }, ctx) => number`. `INVITATION_LIMIT_REACHED`. The docs page describes a boolean function; the source type returns a number. |
| `invitationExpiresIn` | 48 hours | Seconds. `resend: true` sets a new expiry. |
| `cancelPendingInvitationsOnReInvite` | `false` | Re-inviting cancels the pending invitation instead of failing. |
| `requireEmailVerificationOnInvitation` | unset | See the Invitations section of SKILL.md. |
| `disableOrganizationDeletion` | `false` | `ORGANIZATION_DELETION_DISABLED` (404). |
| `teams.maximumTeams` | unlimited | number or `({ organizationId, session }, ctx) => number`. `YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS`. |
| `teams.maximumMembersPerTeam` | unlimited | number or `({ teamId, session, organizationId }) => number`. `TEAM_MEMBER_LIMIT_REACHED`. |
| `teams.allowRemovingAllTeams` | `false` | When not `true`, removing the last team fails with `UNABLE_TO_REMOVE_LAST_TEAM`. |
| `teams.defaultTeam` | enabled | `{ enabled: false }` or `customCreateDefaultTeam(organization, ctx)`. |
| `dynamicAccessControl.maximumRolesPerOrganization` | unlimited | `TOO_MANY_ROLES`. |

## Schema customization

`schema` accepts `organization`, `member`, `invitation`, `team`, `teamMember` and `organizationRole`, each with `modelName` and `fields` (renames). All but `teamMember` also take `additionalFields`. `schema.session.fields` renames `activeOrganizationId` and `activeTeamId`.

```ts
organization({
  schema: {
    organization: {
      modelName: "workspace",
      additionalFields: { plan: { type: "string", input: true, required: false } },
    },
  },
});
```

Additional fields are accepted and returned by the matching endpoints (for example `create` accepts `plan`). On the client, infer them:

```ts
import { createAuthClient } from "@entro314labs/entro-auth/client";
import { inferOrgAdditionalFields, organizationClient } from "@entro314labs/entro-auth/client/plugins";
import type { auth } from "./auth";

export const authClient = createAuthClient({
  plugins: [organizationClient({ schema: inferOrgAdditionalFields<typeof auth>() })],
});
```

Run `migrate` or `generate` after every schema change.
