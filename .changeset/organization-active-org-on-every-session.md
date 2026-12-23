---
"entro-auth": patch
---

When someone is removed from an organization, leaves it, or the organization is deleted, `activeOrganizationId` (and `activeTeamId` with teams) is now cleared on every stored session that named it. It was cleared only on the session that made the change, and only when that person removed themselves, so a member an administrator removed kept the organization as active on all their devices. An application that scopes data by `session.activeOrganizationId` went on treating them as inside.

The caller's cookie cache is rewritten at once, without extending the session cookie. A cached session on another device follows when `cookieCache.maxAge` runs out, so an application that must act on a removal at once reads the session with `disableCookieCache`, or checks membership.
