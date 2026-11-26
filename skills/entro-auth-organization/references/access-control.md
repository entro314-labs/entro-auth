# Organization access control

Sources: `docs/content/docs/plugins/organization.mdx` (Access Control, Dynamic Access Control), `packages/entro-auth/src/plugins/access/access.ts`, `packages/entro-auth/src/plugins/organization/access/statement.ts`, `packages/entro-auth/src/plugins/organization/has-permission.ts`, `packages/entro-auth/src/plugins/organization/permission.ts`, `packages/entro-auth/src/plugins/organization/routes/crud-access-control.ts`.

## Built-in statements and roles

From `packages/entro-auth/src/plugins/organization/access/statement.ts`:

| Resource | Actions | owner | admin | member |
| --- | --- | --- | --- | --- |
| `organization` | update, delete | both | update | none |
| `member` | create, update, delete | all | all | none |
| `invitation` | create, cancel | all | all | none |
| `team` | create, update, delete | all | all | none |
| `ac` | create, read, update, delete | all | all | read |

`ac` governs dynamic roles. Every member can read the organization's roles by default.

Reading organization data (list members, get the organization) needs membership, not a permission.

## Custom roles

1. Define statements and roles in a module shared by server and client. Spread the defaults if you keep the built-in resources:
   ```ts
   // permissions.ts
   import { createAccessControl } from "@entro314labs/entro-auth/plugins/access";
   import {
     adminAc,
     defaultStatements,
     memberAc,
     ownerAc,
   } from "@entro314labs/entro-auth/plugins/organization/access";

   const statement = {
     ...defaultStatements,
     project: ["create", "update", "delete"],
   } as const;

   export const ac = createAccessControl(statement);

   export const owner = ac.newRole({ ...ownerAc.statements, project: ["create", "update", "delete"] });
   export const admin = ac.newRole({ ...adminAc.statements, project: ["create", "update"] });
   export const member = ac.newRole({ ...memberAc.statements, project: ["create"] });
   export const billing = ac.newRole({ organization: ["update"] });
   ```
   `as const` is required for the action types. Import `createAccessControl` from `@entro314labs/entro-auth/plugins/access`, not from the `@entro314labs/entro-auth/plugins` barrel, to keep client bundles small. `newRole` rejects, at type level, resources not in the statement.
2. Pass them to both plugins:
   ```ts
   organization({ ac, roles: { owner, admin, member, billing } });
   organizationClient({ ac, roles: { owner, admin, member, billing } });
   ```
3. Assign with `inviteMember({ role: "billing" })`, `updateMemberRole` or `addMember`.

Rules that bite:
- **Server `roles` replaces the defaults.** `packages/entro-auth/src/plugins/organization/has-permission.ts` uses `options.roles || defaultRoles`, and the plugin passes your options through unmerged. If `roles` omits `owner`, owners keep only the creator-role exceptions below; every other check fails. The client merges the defaults under your roles, so `checkRolePermission` and the server can disagree.
- Role names `owner`, `admin`, `member` are always accepted as names when inviting, even if `roles` leaves them out. Permissions are a separate matter.
- The creator role (`creatorRole`, default `"owner"`) gets extra protections that do not come from `ac`: only its holders can assign or remove it, the last holder cannot leave or lose it, and `updateMemberRole` lets it through even without `member: ["update"]`.

## How a check is decided

`hasPermissionFn` in `packages/entro-auth/src/plugins/organization/permission.ts` splits the member's roles (`"admin,billing"`) and passes when **one single role** grants **every** requested action. Permissions are not pooled across roles: with `admin` and `billing`, asking for `{ project: ["create"], organization: ["update"] }` passes because `admin` alone grants both. Asking for actions that only the two roles together grant fails. Check them in separate calls if that is what you mean.

An empty action list for a resource fails. A resource the role does not know fails.

## Checking permissions

- Server, for the signed-in member:
  ```ts
  const { success } = await auth.api.hasPermission({
    headers: request.headers,
    body: { permissions: { project: ["create"] }, organizationId },
  });
  ```
  Without `organizationId`, it uses the active organization (`NO_ACTIVE_ORGANIZATION` when there is none). A non-member gets `USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION`. Use the `permissions` key; the singular `permission` key is deprecated.
- Client, asking the server: `authClient.organization.hasPermission({ permissions })`. It includes dynamic roles.
- Client, offline: `authClient.organization.checkRolePermission({ role: "admin", permissions })`. It is synchronous, uses the client plugin's `roles` and never sees dynamic roles. Use it to hide buttons, never as authorization.

## Dynamic roles

Roles created at runtime, per organization, stored in `organizationRole`.

1. Enable on both sides and keep `ac` on the server. Without `ac`, the role endpoints fail with `MISSING_AC_INSTANCE`:
   ```ts
   organization({ ac, roles: { owner, admin, member }, dynamicAccessControl: { enabled: true } });
   organizationClient({ ac, roles: { owner, admin, member }, dynamicAccessControl: { enabled: true } });
   ```
2. Migrate to create `organizationRole`.
3. Endpoints (client call / server name, all need a session). Client method names are the path segments in camelCase; the client proxy kebab-cases them back into the path (`packages/entro-auth/src/client/proxy.ts`).
   - `authClient.organization.createRole()` / `createOrgRole`: `{ role, permission, organizationId }`. Needs `ac: ["create"]`.
   - `authClient.organization.listRoles()` / `listOrgRoles` and `authClient.organization.getRole()` / `getOrgRole`: need `ac: ["read"]`.
   - `authClient.organization.updateRole()` / `updateOrgRole`: `{ roleName | roleId, data: { permission, roleName } }`. Needs `ac: ["update"]`.
   - `authClient.organization.deleteRole()` / `deleteOrgRole`: `{ roleName | roleId }`. Needs `ac: ["delete"]`.

   The paths are `/organization/create-role`, `/organization/list-roles`, `/organization/get-role`, `/organization/update-role` and `/organization/delete-role`. On the client, the list and get calls are GET and take `{ query: { ... } }`.

Rules:
- A member cannot grant more than they hold. Each requested action is checked against the caller's own roles. A missing one fails with 403 (`YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE` or `YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE`), and the error body lists `missingPermissions`.
- Resources must exist in `ac`: `INVALID_RESOURCE`.
- Names are trimmed and lower-cased and must not contain a comma: `INVALID_ROLE_NAME`. A name used by a role in `roles` (or the three built-ins when `roles` is unset), or by another dynamic role in the organization, fails with `ROLE_NAME_IS_ALREADY_TAKEN`.
- `dynamicAccessControl.maximumRolesPerOrganization` (number or `(organizationId) => number`, unlimited by default) fails with `TOO_MANY_ROLES`.
- Delete refuses predefined roles (`CANNOT_DELETE_A_PRE_DEFINED_ROLE`) and roles still held by a member (`ROLE_IS_ASSIGNED_TO_MEMBERS`). Reassign members first.
- At check time, the organization's stored roles are loaded and merged into the static ones: a stored role with the same name as a static role adds its actions to it.
- `schema.organizationRole.additionalFields` adds columns; infer them on the client with `inferOrgAdditionalFields`.
