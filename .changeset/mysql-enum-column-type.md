---
"entro-auth": patch
---

On MySQL, `migrate` and `generate` now create a field with a list of allowed values as a bounded `varchar` when it is unique or indexed, as they do for a string field. It was always `text`, which MySQL cannot put a key on, so the migration failed with "BLOB/TEXT column used in key specification without a key length". A field with neither stays `text`.
