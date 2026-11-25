---
"@entro314labs/entro-auth": patch
---

The Solid client works with Solid 2 as well as Solid 1 (peer range `^1.0.0 || ^2.0.0`). Solid 2 no longer has `solid-js/store`, which the client's store hook imported, so the hook now keeps the value in a signal, which both versions have. The accessor returns the store's value as before; it is replaced as a whole on each change rather than reconciled field by field. Tested against Solid 2; `@tanstack/solid-start` with Solid 2 is not.
