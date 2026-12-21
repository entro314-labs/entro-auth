---
"@entro-auth/core": minor
"entro-auth": minor
---

An update's `after` database hook is now told what the update asked for: a third argument, `{ data, where }`, holds the data handed to the adapter after every `before` hook's changes (a field the schema does not have is in it but is not stored) and the conditions the write used. Existing two-argument hooks run as before. It is the change, not the previous row, and it holds values as written (a password hash included), so do not log it as it is. After an update of several rows (`updateMany`), `where` names them.
