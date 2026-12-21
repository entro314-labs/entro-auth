---
"@entro-auth/core": minor
"entro-auth": minor
---

An update's `after` database hook is now told what the update wrote: a third argument, `{ data, where }`, holds the fields written after every `before` hook's changes and the conditions that chose the rows. Existing two-argument hooks run as before. It is the change, not the previous row, and it holds values as written (a password hash included), so do not log it as it is. After an update of several rows (`updateMany`), `where` names them.
