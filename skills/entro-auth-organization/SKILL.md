---
name: entro-auth-organization
description: Add, configure and debug multi-tenant organizations in an app that uses Entro Auth (@entro314labs/entro-auth). Covers the organization plugin on server and client, its schema, creating organizations, the active organization and active team in the session, members and the creator role, invitations (sendInvitationEmail, accepting, expiry, email verification), teams, custom roles with createAccessControl, hasPermission and checkRolePermission, dynamic roles stored per organization, organization hooks and limits, and how it sits next to the admin plugin. Use when the user mentions organizations, workspaces, tenants, members, invitations, teams, org roles or permissions, activeOrganizationId, or organizationClient with Entro Auth.
---

# Entro Auth: organizations

Source of truth: `docs/content/docs/plugins/organization.mdx`, the plugin at `packages/entro-auth/src/plugins/organization/` and the access-control helpers at `packages/entro-auth/src/plugins/access/` in the Entro Auth repository. For an installed app, read the types shipped in `node_modules/@entro314labs/entro-auth`; this skill describes `1.8`. Where the docs page and the source disagree, this skill follows the source and says so.

Longer material:
- [references/access-control.md](references/access-control.md): default roles, custom roles, permission checks, dynamic roles.
- [references/hooks-and-limits.md](references/hooks-and-limits.md): every `organizationHooks` entry, limits, schema customization.

## Setup

