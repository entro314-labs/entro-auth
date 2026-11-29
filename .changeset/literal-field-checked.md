---
"@entro314labs/entro-auth": patch
---

A field declared as a list of literals takes only a value from the list. `type: ["free", "paid"]` typed the field and nothing checked it, so a request could store any string in it through `/update-user` or sign-up. Such a value is now refused with 400 `VALIDATION_ERROR`; `null` and a missing value are as before. A value from a provider's `mapProfileToUser` or `getAccountFields` is held to the list too.
