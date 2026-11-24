---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": minor
---

Let `internalAdapter.updateUser` take a guard: `updateUser(userId, data, { where, missed })` makes the update conditional on the row, checked by the write itself in one statement, and throws what `missed` returns when the row no longer holds it. Nothing is written then and no database hook runs after. A plugin that decided on the row's state can so make a write that lands late change nothing.
