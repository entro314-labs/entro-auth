---
"@entro314labs/entro-auth-cli": patch
"@entro314labs/entro-auth-drizzle-adapter": patch
---

The CLI formats the files it generates with oxfmt instead of Prettier, and no longer installs Prettier. Generated files keep the same layout. The Drizzle adapter's schema generator formats its output when oxfmt can be loaded, instead of Prettier.
