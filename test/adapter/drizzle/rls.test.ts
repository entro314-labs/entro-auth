import { randomUUID } from "node:crypto";
import type { EntroAuthOptions } from "@entro-auth/core";
import { runWithAdapter, runWithTransaction } from "@entro-auth/core/context";
import type { DrizzleAdapterConfig } from "@entro-auth/drizzle-adapter";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import {
	buildDrizzleAdapter,
	buildDrizzleSchema,
} from "@entro-auth/drizzle-adapter/build-schema";
import { drizzle } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePostgresJs } from "drizzle-orm/postgres-js";
import { entroAuth } from "entro-auth";
import { Pool } from "pg";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * The `rls` option against the Postgres from docker-compose.yml
 * (`docker compose up -d postgres`). The tables have FORCE ROW LEVEL SECURITY
 * and the adapter connects as a role that is neither superuser nor BYPASSRLS,
 * so a query without the settings sees nothing and writes nothing.
 */
const adminUrl =
	process.env.DRIZZLE_PG_URL ??
	"postgres://user:password@localhost:5432/entro_auth";
// One schema, one login role and one role to switch to per run.
const namespace = `drizzle_rls_${randomUUID().replaceAll("-", "_")}`;
const serviceRole = `${namespace}_svc`;
const options = {
	secret: "test-secret-that-is-at-least-32-chars-long!!",
	baseURL: "http://localhost:3000",
	emailAndPassword: { enabled: true },
} satisfies EntroAuthOptions;
const config = {
	provider: "pg",
	schemaName: namespace,
} satisfies DrizzleAdapterConfig;
const { tables, relations } = buildDrizzleSchema(options, config);
const schema = { ...tables, relations };

const claims = { "request.jwt.claims": { app_role: "system" } };
const policies = {
	claims:
		"nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'app_role' = 'system'",
	setting: "current_setting('app.role', true) = 'service'",
};

const appUrl = new URL(adminUrl);
appUrl.username = namespace;
appUrl.password = "password";

const admin = new Pool({ connectionString: adminUrl });
// One connection, as behind a pooler: a transaction opened inside another one
// would wait for it forever, and a setting that outlived its transaction would
// still be there for the next query.
const pool = new Pool({ connectionString: appUrl.toString(), max: 1 });
const db = drizzle({ client: pool, relations });

beforeAll(async () => {
	await admin.query(
		`create role ${namespace} login password 'password' nosuperuser nobypassrls`,
	);
	await admin.query(`create role ${serviceRole} nologin nobypassrls`);
	// Without INHERIT, the service role's policy applies only after switching to it.
	await admin.query(
		`grant ${serviceRole} to ${namespace} with inherit false, set true`,
	);
	const owner = entroAuth({
		...options,
		database: buildDrizzleAdapter(
			(built) => drizzle({ client: admin, relations: built }),
			config,
		),
	});
	await (await owner.$context).runMigrations();
	await admin.query(
		`grant usage on schema ${namespace} to ${namespace}, ${serviceRole}`,
	);
	const { rows } = await admin.query<{ tablename: string }>(
		"select tablename from pg_tables where schemaname = $1",
		[namespace],
	);
	expect(rows.length).toBeGreaterThan(0);
	for (const { tablename } of rows) {
		const table = `${namespace}."${tablename}"`;
		await admin.query(`alter table ${table} enable row level security`);
		await admin.query(`alter table ${table} force row level security`);
		for (const [name, policy] of Object.entries(policies)) {
			await admin.query(
				`create policy ${name} on ${table} to ${namespace} using (${policy}) with check (${policy})`,
			);
		}
		await admin.query(
			`create policy service on ${table} to ${serviceRole} using (true) with check (true)`,
		);
		await admin.query(
			`grant select, insert, update, delete on ${table} to ${namespace}, ${serviceRole}`,
		);
	}
});

afterAll(async () => {
	await pool.end();
	await admin.query(`drop schema if exists ${namespace} cascade`);
	await admin.query(`drop role if exists ${namespace}`);
	await admin.query(`drop role if exists ${serviceRole}`);
	await admin.end();
});

const newUser = () => ({
	name: "Ada",
	email: `${randomUUID()}@example.com`,
	emailVerified: false,
	createdAt: new Date(),
	updatedAt: new Date(),
});
const byEmail = (email: string) => ({
	model: "user",
	where: [{ field: "email", value: email }],
});

