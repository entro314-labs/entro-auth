---
"@entro-auth/core": patch
---

The runtime mode is read the same way in bundled and server environments: `NODE_ENV` comes from a bundler's replacement, Node.js, Deno, Bun, or the Worker's bindings, in that order. Test mode now requires `NODE_ENV=test`; a `TEST` variable no longer turns it on. The `env` helper returns only string values.
