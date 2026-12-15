import type { EntroAuthOptions } from "@entro-auth/core";
import type { DBAdapterMigrationPlan } from "@entro-auth/core/db/adapter";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import {
	buildDrizzleAdapter,
	buildDrizzleSchema,
} from "@entro-auth/drizzle-adapter/build-schema";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { boolean, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { drizzle as drizzlePostgresJs } from "drizzle-orm/postgres-js";
import { entroAuth } from "entro-auth";
import { getMigrations, UnsafeMigrationError } from "entro-auth/db/migration";
import { username } from "entro-auth/plugins";
import { Pool } from "pg";
import postgres from "postgres";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

/**
 * `runMigrations()` and the CLI's `migrate` through the Drizzle adapter on
 * Postgres, planned by drizzle-kit and held to the Kysely migrations'
 * contract.
 *
 * Needs the Postgres from docker-compose.yml: `docker compose up -d postgres`.
 * It creates a database of its own, so it can run beside the adapter suites.
 */
const adminUrl =
	process.env.DRIZZLE_PG_URL ??
	"postgres://user:password@localhost:5432/entro_auth";
const databaseName = "entro_auth_drizzle_migrate";
const url = new URL(adminUrl);
url.pathname = `/${databaseName}`;

const admin = new Pool({ connectionString: adminUrl });
await admin.query(`drop database if exists ${databaseName} with (force)`);
await admin.query(`create database ${databaseName}`);
const pool = new Pool({ connectionString: url.toString() });
const db = drizzlePg({ client: pool });

afterAll(async () => {
	await pool.end();
	// The pool's connections close a moment after `end()` resolves; a forced
	// drop would cut them off mid-close.
	for (let attempt = 0; ; attempt++) {
		try {
			await admin.query(`drop database if exists ${databaseName}`);
			break;
		} catch (error) {
			if (attempt === 50) throw error;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
	}
	await admin.end();
});

beforeEach(async () => {
	await pool.query(
		"drop schema if exists public cascade; create schema public; drop schema if exists auth cascade;",
	);
});

const plan = (
	options: EntroAuthOptions,
	config: Partial<Parameters<typeof drizzleAdapter>[1]> = {},
	database: Parameters<typeof drizzleAdapter>[0] = db,
): Promise<DBAdapterMigrationPlan> => {
	const adapter = drizzleAdapter(database, { provider: "pg", ...config })(
		options,
	);
	if (!adapter.getMigrations) throw new Error("No getMigrations on Postgres.");
	return adapter.getMigrations();
};

async function columns(table: string, schema = "public") {
	const { rows } = await pool.query<{ column_name: string }>(
		"select column_name from information_schema.columns where table_schema = $1 and table_name = $2 order by column_name",
		[schema, table],
	);
	return rows.map((row) => row.column_name);
}

async function tables(schema = "public") {
	const { rows } = await pool.query<{ table_name: string }>(
		"select table_name from information_schema.tables where table_schema = $1 order by table_name",
		[schema],
	);
	return rows.map((row) => row.table_name);
}

describe("Drizzle migrations on Postgres", () => {
	it("creates the auth tables through runMigrations(), then has nothing left to do", async () => {
		const options = { emailAndPassword: { enabled: true } };
		const { tables: authTables, relations } = buildDrizzleSchema(options, {
			provider: "pg",
		});
		const auth = entroAuth({
			...options,
			database: drizzleAdapter(drizzlePg({ client: pool, relations }), {
				provider: "pg",
				schema: { ...authTables, relations },
			}),
		});
		await (await auth.$context).runMigrations();
		expect(await tables()).toEqual([
			"account",
			"session",
			"user",
			"verification",
		]);
		const second = await plan({});
		expect(second).toMatchObject({ statements: [], unsafeChanges: [] });

		// The tables work: a sign-up writes a user, an account and a session.
		const result = await auth.api.signUpEmail({
			body: { email: "a@example.com", password: "password1234", name: "A" },
		});
		expect(result.user.email).toBe("a@example.com");
	});

	it("leaves the application's own tables alone", async () => {
		await (await plan({})).runMigrations();
		await pool.query(
			'create table app_note (id text primary key, user_id text references "user"(id), body text)',
		);
		const next = await plan({});
		expect(next.statements).toEqual([]);
		expect(next.leftAlone).toEqual([]);
		expect(await tables()).toContain("app_note");
	});

	it("adds a plugin's column, and leaves it with its data when the plugin goes", async () => {
		await (await plan({})).runMigrations();
		const withUsername = await plan({ plugins: [username()] });
		expect(withUsername.unsafeChanges).toEqual([]);
		expect(withUsername.statements.join("\n")).toMatch(/ADD COLUMN "username"/);
		await withUsername.runMigrations();
		await pool.query(
			`insert into "user" (id, name, email, email_verified, username) values ('u1', 'U', 'u@example.com', false, 'kept')`,
		);

		const without = await plan({});
		expect(without.unsafeChanges).toEqual([]);
		expect(without.statements).toEqual([]);
		expect(without.leftAlone?.join("\n")).toMatch(/username/);
		await without.runMigrations();
		const { rows } = await pool.query('select username from "user"');
		expect(rows).toEqual([{ username: "kept" }]);
	});

	it("refuses a required column without a default on a populated table, with the Kysely message, and runs nothing", async () => {
		await (await plan({})).runMigrations();
		const options: EntroAuthOptions = {
			user: { additionalFields: { team: { type: "string", required: true } } },
		};

		// An empty table takes the column.
		const empty = await plan(options);
		expect(empty.unsafeChanges).toEqual([]);

		await pool.query(
			`insert into "user" (id, name, email, email_verified) values ('u1', 'U', 'u@example.com', false)`,
		);
		const populated = await plan(options);
		expect(populated.unsafeChanges).toEqual([
			expect.stringContaining(
				'Cannot add required column "team" to populated table "user": the schema declares no default value',
			),
		]);
		await expect(populated.runMigrations()).rejects.toThrow(
			"The migration was refused, and nothing ran",
		);
		expect(await columns("user")).not.toContain("team");

		const built = buildDrizzleSchema(options, { provider: "pg" });
		const auth = entroAuth({
			...options,
			database: drizzleAdapter(
				drizzlePg({ client: pool, relations: built.relations }),
				{
					provider: "pg",
					schema: { ...built.tables, relations: built.relations },
				},
			),
		});
		const refusal = (await auth.$context).runMigrations();
		await expect(refusal).rejects.toBeInstanceOf(UnsafeMigrationError);
		await expect(refusal).rejects.toThrow('Cannot add required column "team"');
	});

	it("migrates the application's own tables, columns it added included", async () => {
		const built = buildDrizzleSchema({}, { provider: "pg" });
		const user = pgTable("user", {
			id: text("id").primaryKey(),
			name: text("name").notNull(),
			email: text("email").notNull().unique(),
			emailVerified: boolean("email_verified").default(false).notNull(),
			image: text("image"),
			createdAt: timestamp("created_at").defaultNow().notNull(),
			updatedAt: timestamp("updated_at").defaultNow().notNull(),
			nickname: text("nickname"),
		});
		await (
			await plan({}, { schema: { ...built.tables, user } })
		).runMigrations();
		expect(await columns("user")).toContain("nickname");
	});

	it("creates the tables in a Postgres schema of their own", async () => {
		await (await plan({}, { schemaName: "auth" })).runMigrations();
		expect(await tables("auth")).toEqual([
			"account",
			"session",
			"user",
			"verification",
		]);
		expect(await tables()).toEqual([]);
	});

	it("migrates tables the built-in Kysely migrations made, leaving their own defaults and timestamp type alone", async () => {
		// The tables as an application that connected through Kysely has them:
		// camelCase columns, `timestamptz`, the Kysely migrations' defaults.
		await (await getMigrations({ database: pool })).runMigrations();
		const config = { camelCase: true };

		const same = await plan({}, config);
		expect(same.unsafeChanges).toEqual([]);
		expect(same.statements).toEqual([]);
		expect(same.leftAlone?.join("\n")).toMatch(/timestamp/);

		const withUsername = await plan({ plugins: [username()] }, config);
		expect(withUsername.unsafeChanges).toEqual([]);
		expect(withUsername.statements.join("\n")).toMatch(/ADD COLUMN "username"/);
		await withUsername.runMigrations();
		expect(await columns("user")).toContain("username");
		const { rows } = await pool.query<{ data_type: string }>(
			"select data_type from information_schema.columns where table_name = 'user' and column_name = 'createdAt'",
		);
		expect(rows).toEqual([{ data_type: "timestamp with time zone" }]);
	});

	it("stores array fields as JSON in tables the built-in Kysely migrations made", async () => {
		const options: EntroAuthOptions = {
			user: {
				additionalFields: {
					tags: { type: "string[]", required: false },
					scores: { type: "number[]", required: false },
				},
			},
		};
		await (await getMigrations({ ...options, database: pool })).runMigrations();
		const adapter = buildDrizzleAdapter(
			(relations) => drizzlePg({ client: pool, relations }),
			{ provider: "pg", camelCase: true, arrays: "json" },
		)(options);
		const created = await adapter.create<{ id: string }>({
			model: "user",
			data: {
				name: "A",
				email: "arrays@example.com",
				emailVerified: false,
				tags: ["a", "b"],
				scores: [1, 2],
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});
		const found = await adapter.findOne<{ tags: string[]; scores: number[] }>({
			model: "user",
			where: [{ field: "id", value: created.id }],
		});
		expect(found).toMatchObject({ tags: ["a", "b"], scores: [1, 2] });
		const { rows } = await pool.query(
			'select jsonb_typeof(tags) as tags, jsonb_typeof(scores) as scores from "user"',
		);
		expect(rows).toEqual([{ tags: "array", scores: "array" }]);
		expect(
			(await plan(options, { camelCase: true, arrays: "json" })).unsafeChanges,
		).toEqual([]);
	});

	it("leaves row-level security and its policies on the auth tables alone", async () => {
		await (await plan({})).runMigrations();
		await pool.query(`
			alter table "user" enable row level security;
			alter table "user" force row level security;
			create policy own_rows on "user" using (true);
		`);
		const next = await plan({});
		expect(next.unsafeChanges).toEqual([]);
		expect(next.statements).toEqual([]);
		expect(next.leftAlone?.join("\n")).toMatch(/ROW LEVEL SECURITY/);
		await next.runMigrations();
		const { rows } = await pool.query<{ rls: boolean; forced: boolean }>(
			"select relrowsecurity as rls, relforcerowsecurity as forced from pg_class where relname = 'user'",
		);
		expect(rows).toEqual([{ rls: true, forced: true }]);
	});

	it("refuses a change of a column's type to one it cannot hold", async () => {
		await (await plan({})).runMigrations();
		await pool.query(
			'alter table "user" alter column "image" type integer using null',
		);
		const next = await plan({});
		expect(next.unsafeChanges).toEqual([expect.stringContaining('"image"')]);
	});

	it("runs on postgres-js as well", async () => {
		const client = postgres(url.toString(), { max: 1 });
		try {
			const database = drizzlePostgresJs({ client });
			await (await plan({}, {}, database)).runMigrations();
			expect(await tables()).toContain("user");
			expect(await plan({}, {}, database)).toMatchObject({
				statements: [],
				unsafeChanges: [],
			});
		} finally {
			await client.end();
		}
	});
});