describe("drizzleAdapter with rls", () => {
	it("cannot read or write forced tables without the settings", async () => {
		const adapter = drizzleAdapter(db, { ...config, schema })(options);
		await expect(
			adapter.create({ model: "user", data: newUser() }),
		).rejects.toMatchObject({
			cause: { message: expect.stringContaining("row-level security") },
		});
		await expect(adapter.count({ model: "user" })).resolves.toBe(0);
	});

	it.each([
		["a JSON setting", claims],
		["a plain setting", { "app.role": "service" }],
		["a database role", { role: serviceRole }],
	])(
		"runs every operation under %s, and leaves none behind",
		async (_, rls) => {
			const adapter = drizzleAdapter(db, { ...config, schema, rls })(options);
			const user = newUser();
			const { id } = await adapter.create<{ id: string }>({
				model: "user",
				data: user,
			});
			const where = [{ field: "id", value: id }];
			await expect(
				adapter.findOne<{ email: string }>({ model: "user", where }),
			).resolves.toMatchObject({ email: user.email });
			await expect(
				adapter.findMany({ model: "user", where }),
			).resolves.toHaveLength(1);
			await expect(
				adapter.update({ model: "user", where, update: { name: "Grace" } }),
			).resolves.toMatchObject({ name: "Grace" });
			await expect(
				adapter.updateMany({ model: "user", where, update: { name: "Joan" } }),
			).resolves.toBe(1);
			await expect(
				adapter.incrementOne({
					model: "user",
					where,
					increment: {},
					set: { name: "Mary" },
				}),
			).resolves.toMatchObject({ name: "Mary" });

			// The one connection is back in the pool, without the settings.
			const { rows } = await pool.query(
				`select count(*)::int as count, current_user as role from ${namespace}."user"`,
			);
			expect(rows).toEqual([{ count: 0, role: namespace }]);

			await expect(
				adapter.consumeOne({ model: "user", where }),
			).resolves.toMatchObject({ id });
			await expect(adapter.count({ model: "user", where })).resolves.toBe(0);
		},
	);

	it("calls a function again for each transaction", async () => {
		let calls = 0;
		const adapter = drizzleAdapter(db, {
			...config,
			schema,
			rls: () => {
				calls++;
				return claims;
			},
		})(options);
		await adapter.count({ model: "user" });
		await adapter.transaction(async (trx) => {
			await trx.count({ model: "user" });
			await trx.count({ model: "user" });
		});
		expect(calls).toBe(2);
	});

	it("runs without settings when a function gives none", async () => {
		const adapter = drizzleAdapter(db, { ...config, schema, rls: () => ({}) })(
			options,
		);
		await expect(adapter.count({ model: "user" })).resolves.toBe(0);
	});

	it("still reports a schema that lacks a table", async () => {
		const adapter = drizzleAdapter(db, {
			...config,
			schema: { ...schema, user: undefined },
			rls: claims,
		})(options);
		await expect(
			runWithTransaction(adapter, () => adapter.count({ model: "user" })),
		).rejects.toThrow(/Missing tables\s+user/);
	});

	it("keeps a transaction of the library in one, also for the adapter called inside it", async () => {
		const adapter = drizzleAdapter(db, { ...config, schema, rls: claims })(
			options,
		);
		const user = newUser();
		await expect(
			runWithAdapter(adapter, () =>
				runWithTransaction(adapter, async () => {
					await adapter.create({ model: "user", data: user });
					await expect(adapter.count(byEmail(user.email))).resolves.toBe(1);
					throw new Error("roll back");
				}),
			),
		).rejects.toThrow("roll back");
		await expect(adapter.count(byEmail(user.email))).resolves.toBe(0);
	});

	it("signs a user up and in, on postgres-js through buildDrizzleAdapter", async () => {
		const client = postgres(appUrl.toString(), { max: 1, prepare: false });
		try {
			const auth = entroAuth({
				...options,
				advanced: { database: { joins: true } },
				database: buildDrizzleAdapter(
					(built) => drizzlePostgresJs({ client, relations: built }),
					{ ...config, rls: claims },
				),
			});
			const { email } = newUser();
			const password = "correct horse battery staple";
			await auth.api.signUpEmail({ body: { email, password, name: "Ada" } });
			const { headers } = await auth.api.signInEmail({
				body: { email, password },
				returnHeaders: true,
			});
			const cookie = headers
				.getSetCookie()
				.map((value) => value.split(";")[0])
				.join("; ");
			const session = await auth.api.getSession({
				headers: new Headers({ cookie }),
			});
			expect(session?.user.email).toBe(email);
		} finally {
			await client.end();
		}
	});
});
