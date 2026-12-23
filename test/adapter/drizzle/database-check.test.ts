import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import type { EntroAuthOptions } from "@entro-auth/core";
import { schemaCheckFor } from "@entro-auth/core/db/internal";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import { buildDrizzleSchema } from "@entro-auth/drizzle-adapter/build-schema";
import { drizzle as drizzleMysql } from "drizzle-orm/mysql2";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzleSqlite } from "drizzle-orm/node-sqlite";
import { pgSchema, pgTable, snakeCase, text } from "drizzle-orm/pg-core";
import { drizzle as drizzlePostgresJs } from "drizzle-orm/postgres-js";
import { drizzle as drizzleSqliteProxy } from "drizzle-orm/sqlite-proxy";
import { entroAuth } from "entro-auth";
import { createPool } from "mysql2/promise";
import { Pool } from "pg";
import postgres from "postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Provider } from "./schema";
import { pushSchema, removeGeneratedSchemas, schemaFor } from "./schema";

/**
 * The schema check of the Drizzle adapter against the database itself, once
 * the schema object has everything: what a migration that was not applied
 * leaves behind.
 *
 * Needs the databases from docker-compose.yml:
 * `docker compose up -d postgres mysql`. It creates databases of its own.
 */
const options = {
	secret: "test-secret-that-is-at-least-32-chars-long!!",
	baseURL: "http://localhost:3000",
	emailAndPassword: { enabled: true },
} satisfies EntroAuthOptions;

const name = "entro_auth_drizzle_check";

const pgUrl = new URL(
	process.env.DRIZZLE_PG_URL ??
		"postgres://user:password@localhost:5432/entro_auth",
);
const pgAdmin = new Pool({ connectionString: pgUrl.toString() });
await pgAdmin.query(`drop database if exists ${name} with (force)`);
await pgAdmin.query(`create database ${name}`);
pgUrl.pathname = `/${name}`;
const pgPool = new Pool({ connectionString: pgUrl.toString() });
const sqlClient = postgres(pgUrl.toString(), { onnotice: () => {} });

const mysqlUrl = new URL(
	process.env.DRIZZLE_MYSQL_ROOT_URL ??
		"mysql://root:root_password@127.0.0.1:3306/mysql",
);
const mysqlAdmin = createPool({
	uri: mysqlUrl.toString(),
	allowPublicKeyRetrieval: true,
});
await mysqlAdmin.query(`drop database if exists ${name}`);
await mysqlAdmin.query(`create database ${name}`);
mysqlUrl.pathname = `/${name}`;
const mysqlPool = createPool({
	uri: mysqlUrl.toString(),
	allowPublicKeyRetrieval: true,
});

const sqliteFile = path.join(
	import.meta.dirname,
	"../../node_modules/.cache/drizzle-adapter-check.db",
);
await fs.mkdir(path.dirname(sqliteFile), { recursive: true });
let sqlite = new DatabaseSync(sqliteFile);

afterAll(async () => {
	sqlite.close();
	await fs.rm(sqliteFile, { force: true });
	await Promise.all([pgPool.end(), sqlClient.end(), mysqlPool.end()]);
	await mysqlAdmin.query(`drop database if exists ${name}`);
	await mysqlAdmin.end();
	await pgAdmin.query(`drop database if exists ${name} with (force)`);
	await pgAdmin.end();
	await Promise.all(
		(["pg", "mysql", "sqlite"] as const).map(removeGeneratedSchemas),
	);
});

