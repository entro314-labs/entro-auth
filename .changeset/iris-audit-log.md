---
"@entro-auth/iris": minor
---

`auditLogHandlers` connects the Iris UI `AuditLog` block to `auditLogClient`. The block reads the log a page at a time through `onLoad`, with the event and date filters on the server, as the person signed in, an organization's owners and administrators, or an administrator. What the server leaves out for a reader stays out of the entry, and the names the reader may know are added to the IDs. `auditLogEventTypes` names the events the log records.