1. Server plugin:
   ```ts
   import { entroAuth } from "@entro314labs/entro-auth";
   import { organization } from "@entro314labs/entro-auth/plugins";

   export const auth = entroAuth({
     plugins: [
       organization({
         async sendInvitationEmail(data) {
           const url = `https://example.com/accept-invitation/${data.id}`;
           await sendInviteEmail({ to: data.email, org: data.organization.name, url });
         },
       }),
     ],
   });
   ```
   The mailer call stands for your own email code.
2. Schema. Run `npx @entro314labs/entro-auth-cli@latest migrate` (built-in Kysely adapter) or `generate` (Drizzle and others). The plugin adds:
   - tables `organization` (`slug` unique), `member` and `invitation`;
   - `session.activeOrganizationId` and `session.activeTeamId`;
   - with `teams.enabled`: tables `team` and `teamMember`, and `invitation.teamId`;
   - with `dynamicAccessControl.enabled`: table `organizationRole`.

   Turning on teams or dynamic roles later means migrating again.
3. Client plugin. Mirror the server's `ac`, `roles`, `teams` and `dynamicAccessControl`, or the client types and `checkRolePermission` drift from the server:
   ```ts
   import { createAuthClient } from "@entro314labs/entro-auth/client";
   import { organizationClient } from "@entro314labs/entro-auth/client/plugins";

   export const authClient = createAuthClient({
     plugins: [organizationClient()],
   });
   ```
4. Check: `authClient.organization.create({ name, slug })` as a signed-in user returns the organization with `members` holding one member whose role is `owner`, and the session's `activeOrganizationId` is now that organization.

## Creating organizations
- Client: `authClient.organization.create({ name, slug, logo, metadata, keepCurrentActiveOrganization })`. Server: `auth.api.createOrganization({ headers, body })`.
- The creator becomes a member with `creatorRole` (default `"owner"`). Unless `keepCurrentActiveOrganization: true`, the new organization becomes the active one.
- A taken slug fails with `ORGANIZATION_ALREADY_EXISTS`. To ask first, call `checkSlug({ slug })`; it fails with `ORGANIZATION_SLUG_ALREADY_TAKEN` when taken.
- On behalf of another user: call `auth.api.createOrganization` on the server **without** headers and with `body.userId`. With session headers, `userId` is ignored. A call without a session skips `allowUserToCreateOrganization`, but `organizationLimit` still applies.
- `allowUserToCreateOrganization` (boolean or `(user) => boolean`) refuses with `YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION`. `organizationLimit` refuses with `YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS`. As a function, it returns `true` when the user is **at** the limit.
- `update({ data, organizationId })` needs `organization: ["update"]`. `delete({ organizationId })` needs `organization: ["delete"]` (only `owner` by default). `disableOrganizationDeletion: true` makes delete fail with `ORGANIZATION_DELETION_DISABLED`.

## Active organization and active team
- A new session starts with no active organization (`activeOrganizationId` is null). To pick one at sign-in, set it in a `databaseHooks.session.create.before` hook.
- `authClient.organization.setActive({ organizationId })` or `({ organizationSlug })`. Pass `organizationId: null` to clear it. A user who is not a member gets `USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION`, and the active organization is cleared.
- Most endpoints take an optional `organizationId` and fall back to the active one. With neither, they fail with `NO_ACTIVE_ORGANIZATION` or `ORGANIZATION_NOT_FOUND`. On the server, pass `organizationId` explicitly instead of relying on the session.
- Reactive hooks: `useListOrganizations()` and `useActiveOrganization()` (members and invitations included). `useActiveOrganization` refetches after any organization call made through the same client; `useListOrganizations` only after create, update and delete, so refetch it yourself after accepting an invitation or leaving.
- `getOrganization` returns only the organization fields; `getFullOrganization` adds members (up to `membersLimit`, default `membershipLimit`), invitations and, with teams, teams.
- `setActiveTeam({ teamId })` needs the team to be in the active organization; `teamId: null` clears it.
- The active organization lives in the session row. Tabs share it. For a per-tab workspace, keep the ID on the client and pass `organizationId` on every call.

## Members and the creator role
- `listMembers({ query: { organizationId, limit, offset, sortBy, sortDirection, filterField, filterOperator, filterValue } })`. GET endpoints take their input under `query` on the client.
- `getActiveMember()` and `getActiveMemberRole()` read the caller's member row in the active organization.
- `updateMemberRole({ memberId, role })` needs `member: ["update"]`. Only a holder of the creator role may give or take away that role. The last owner cannot drop it (`YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER`).
- `removeMember({ memberIdOrEmail })` needs `member: ["delete"]`. `leave({ organizationId })` removes the caller; the only owner gets `YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER`.
- `auth.api.addMember({ body: { userId, role, organizationId, teamId } })` adds without an invitation. It is server-only: the endpoint has no HTTP path, so the client cannot call it.
- A member can hold several roles. They are stored comma-separated (`"admin,sale"`) and accepted as a string or an array. Role names that are neither built in, in `roles`, nor (with dynamic roles) in `organizationRole` fail with `ROLE_NOT_FOUND`.
- `membershipLimit` (default 100, number or `(user, organization) => number`) is checked when an invitation is accepted and in `addMember`: `ORGANIZATION_MEMBERSHIP_LIMIT_REACHED`.

## Invitations
1. Configure `sendInvitationEmail(data, request)`. `data` has `id`, `email`, `role`, `organization`, `invitation` and `inviter` (the member plus `user`). Entro Auth does not build the link; put `data.id` in a URL of your app. Without `sendInvitationEmail`, invitations are still created but nothing is sent.
2. Invite: `authClient.organization.inviteMember({ email, role, organizationId, resend, teamId })`. It needs `invitation: ["create"]` and fails with:
   - `YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION` without the permission;
   - `YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE` when someone without the creator role invites an `owner`;
   - `USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION`;
   - `USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION` unless `resend: true` (resends the same invitation and extends its expiry) or `cancelPendingInvitationsOnReInvite: true` (cancels the old one, creates a new one);
   - `INVITATION_LIMIT_REACHED` when the organization's pending invitations reach `invitationLimit` (default 100).
3. Accept on your page, **after** the user signs in: `authClient.organization.acceptInvitation({ invitationId })`. It returns `{ invitation, member }` and makes that organization active. With teams, it adds the member to the invited teams, and with exactly one team, sets it active.
4. Other calls: `getInvitation({ query: { id } })` to show who invited them, `rejectInvitation({ invitationId })`, `cancelInvitation({ invitationId })` (inviter side, needs `invitation: ["cancel"]`), `listInvitations({ query: { organizationId } })` (needs `invitation: ["create"]`, otherwise 403 `YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS`), `listUserInvitations()` for the signed-in user.

Checks on accept, reject and get:
- The session email must equal the invitation email, case-insensitive: `YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION` (403).
- Expiry: `invitationExpiresIn` in **seconds**, default 48 hours. An expired, accepted, rejected or canceled invitation answers `INVITATION_NOT_FOUND` (400); there is no separate "expired" code. Show "this invitation is no longer valid" and offer a resend.
- Email verification: `requireEmailVerificationOnInvitation: true` requires `emailVerified` (`EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION`). Left unset, it is still required when invitation IDs are predictable (`advanced.database.generateId` set to `"serial"`, `false` or a custom generator). Client-side `listUserInvitations` always needs a verified email (`EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION`). On the server, `auth.api.listUserInvitations({ query: { email } })` lists for any address.
- Invitation IDs work as links. Anyone who can list invitations sees them. Turn on `requireEmailVerificationOnInvitation` when members can see invitation lists or when unverified sign-ups are allowed.

## Teams
1. `organization({ teams: { enabled: true } })` and `organizationClient({ teams: { enabled: true } })`, then migrate.
2. Creating an organization also creates a default team named after it, with the creator in it and set active. Turn that off with `teams.defaultTeam.enabled: false`, or build it yourself with `teams.defaultTeam.customCreateDefaultTeam(organization, ctx)`. The docs page does not mention `defaultTeam`; it is in `packages/entro-auth/src/plugins/organization/types.ts` and `packages/entro-auth/src/plugins/organization/routes/crud-org.ts`.
3. Calls: `createTeam`, `listTeams`, `updateTeam`, `removeTeam`, `setActiveTeam`, `listUserTeams`, `listTeamMembers`, `addTeamMember({ teamId, userId })`, `removeTeamMember`. On the server, `listTeams` is `auth.api.listOrganizationTeams`.
4. Permissions: `team: ["create" | "update" | "delete"]` for teams (owner and admin by default). `addTeamMember` needs `member: ["update"]`, `removeTeamMember` needs `member: ["delete"]`. The user must already be a member of the organization.
5. Limits: `maximumTeams` (`YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS`) and `maximumMembersPerTeam` (`TEAM_MEMBER_LIMIT_REACHED`, checked on invite, on accept and when adding). Removing the last team fails with `UNABLE_TO_REMOVE_LAST_TEAM` unless `allowRemovingAllTeams: true`.
6. Invite into teams with `teamId` as a string or an array. Team IDs must not contain a comma (`INVALID_TEAM_ID`), and every team must belong to the organization (`TEAM_NOT_FOUND`).

## Roles and permissions (summary)
- Built-in roles: `owner`, `admin`, `member`. Built-in resources in `packages/entro-auth/src/plugins/organization/access/statement.ts`: `organization`, `member`, `invitation`, `team` and `ac`.
- Define your own with `createAccessControl` from `@entro314labs/entro-auth/plugins/access` and pass `ac` and `roles` to **both** plugins.
- Check on the server with `auth.api.hasPermission({ headers, body: { permissions, organizationId } })` → `{ success }`. Check a role offline with `authClient.organization.checkRolePermission({ role, permissions })`; it does not see dynamic roles.
- Details, merging defaults, and dynamic roles: [references/access-control.md](references/access-control.md).

## Next to the admin plugin
The docs and source do not describe any interaction between the two plugins. What holds:
- They are separate role systems. The admin plugin's role is `user.role`, app-wide, checked with `auth.api.userHasPermission` / `authClient.admin.hasPermission`. An organization role is `member.role` in one organization, checked with `auth.api.hasPermission` / `authClient.organization.hasPermission`.
- A user with admin role `admin` is **not** an admin of any organization; organization checks read only the `member` row.
- Both `@entro314labs/entro-auth/plugins/admin/access` and `@entro314labs/entro-auth/plugins/organization/access` export `defaultStatements` and `adminAc`. Alias one set on import and keep the two `ac` instances apart.
- For support tooling, call `auth.api.createOrganization` / `addMember` server-side behind your own `userHasPermission` check.

## Common mistakes
- Passing `roles` with only custom roles. On the server, `roles` **replaces** the defaults (`options.roles || defaultRoles` in `packages/entro-auth/src/plugins/organization/has-permission.ts`), so `owner`, `admin` and `member` lose their permissions. The client merges defaults under yours, so `checkRolePermission` says yes and the server says no. Always pass all roles you use.
- Using `ac` and `roles` only on the server; client types and offline checks then use the defaults.
- Expecting `acceptInvitation` to work signed out, or with a different email than the invited one.
- Treating `INVITATION_NOT_FOUND` as "bad link" only; it also means expired or already used.
- Forgetting that the creator role is guarded: an admin cannot invite, promote or demote an owner.
- Reading `activeOrganizationId` in server code and trusting it as authorization. It only picks the organization; still call `hasPermission` or check the member row.
- Copying organization-creation hooks from older examples. In 1.8 they are `organizationHooks`.

## Testing
Use `getTestInstance()` from `@entro314labs/entro-auth/test` with `organization()` in `plugins` and `organizationClient()` in `clientOptions.plugins` (with the same `teams`, `ac` and `roles`):
```ts
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { organization } from "@entro314labs/entro-auth/plugins";
import { organizationClient } from "@entro314labs/entro-auth/client/plugins";

const { client, signInWithTestUser } = await getTestInstance(
  { plugins: [organization({ async sendInvitationEmail() {} })] },
  { clientOptions: { plugins: [organizationClient()] } },
);
const { headers } = await signInWithTestUser();
const org = await client.organization.create({ name: "Acme", slug: "acme", fetchOptions: { headers } });
```
For invitations, sign up a second user with the invited email (for example with `client.signUp.email`), sign in with `signInWithUser(email, password)`, and accept with that user's headers. Assert something only that stage produces: the `member` returned by `acceptInvitation`, or the role read back with `getActiveMemberRole`.
