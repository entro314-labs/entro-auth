---
"@entro314labs/entro-auth": minor
---

Make `userId` unique in the `twoFactor` table: an account holds one two-factor row, so two setups started at the same moment cannot both be written. This is a schema change: a unique index named `twoFactor_userId_unique`. Run the migration (or regenerate your schema) to add it to an existing database; it fails if an account already holds two rows, which a concurrent `enable` could leave before, so delete the extra rows first. A new database no longer gets the plain `twoFactor_userId_idx` index; an existing one keeps it beside the new one. A database that has not been migrated behaves as before.
