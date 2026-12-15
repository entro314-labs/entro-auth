---
"@entro-auth/core": patch
---

Remote key sets used to verify JWTs are now bounded: a key set larger than 64 KiB is refused, whether its declared length or the body as it streams is over, and the cache of key sets fetched by URL keeps the 100 most recently used URLs instead of growing without limit. Real key sets are a few KiB, so verification is unchanged for them.
