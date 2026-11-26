# Path B: seed users from the app's own table

Use when the app already keeps a table with the Clerk user ID and the user's email (a profile table filled from Clerk webhooks or on first sign-in). No passwords or provider accounts are carried over. Users return by emailed code, a provider, or a password reset.

## Preconditions
1. Default string IDs (no `advanced.database.generateId` of `"uuid"` or `"serial"`). See `packages/core/src/db/adapter/get-id-field.ts`.
2. The Entro Auth schema is applied (`npx @entro314labs/entro-auth-cli@latest migrate`, or the SQL from `generate`). Note the actual table, schema and column names it produced. The default model is `user` with required `name`, `email` (unique), `emailVerified`, `createdAt`, `updatedAt` (`packages/core/src/db/get-tables.ts`). Custom `modelName` or `fields`, or a non-default Postgres schema, change the names below.
3. A way back in is turned on: the `emailOTP` plugin with `sendVerificationOTP` and a working email sender, or `emailAndPassword` with `sendResetPassword` (the reset creates the missing `credential` account, `packages/entro-auth/src/utils/password.ts`), or providers.
4. You know which addresses Clerk verified. Set `emailVerified` true only for those. If the table can hold unverified addresses, filter them or insert `false`.

## The SQL (Postgres)
Adapt `public.user_profiles`, `clerk_user_id`, `email`, `created_at` and the `"user"` table to your names. If you track Clerk verification in a column, use it in place of `true`.

```sql
-- Idempotent: rows that already exist, by id or by email, are left alone.
insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
select p.clerk_user_id, '', lower(p.email), true, p.created_at, now()
from public.user_profiles p
where coalesce(p.email, '') <> ''
  and not exists (select 1 from "user" u where u."id" = p.clerk_user_id)
  and not exists (select 1 from "user" u where u."email" = lower(p.email))
on conflict do nothing;
```

Notes:
- `name` is required by the default schema; an empty string is what the email OTP plugin itself writes for a new user without a name. Use a real name column if you have one.
- Lowercase the email. Entro Auth looks users up by the lowercased address, so a mixed-case row is not found and the user gets a second account. Whether Clerk ever stores mixed case was **not verified**; lowercase anyway.
- Two profiles whose emails differ only by case collapse to one user. The second profile is left without a user row. The orphan check below finds it.
- Put the block in the same migration file the deploy applies, so the rehearsal and production run the same text. Running it twice must insert nothing the second time.

## Checks after the seed
```sql
-- Must return 0: profiles with an email but no user row under their Clerk ID.
select count(*) from public.user_profiles p
where coalesce(p.email, '') <> ''
  and not exists (select 1 from "user" u where u."id" = p.clerk_user_id);

-- Must return 0: users whose stored email is not lowercase.
select count(*) from "user" where "email" <> lower("email");
```
Compare total counts of profiles and users before and after.

## Why `emailVerified` matters
- Provider linking: a provider sign-in links to the existing user by email only if that user's `emailVerified` is true (`account.accountLinking.requireLocalEmailVerified`, default `true`) and the provider verified the email or is trusted. Otherwise `account_not_linked`. Source: `packages/entro-auth/src/oauth2/link-account.ts`.
- Emailed code: works whether or not the row is verified. For an unverified row, the plugin first deletes the user's accounts and sessions, then marks the address verified (`packages/entro-auth/src/db/revoke-unproven-account-access.ts`). Path B seeds no accounts, so nothing is lost.
- Never mark an address verified that Clerk did not verify. Whoever registered that address keeps the account, and the real owner's later provider sign-in, asserting the same address, is linked into it.

## Test 1: the ID survives sign-in (Entro Auth test instance)
Runs on the default in-memory SQLite. It proves the library side: a pre-existing row with a Clerk-style ID is found and signed into, not re-created. Every call in it is taken from the repository (`getTestInstance` returns `db`, the adapter takes `forceAllowId`, the email OTP tests use the same client calls), but this exact file has **not been run**.

```ts
import { emailOTPClient } from "@entro314labs/entro-auth/client/plugins";
import { emailOTP } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";

describe("Clerk carryover", async () => {
	let otp = "";
	const { client, db } = await getTestInstance(
		{
			plugins: [
				emailOTP({
					async sendVerificationOTP({ otp: code }) {
						otp = code;
					},
				}),
			],
		},
		{ clientOptions: { plugins: [emailOTPClient()] } },
	);

	it("signs a carried-over user into the Clerk ID", async () => {
		const clerkId = "user_2exampleClerkId";
		const email = "person@example.com";
		await db.create({
			model: "user",
			data: {
				id: clerkId,
				name: "",
				email,
				emailVerified: true,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
			forceAllowId: true,
		});

		await client.emailOtp.sendVerificationOtp({ email, type: "sign-in" });
		const res = await client.signIn.emailOtp({ email, otp });

		expect(res.data?.user.id).toBe(clerkId);
		const users = await db.findMany({
			model: "user",
			where: [{ field: "email", value: email }],
		});
		expect(users).toHaveLength(1);
	});
});
```

Add a case that inserts without `forceAllowId` and asserts the ID differs, so the test shows it is exercising the carryover and not passing by accident.

## Test 2: the SQL against your own Postgres
`testWith: "postgres"` in `getTestInstance()` connects to the repository's Docker database, not to yours. Test the SQL with your app's own database test setup:
1. Start from an empty throwaway database of the production major version; apply the full schema file.
2. Insert a profile with a Clerk-style ID and a mixed-case email.
3. Apply the schema file (with the seed block) twice.
4. Assert exactly one user row with that ID, lowercased email, and `emailVerified` as expected.
5. Assert a second run inserts nothing (row count unchanged).
6. If your app can run the auth server in tests, sign in by emailed code and assert the session's user ID equals the Clerk ID.

The test must fail when the seed block is removed. Check that once.
