---
"entro-auth": minor
---

The new `auditLog` plugin (`entro-auth/plugins/audit-log`) keeps an append-only record of what happens to accounts in the app's own `auditLog` table. It records the same events as `accountEvents`, each with the acting user, the impersonating administrator or agent where there is one, the address and user agent as the app resolves them, and no secrets. Each row carries a SHA-256 hash chained to the row before; `auth.api.verifyAuditLog` reports the first changed, missing or out-of-place row. `listAuditLog` (and `authClient.auditLog.list` with `auditLogClient()`) lets users read their own entries, organization owners and administrators their organization's, and administrators and server code every entry, with filters and cursor pagination. With `retentionDays`, `auth.api.pruneAuditLog` removes old rows in bounded batches and records the removal in the chain so it still verifies. Run `npx @entro-auth/cli@latest migrate` to add the table.
