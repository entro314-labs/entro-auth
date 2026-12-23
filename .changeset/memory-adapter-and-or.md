---
"@entro-auth/memory-adapter": patch
---

The memory adapter now reads a list of conditions that mixes `AND` and `OR` as the SQL adapters do: every `AND` condition has to hold, and at least one `OR` condition. It folded the list left to right, so one matching `OR` condition let through a row that failed an `AND` condition, and `deleteMany` or `updateMany` with such a list touched rows it should not have.
