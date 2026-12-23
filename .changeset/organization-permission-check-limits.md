---
"entro-auth": patch
"@entro-auth/i18n": patch
---

An organization permission check now has limits, and refuses a request over them before it reads the organization's dynamic roles: 64 distinct roles for a member, 64 resources and 256 distinct actions in one check. A check over a limit answers `400` with `TOO_MANY_MEMBER_ROLES` or `PERMISSION_CHECK_LIMIT_EXCEEDED`, and `checkRolePermission` returns `false`. A signed-in member could send a check with a list of any length, which the server walked for every role.

A resource or role named like a property of `Object.prototype`, such as `constructor`, is an unknown resource and no longer an error, and `/organization/has-permission` accepts the older `permission` key beside `permissions`. The three new codes are in every language pack.
