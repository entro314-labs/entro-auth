# Cutover runbook: Clerk to Entro Auth in production

The order matters. The order and the observed/asserted labels come from a real cutover. Every shell command below is an example: the Vercel and `wrangler` commands are the ones used there, the `git`, `pg_dump`, `pg_restore` and `psql` flags are generic suggestions, and none of them is **verified** in the Entro Auth repository. Use your host's and database's equivalents, with tools of the production Postgres major version.

Never print connection strings or secret values in a terminal, a log or a chat. Read them from the host's env or a secret manager, and keep credentials outside git worktrees: deleting a worktree deletes its local env file.

Rehearsal and local testing need their own database and their own `ENTRO_AUTH_SECRET` and `ENTRO_AUTH_URL`. Check that no local env file points at the production database before running anything.

## Before the day
1. Assessment done (`SKILL.md` section 1) and the "what breaks" table below filled in for this app.
2. Native builds that sign in with Entro Auth released and adopted, if the app has them.
3. A way back in for every user: email OTP or password reset with a working sender, and providers configured on the production domain.
4. Release notes written: everyone is signed out; OAuth and MCP connections must be reconnected.

## Runbook
1. **Freeze.** Nobody else is committing to the branch. Merge, then deploy from a clean checkout of the merged commit, not a working tree with other edits:
   ```sh
   git worktree add --detach ../cutover <merged-commit>
   # copy host project metadata (for Vercel: .vercel/) into it if the deploy needs it
   ```
2. **Back up production**, with one copy off the machine:
   ```sh
   pg_dump --format=custom --file=prod-before-cutover.dump "$DATABASE_URL"
   # then upload to private object storage you control, e.g.
   # wrangler r2 object put <bucket>/prod-before-cutover.dump --file prod-before-cutover.dump --remote
   ```
3. **Rehearse on a restored copy** of the same Postgres major version:
   ```sh
   pg_restore --no-owner --dbname="$REHEARSAL_URL" prod-before-cutover.dump
   psql "$REHEARSAL_URL" -v ON_ERROR_STOP=1 --single-transaction -f schema.sql
   ```
   - Run the carryover there (path A script pointed at the copy, or the path B SQL inside the schema file).
   - Compare row counts before and after; run the orphan check from `seed-from-app-table.md`.
   - Run the **previous** build against the upgraded copy. Rollback by promotion only works if the schema change is additive and the old code still runs on it. In the real cutover the old code reported healthy against the new schema. **observed**
   - A database with extensions (for example `vector`) restored into a stock image reports harmless errors for them. Read them; don't ignore other errors.
4. **Set production env** in the host, not in a file in the repo:
   - `ENTRO_AUTH_SECRET`: new and random (`npx @entro314labs/entro-auth-cli@latest secret`), never the dev value. Path A encrypts TOTP secrets with it, so set it before running the script.
   - `ENTRO_AUTH_URL`: the production origin.
   - Provider client IDs and secrets, and the email sender's credentials.
   - Leave the Clerk variables in place for now.
5. **Apply the schema before the code** that expects it:
   ```sh
   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 --single-transaction -f schema.sql
   ```
   Or `npx @entro314labs/entro-auth-cli@latest migrate` with production env, if that is how the app manages its schema. Deploying first gives errors (or 503s, if the app checks its schema version) until the schema lands; in one app this order was reversed in an earlier release and gave about three hours of 503s. **observed**
6. **Run the carryover.** Path B is already in the schema file. Path A: run the script once against production, then the counts and orphan check.
7. **Deploy once**, from the clean checkout:
   ```sh
   vercel deploy --prod --yes
   ```
   Run it once and wait. Piping it to another command and running it again made two production deploys. **observed** If only env changed, rebuild the live code instead: `vercel redeploy <deployment-url> --target production`. Sensitive env values cannot be read back (`vercel env pull` returns them redacted), so keep the source of truth elsewhere. **not verified**
8. **Health check.** Hit the app's health endpoint and check any schema version it reports.
9. **One real sign-in per method**: emailed code (proves delivery), each provider (proves the token exchange), password if path A. Steps 1-8 exercise none of these. Check that the signed-in user sees their own data under the Clerk ID. In the real cutover this step was **not tested**; don't skip it.
10. **Catch late sign-ups.** Re-run the idempotent seed (path B) and the orphan check, for users who signed up through Clerk between the backup and the deploy. Path A: compare the Clerk user count with the export and import the difference.
11. **Disable the Clerk webhook endpoint** in the Clerk dashboard if the route is gone.
12. **Rollback window.** Keep the previous deployment ready to promote:
    ```sh
    vercel promote <previous-deployment-url>
    ```
    Restore the backup only if the data itself is wrong; promotion does not undo schema or rows.
13. **After the window**: remove Clerk env vars from the host, remove the Clerk packages and the webhook route, and rotate anything that was exposed during the move.

## What breaks at cutover
| What | Effect | What to do | Status |
| --- | --- | --- | --- |
| Released native builds that sign in with Clerk | Every API call gets 401 | Ship the native build first. Accepting Clerk tokens for a transition period is an idea, not something that was done | asserted |
| OAuth or MCP clients authorized through Clerk (for example AI assistant connectors) | Their tokens stop working | Users reconnect. Say so in release notes | asserted |
| The Clerk webhook endpoint | Clerk gets 404s once the route is removed | Disable the endpoint in Clerk | asserted |
| Active web sessions | Everyone is signed out | Expected; the Clerk guide warns about it | documented |
| Clerk env vars left in the host | Nothing reads them | Remove after the rollback window | observed |
| Users created with `emailVerified` false (path A) | An emailed-code or magic-link sign-in deletes their migrated password and provider links before verifying | Tell them, or verify only what Clerk verified | from code (`packages/entro-auth/src/db/revoke-unproven-account-access.ts`) |
| Apple "Hide My Email" users | The relay address doesn't match the carried-over email: refused with `disableImplicitSignUp`, otherwise a new empty account | Check before promising Apple brings users back | not tested |
| Provider sign-in to an account with two-factor on | Refused with `PROVIDER_NOT_LINKED` | Sign in another way, pass the second step, `linkSocial` | from docs (`docs/content/docs/plugins/2fa.mdx`) |
