---
"@entro314labs/entro-auth-cli": patch
---

`init` now recognizes TanStack Start and SolidStart projects by their current package names (`@tanstack/react-start`, `@tanstack/solid-start` and `@solidjs/start`) and writes their route handler. TanStack Start with Solid gets a handler that imports `@tanstack/solid-router` and a Solid auth client. The SolidStart handler is now proposed at `src/routes/api/auth/[...auth].ts`.
