---
"entro-auth": minor
"@entro-auth/sso": minor
"@entro-auth/iris": minor
---

Changes to single sign-on connections are account events: `sso.provider_registered`, `sso.provider_updated`, `sso.provider_deleted` and `sso.domain_verified`. The `auditLog` plugin records them and `accountEvents` delivers them to a receiver that names them in `events`. A connection of an organization is reported for the organization alone, and any other for the user who registered it, so somebody who has left an organization reads nothing more of its connections. Each carries `providerId`, `protocol`, and `actorId` for whoever made the change when that is not the user it is about; an update lists the members the request set as `fields`, and no part of a connection's configuration is sent. An organization's owners and administrators see its connections' entries in the audit log. The Iris UI audit log handlers offer the four types in the filter.

Directory sync is not part of this: `@entro-auth/scim` keeps the changes to its managed connections and credentials in its own list, `listSCIMManagedConnectionEvents`.