/** Each dialect: a fresh database with the tables, and a way to change it. */
const databases = {
	pg: {
		async create() {
			await pgPool.query(
				"drop schema if exists public cascade; create schema public; drop schema if exists auth cascade;",
			);
			const { file } = await schemaFor(options, "pg");
			pushSchema(file, "pg", pgUrl.toString());
		},
		run: (statement: string) => pgPool.query(statement),
		connect: () => drizzlePg({ client: pgPool }),
	},
	mysql: {
		async create() {
			await mysqlAdmin.query(`drop database if exists ${name}`);
			await mysqlAdmin.query(`create database ${name}`);
			const { file } = await schemaFor(options, "mysql");
			pushSchema(file, "mysql", mysqlUrl.toString());
		},
		run: (statement: string) => mysqlPool.query(statement.replaceAll('"', "`")),
		connect: () => drizzleMysql({ client: mysqlPool }),
	},
	sqlite: {
		async create() {
			sqlite.close();
			await fs.rm(sqliteFile, { force: true });
			const { file } = await schemaFor(options, "sqlite");
			pushSchema(file, "sqlite", sqliteFile);
			sqlite = new DatabaseSync(sqliteFile);
		},
		run: async (statement: string) => sqlite.exec(statement),
		connect: () => drizzleSqlite({ client: sqlite }),
	},
};

/** The adapter's check, on a new instance. */
function check(
	provider: Provider,
	db: Parameters<typeof drizzleAdapter>[0] = databases[provider].connect(),
	config: { schemaName?: string } = {},
	schema?: Record<string, unknown>,
) {
	const { tables } = buildDrizzleSchema(options, { provider, ...config });
	const adapter = drizzleAdapter(db, {
		provider,
		...config,
		schema: { ...tables, ...schema },
	})(options);
	const schemaCheck = schemaCheckFor(adapter);
	if (!schemaCheck) throw new Error("The adapter registered no check.");
	return { adapter, schemaCheck, run: async () => await schemaCheck() };
}

describe.each(["pg", "mysql", "sqlite"] as const)(
	"the database behind the Drizzle schema: %s",
	(provider) => {
		const database = databases[provider];
		beforeEach(() => database.create(), 60_000);

		it("passes when the schema was applied", async () => {
			const { schemaCheck, run } = check(provider);
			await expect(run()).resolves.toBeUndefined();
			expect(schemaCheck.source).toBe("drizzle-database");
		});

		it("names what a migration that was not applied would add", async () => {
			await database.run('alter table "user" drop column "email_verified"');
			await database.run('drop table "verification"');
			const error = await check(provider)
				.run()
				.catch((e: unknown) => e);
			expect(error).toMatchObject({
				code: "SCHEMA_MISMATCH",
				source: "drizzle-database",
				findings: [
					{ kind: "missing-column", table: "user", column: "email_verified" },
					{ kind: "missing-table", table: "verification" },
				],
			});
			expect(String(error)).toContain("drizzle-kit migrate");
		});

		it("names a required column only the database has, unless it has a default", async () => {
			await database.run(
				'alter table "user" add column "plan" varchar(20) not null default \'free\'',
			);
			await database.run('alter table "user" add column "note" varchar(20)');
			await expect(check(provider).run()).resolves.toBeUndefined();

			await database.run('drop table "verification"');
			await database.run(
				'create table "verification" ("id" varchar(36) primary key, "identifier" varchar(255) not null, "value" varchar(255) not null, "expires_at" int not null, "created_at" int not null, "updated_at" int not null, "issuer" varchar(20) not null)',
			);
			await expect(check(provider).run()).rejects.toMatchObject({
				findings: [
					{
						kind: "unexpected-required-column",
						table: "verification",
						column: "issuer",
					},
				],
			});
		});

		it("stops requests until the database has the schema", async () => {
			await database.run('alter table "user" drop column "image"');
			const { tables } = buildDrizzleSchema(options, { provider });
			const errors: unknown[] = [];
			const instance = (validateSchema?: false) =>
				entroAuth({
					...options,
					advanced: { database: { validateSchema } },
					onAPIError: { onError: (error) => void errors.push(error) },
					database: drizzleAdapter(database.connect(), {
						provider,
						schema: tables,
					}),
				});
			const request = () => new Request("http://localhost:3000/api/auth/ok");
			expect((await instance().handler(request())).status).toBe(500);
			expect(errors).toMatchObject([{ code: "SCHEMA_MISMATCH" }]);
			expect((await instance(false).handler(request())).status).toBe(200);
		});
	},
);

