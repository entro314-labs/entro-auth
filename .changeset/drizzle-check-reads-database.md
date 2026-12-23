---
"@entro-auth/core": minor
"@entro-auth/drizzle-adapter": minor
"@entro-auth/capydb": minor
"@entro-auth/cli": minor
---

The schema check on the Drizzle and CapyDB adapters now reads the database too, so a migration that was not applied is named before the first request instead of failing in the middle of a sign-in. It used to look at your Drizzle schema object only.

**Before you upgrade:** if a table Entro Auth uses lacks a column your Drizzle schema has, or has a required column without a default that the schema does not have, every request now fails until the database is changed. Run `npx @entro-auth/cli@latest check schema` against the database first. That command now needs a connection for Drizzle.

The check is one catalog query on the first use of each instance. With `perRequest` on Cloudflare Workers that is every request, so set `advanced.database.validateSchema: false` there and run `check schema` when you deploy.
