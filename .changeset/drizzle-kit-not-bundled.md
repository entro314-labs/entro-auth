---
"@entro-auth/drizzle-adapter": patch
---

An application that has `drizzle-kit` installed builds again with the Drizzle adapter 1.10. The adapter's migrations loaded drizzle-kit with an import Next.js followed, so the build bundled drizzle-kit and failed on the database drivers it names; it is now loaded only when migrations run.