describe("the check on Postgres", () => {
	beforeEach(() => databases.pg.create(), 60_000);

	it("reads postgres.js, whose rows are the answer itself", async () => {
		await pgPool.query('alter table "user" drop column "image"');
		await expect(
			check("pg", drizzlePostgresJs({ client: sqlClient })).run(),
		).rejects.toMatchObject({
			findings: [{ kind: "missing-column", table: "user", column: "image" }],
		});
	});

	it("looks for the tables in the schema they are declared in", async () => {
		// The tables are in `public` only.
		await expect(
			check("pg", undefined, { schemaName: "auth" }).run(),
		).rejects.toMatchObject({
			findings: expect.arrayContaining([
				{ kind: "missing-table", table: "auth.user" },
			]),
		});
		// A `user` the search path does not reach is not the one in use.
		await pgPool.query(
			'create schema auth; alter table "user" set schema auth',
		);
		await expect(check("pg").run()).rejects.toMatchObject({
			findings: [{ kind: "missing-table", table: "user" }],
		});
		await pgPool.query(
			"alter table account set schema auth; alter table session set schema auth; alter table verification set schema auth",
		);
		await expect(
			check("pg", undefined, { schemaName: "auth" }).run(),
		).resolves.toBeUndefined();
	});

	it("wants the columns the application added to a table, too", async () => {
		const { tables } = buildDrizzleSchema(options, { provider: "pg" });
		const verification = pgTable("verification", {
			id: text().primaryKey(),
			identifier: text().notNull(),
			value: text().notNull(),
			expiresAt: text("expires_at").notNull(),
			createdAt: text("created_at").notNull(),
			updatedAt: text("updated_at").notNull(),
			region: text().notNull().default("eu"),
		});
		await expect(
			check("pg", undefined, {}, { ...tables, verification }).run(),
		).rejects.toMatchObject({
			findings: [
				{ kind: "missing-column", table: "verification", column: "region" },
			],
		});
	});

	it("sees the tables of another role, with row-level security on", async () => {
		await pgPool.query(
			`alter table "user" enable row level security;
			drop role if exists entro_auth_check;
			create role entro_auth_check login password 'check';
			grant usage on schema public to entro_auth_check`,
		);
		const url = new URL(pgUrl);
		url.username = "entro_auth_check";
		url.password = "check";
		const pool = new Pool({ connectionString: url.toString() });
		try {
			await expect(
				check("pg", drizzlePg({ client: pool }), {}).run(),
			).resolves.toBeUndefined();
		} finally {
			await pool.end();
			await pgPool.query(
				"drop owned by entro_auth_check; drop role entro_auth_check",
			);
		}
	});

	it("looks again after the adapter migrated the database", async () => {
		await pgPool.query('alter table "user" drop column "image"');
		const { adapter, run } = check("pg");
		await expect(run()).rejects.toMatchObject({ code: "SCHEMA_MISMATCH" });
		const plan = await adapter.getMigrations?.();
		await plan?.runMigrations();
		await expect(run()).resolves.toBeUndefined();
	});

	it("does not keep a database it could not reach as a verdict", async () => {
		const unreachable = new Pool({
			connectionString: "postgres://user:password@127.0.0.1:1/none",
		});
		const { run } = check("pg", drizzlePg({ client: unreachable }));
		await expect(run()).rejects.not.toMatchObject({ code: "SCHEMA_MISMATCH" });
		await unreachable.end();
	});

	it("reads a table declared in a schema of the application's own", async () => {
		const verification = pgSchema("auth").table("verification", {
			id: text().primaryKey(),
			identifier: text().notNull(),
			value: text().notNull(),
			expiresAt: text().notNull(),
			createdAt: text().notNull(),
			updatedAt: text().notNull(),
		});
		await pgPool.query(
			'create schema auth; create table auth.verification (id text primary key, identifier text not null, value text not null, "expiresAt" text not null, "createdAt" text not null)',
		);
		await expect(
			check("pg", undefined, {}, { verification }).run(),
		).rejects.toMatchObject({
			findings: [
				{
					kind: "missing-column",
					table: "auth.verification",
					column: "updatedAt",
				},
			],
		});
	});

	it("reads the names the casing helpers give columns", async () => {
		const verification = snakeCase.table("verification", {
			id: text().primaryKey(),
			identifier: text().notNull(),
			value: text().notNull(),
			expiresAt: text().notNull(),
			createdAt: text().notNull(),
			updatedAt: text().notNull(),
		});
		await expect(
			check("pg", undefined, {}, { verification }).run(),
		).resolves.toBeUndefined();
		await pgPool.query("alter table verification drop column expires_at");
		await expect(
			check("pg", undefined, {}, { verification }).run(),
		).rejects.toMatchObject({
			findings: [
				{ kind: "missing-column", table: "verification", column: "expires_at" },
			],
		});
	});
});

