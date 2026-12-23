---
"entro-auth": patch
---

`toNodeHandler` now answers `413 Payload Too Large` without stalling a client that is still uploading. It reads and throws away what is left of the body for up to a second, so the connection can be used again, and closes the connection when the body is locked, the upload stalls or the read fails.
