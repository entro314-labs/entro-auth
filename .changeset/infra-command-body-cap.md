---
"@entro-auth/infra": minor
---

BREAKING: `POST /dash/command` takes a body of at most 64 KiB, and answers a larger one `413` with the code `too_large`. A command the dashboard sends is a few hundred bytes, so this stops nothing the service does; it is a limit that was not there.

The endpoint read a request's whole body, whatever its size, before it looked at the signature header, so anyone could make an app hold a very large body in memory. The header is now read first, and the body from the stream only up to the limit: the rest is never read.
