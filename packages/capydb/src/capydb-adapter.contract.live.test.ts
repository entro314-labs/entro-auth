import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import type { EntroAuthOptions } from "@entro-auth/core";
import { generateDrizzleSchema } from "@entro-auth/drizzle-adapter/generate-schema";
import {
	authFlowTestSuite,
	caseInsensitiveTestSuite,
	joinsTestSuite,
	normalTestSuite,
	numberIdTestSuite,
	testAdapter,
	transactionsTestSuite,
	uuidTestSuite,
} from "@entro-auth/test-utils/adapter";
import { drizzle } from "drizzle-orm/postgres-js";
import { Pool } from "pg";
import postgres from "postgres";
import { capydbAdapter } from "./capydb-adapter";

/**
 * The shared adapter contract suites, run through `capydbAdapter` the way a
 * CapyDB cell is used: every table has FORCE ROW LEVEL SECURITY, the adapter
 * connects as a role that is neither superuser nor BYPASSRLS, and the client
 * has the transaction pooler's settings (no prepared statements, one
 * connection).
 *
 * Needs the Postgres from docker-compose.yml: `docker compose up -d postgres`.
 * It owns the `public` schema of its database while it runs, so by default it
 * creates a database of its own there: the Drizzle adapter suites in test/
 * own `public` of `entro_auth`, and `pnpm test` can run both at once.
 */
const adminUrl =
	process.env.CAPYDB_TEST_DATABASE_URL ?? (await createContractDatabase());

async function createContractDatabase() {
	const url = new URL("postgres://user:password@localhost:5432/entro_auth");
	const server = new Pool({ connectionString: url.toString() });
	try {
		await server.query("create database entro_auth_capydb_contract");
	} catch (error) {
		// 42P04: it exists, from an earlier run or one running alongside.
		if ((error as { code?: unknown }).code !== "42P04") throw error;
	} finally {
		await server.end();
	}
	url.pathname = "/entro_auth_capydb_contract";
	return url.toString();
}
const role = "entro_capydb_contract";
const claims = { app_role: "system" };
const usingClaims = `nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'app_role' = 'system'`;

const cacheDir = path.join(
	import.meta.dirname,
	"../node_modules/.cache/capydb-contract",
);
const drizzleKit = path.join(
	path.dirname(createRequire(import.meta.url).resolve("drizzle-kit")),
	"bin.js",
);

const admin = new Pool({ connectionString: adminUrl });
const appUrl = new URL(adminUrl);
appUrl.username = role;
appUrl.password = "password";
const client = postgres(appUrl.toString(), { prepare: false, max: 1 });

type GeneratedSchema = { authRelations: never } & Record<string, unknown>;
const generated = new Map<string, { file: string; schema: GeneratedSchema }>();

/** Writes the Drizzle schema for these options once, and imports it. */
async function schemaFor(options: EntroAuthOptions) {
	const key = JSON.stringify(options);
	const cached = generated.get(key);
	if (cached) return cached;
	const { code } = await generateDrizzleSchema({
		options,
		provider: "pg",
		adapterConfig: { provider: "pg" },
	});
	await fs.mkdir(cacheDir, { recursive: true });
	const file = path.join(cacheDir, `schema-${generated.size}.ts`);
	await fs.writeFile(file, code ?? "");
	const entry = { file, schema: (await import(file)) as GeneratedSchema };
	generated.set(key, entry);
	return entry;
}

async function resetPublicSchema() {
	await admin.query("drop schema public cascade; create schema public;");
}

const { execute } = await testAdapter({
	adapter: async (options) => {
		const { schema } = await schemaFor(options);
		const { authRelations: relations, ...tables } = schema;
		return capydbAdapter(drizzle({ client, relations }), {
			debugLogs: { isRunningAdapterTests: true },
			schema: { ...tables, relations },
			rls: { claims },
		});
	},
	async runMigrations(options) {
		await resetPublicSchema();
		const { file } = await schemaFor(options);
		execFileSync(
			process.execPath,
			[
				drizzleKit,
				"push",
				"--dialect=postgresql",
				`--schema=${file}`,
				`--url=${adminUrl}`,
				"--force",
				// Other test runs leave schemas of their own in this database, with
				// tables of the same names. Seeing those, drizzle-kit stops to ask
				// whether a table was renamed.
				"--schemaFilter=public",
			],
			{ stdio: "pipe" },
		);
		// drizzle-kit created the tables as the admin; hand them to the role
		// behind policies only the configured claims satisfy.
		await admin.query(`
			do $$ begin
				if not exists (select from pg_roles where rolname = '${role}') then
					create role ${role} login password 'password' nosuperuser nobypassrls;
				end if;
			end $$;
			grant usage on schema public to ${role};
			grant select, insert, update, delete on all tables in schema public to ${role};
			grant usage, select on all sequences in schema public to ${role};
		`);
		const { rows } = await admin.query<{ tablename: string }>(
			"select tablename from pg_tables where schemaname = 'public'",
		);
		for (const { tablename } of rows) {
			await admin.query(`
				alter table public."${tablename}" enable row level security;
				alter table public."${tablename}" force row level security;
				create policy system_claims on public."${tablename}" to ${role}
					using (${usingClaims}) with check (${usingClaims});
			`);
		}
	},
	prefixTests: "capydb",
	tests: [
		normalTestSuite(),
		transactionsTestSuite(),
		authFlowTestSuite(),
		numberIdTestSuite(),
		joinsTestSuite(),
		uuidTestSuite(),
		caseInsensitiveTestSuite(),
	],
	async onFinish() {
		await client.end();
		await resetPublicSchema();
		await admin.query(`drop owned by ${role}; drop role ${role};`);
		await admin.end();
		await fs.rm(cacheDir, { recursive: true, force: true });
	},
});

execute();
