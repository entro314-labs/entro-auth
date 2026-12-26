# @entro-auth/scim-provisioning

## 2.5.0

### Patch Changes

- e428094: Previewing a decommission now works on Cloudflare D1 for a target with 50 accounts or more. The preview counts which accounts another target at the same application still uses, and asked for 50 at a time in a query with 101 bound parameters. D1 allows 100, so the preview failed there with "too many SQL variables". Other databases were not affected.

## 2.4.0

### Patch Changes

- 4cda0b5: An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.
- 59f8bf3: `auth.api.scimProvisioningDecommission` is now typed with everything it answers. Its type named `decommission` only, so the `accounts`, `groups` and `shared` of a preview, and the `forgotten` and `skipped` of `forget`, could be read only through a cast. The type is exported as `SCIMProvisioningDecommissionResult`; narrow it with `"accounts" in result` or `"forgotten" in result`.
- b31aa6c: Every error the outbound provisioning plugin raises now carries a declared code, such as `SCIM_PROVISIONING_TARGET_NOT_FOUND`, `SCIM_PROVISIONING_CREDENTIALS_UNREADABLE` or `SCIM_PROVISIONING_CONFIRMATION_REQUIRED`. They are exported as `SCIM_PROVISIONING_ERROR_CODES` and on the plugin as `$ERROR_CODES`. Its errors had a message only, so an administration screen could tell them apart by text alone. The messages are unchanged.

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- ab674d4: New package that keeps your users' accounts in step at the applications they use. With the `scimProvisioning()` plugin, a user created, changed, banned, removed from an organization or deleted is created, updated or deactivated at each target over SCIM 2.0, Google Workspace, Microsoft Entra ID or signed webhooks, through a database queue with retries, rate limits and a scheduled run. Organizations, teams and roles can be sent as groups, organizations can connect their own targets at runtime with encrypted credentials, and status, drift, audit history and decommissioning are available through the API. An account or group that already exists at an application and was not created by this server, including one that already carries the user's `externalId` (at Entra ID, their immutableId), is taken over only when the target sets `adopt: true`, and is then never deleted by the plugin. `mapUser` may be async and receives the auth context.
