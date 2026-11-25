---
"@entro314labs/entro-auth": patch
---

The `error` of `authClient.$fetch` is typed with the server's `code` and `message`. It was `unknown` beyond `status` and `statusText`, though the body carries both, so a caller had to name an error type to read them. A call that names its own error type keeps it.
