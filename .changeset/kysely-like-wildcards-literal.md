---
"@entro-auth/kysely-adapter": patch
"@entro-auth/test-utils": patch
---

On the Kysely adapter, the `contains`, `starts_with` and `ends_with` operators now find `%`, `_` and `\` in the value as characters. They were passed to `LIKE` as wildcards, so a search such as the admin plugin's user search for `_` matched every row, and a value from a request could widen a filter. The Drizzle adapter already escaped them. The shared adapter suite checks this.
