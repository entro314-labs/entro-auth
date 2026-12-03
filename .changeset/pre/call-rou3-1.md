---
"@entro314labs/entro-auth-call": minor
---

Route paths follow rou3 1.0's patterns. A path with more than one `*`, `**`, `:name+` or `:name*` now throws when the router is created; use a regex group such as `/file-([^-]+)-([^-]+).png` to capture several parts. A bare `**` match puts its value under `params["0"]` (typed `string | undefined`); `params._` still carries it at runtime, but is now typed as an optional, deprecated `string | undefined`, so code that reads it as `string` no longer compiles.
