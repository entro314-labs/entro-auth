---
"@entro-auth/cli": patch
---

`init` now writes environment variables only to `.env.local` when it exists, or to `.env` otherwise, so template and environment-specific files such as `.env.sample` or `.env.production` no longer receive a generated `ENTRO_AUTH_SECRET`. Variables already defined in `.env` or `.env.local`, including ones declared with `export`, are not added again, an env file that cannot be read stops `init` instead of being skipped, and the next steps name the file the social provider credentials go to.
