---
"entro-auth": minor
---

BREAKING: `listAuditLog` reads the table at most 20 times for one request, and answers with what it found by then. For nearly every request one read is enough. The limit is reached only under a collation that ignores case (MySQL's default), by a `userId` or `organizationId` filter written in another case than a stored id: such a filter matched every one of that id's rows in the database and none after the exact comparison, so one request by an administrator or by server code went on reading that whole history, a page at a time. Readers who are not administrators were never affected: their own id is the filter, and an organization's id has to match exactly before anything is read.
