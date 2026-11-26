---
"@entro314labs/entro-auth-cli": patch
---

`init` writes a working handler for the Next.js Pages Router. A handler under `pages/` now mounts `toNodeHandler` with Next's body parser turned off, as the Next.js guide shows. Before, it got the App Router handler, which does not work in a Pages Router API route.
