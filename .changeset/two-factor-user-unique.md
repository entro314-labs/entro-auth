---
"entro-auth": minor
---

Make `userId` unique in the `twoFactor` table: an account holds one two-factor row, so two setups started at the same moment cannot both be written. This is a schema change. Run the migration (or regenerate your schema) to add the constraint; it fails if an account already holds two rows, which a concurrent `enable` could leave before, so delete the extra rows first. A database that has not been migrated behaves as before.
