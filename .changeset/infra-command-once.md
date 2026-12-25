---
"@entro-auth/infra": patch
---

A dashboard command is taken once. `dash()` records the id of each command it accepted in the app's `verification` table until the command's timestamp runs out, and answers a second request with the same id `409 replayed` without running it, a read included. Before, a copy of a signed request could be sent again for five minutes. The record needs verification values in the database: with secondary storage and without `verification.storeInDatabase`, commands are answered `503`.
