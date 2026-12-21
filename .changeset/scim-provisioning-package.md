---
"@entro-auth/scim-provisioning": minor
---

New package that keeps your users' accounts in step at the applications they use. With the `scimProvisioning()` plugin, a user created, changed, banned, removed from an organization or deleted is created, updated or deactivated at each target over SCIM 2.0, Google Workspace, Microsoft Entra ID or signed webhooks, through a database queue with retries, rate limits and a scheduled run. Organizations, teams and roles can be sent as groups, organizations can connect their own targets at runtime with encrypted credentials, and status, drift, audit history and decommissioning are available through the API. An account that already exists at an application is taken over only when the target sets `adopt: true`, and `mapUser` may be async and receives the auth context.