describe.each([
	{ named: "plural", config: { usePlural: true }, table: "users" },
	{
		named: "camelCase",
		config: { camelCase: true },
		table: "user",
		column: "emailVerified",
	},
	{
		named: "renamed",
		config: {},
		renamed: {
			user: { modelName: "member", fields: { emailVerified: "verified" } },
		},
		table: "member",
		column: "verified",
	},
])("tables with $named names", ({ config, renamed, table, column }) => {
	it("are found under the names the database has", async () => {
		await databases.sqlite.create();
		sqlite.close();
		await fs.rm(sqliteFile, { force: true });
		const named: EntroAuthOptions = { ...options, ...renamed };
		const { file } = await schemaFor(named, "sqlite", config);
		pushSchema(file, "sqlite", sqliteFile);
		sqlite = new DatabaseSync(sqliteFile);

		const { usePlural }: { usePlural?: boolean } = config;
		const { tables } = buildDrizzleSchema(named, {
			provider: "sqlite",
			...config,
		});
		const run = async () => {
			const adapter = drizzleAdapter(drizzleSqlite({ client: sqlite }), {
				provider: "sqlite",
				usePlural,
				schema: tables,
			})(named);
			await schemaCheckFor(adapter)?.();
		};
		await expect(run()).resolves.toBeUndefined();

		const dropped = column ?? "email_verified";
		sqlite.exec(`alter table "${table}" drop column "${dropped}"`);
		await expect(run()).rejects.toMatchObject({
			source: "drizzle-database",
			findings: [{ kind: "missing-column", table, column: dropped }],
		});
	}, 60_000);
});

it("says so when a driver's rows have no names", async () => {
	await databases.sqlite.create();
	const all = async (query: string, params: string[]) => {
		const statement = sqlite.prepare(query);
		statement.setReturnArrays(true);
		return statement.all(...params);
	};
	const db = drizzleSqliteProxy({
		all: all as never,
		get: all as never,
		run: all,
	});
	await expect(check("sqlite", db).run()).rejects.toThrow(
		"could not read this Drizzle driver's rows",
	);
}, 60_000);

it("is what the CLI's check schema reads", async () => {
	await databases.sqlite.create();
	const config = path.join(path.dirname(sqliteFile), "drizzle-check-auth.ts");
	await fs.writeFile(
		config,
		`import { DatabaseSync } from "node:sqlite";
import { buildDrizzleAdapter } from "@entro-auth/drizzle-adapter/build-schema";
import { drizzle } from "drizzle-orm/node-sqlite";
import { entroAuth } from "entro-auth";
const client = new DatabaseSync(${JSON.stringify(sqliteFile)});
export const auth = entroAuth({
	...${JSON.stringify(options)},
	database: buildDrizzleAdapter((relations) => drizzle({ client, relations }), { provider: "sqlite" }),
});
`,
	);
	const cli = path.join(
		import.meta.dirname,
		"../../../packages/cli/dist/index.mjs",
	);
	const run = () =>
		promisify(execFile)(process.execPath, [
			cli,
			"check",
			"schema",
			"--config",
			config,
		]);
	try {
		expect((await run()).stdout).toContain(
			"Schema check passed against the configured Drizzle schema and the live database.",
		);
		sqlite.exec('alter table "user" drop column "image"');
		await expect(run()).rejects.toMatchObject({
			code: 1,
			stderr: expect.stringContaining("drizzle-kit migrate"),
		});
	} finally {
		await fs.rm(config, { force: true });
	}
}, 60_000);
