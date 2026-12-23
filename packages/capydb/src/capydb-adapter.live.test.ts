import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
	createDb,
	installTimestampParsers,
	NestedDbTransactionError,
	withSupabaseJwtClaims,
} from "@capydb/drizzle";
import type { EntroAuthOptions } from "@entro-auth/core";
import { runWithAdapter, runWithTransaction } from "@entro-auth/core/context";
import { schemaCheckFor } from "@entro-auth/core/db/internal";
import { generateDrizzleSchema } from "@entro-auth/drizzle-adapter/generate-schema";
import { entroAuth } from "entro-auth";
import { getMigrations } from "entro-auth/db/migration";
import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CapydbDatabase } from "./capydb-adapter";
import { capydbAdapter } from "./capydb-adapter";

/**
 * Runs against the Postgres from this repository's docker-compose.yml
 * (`docker compose up -d postgres`). The tables have FORCE ROW LEVEL SECURITY
 * and the adapter connects as a role that is neither superuser nor BYPASSRLS,
 * so a query outside the configured context sees nothing and writes nothing.
 */
const adminUrl =
	process.env.CAPYDB_TEST_DATABASE_URL ??
	"postgres://user:password@localhost:5432/entro_auth";

// One schema and one login role per run; the role's search_path points at it.
const namespace = `capydb_test_${randomUUID().replaceAll("-", "_")}`;
const secret = "test-secret-that-is-at-least-32-chars-long!!";
const options = {
	secret,
	baseURL: "http://localhost:3000",
	emailAndPassword: { enabled: true },
} satisfies EntroAuthOptions;

const systemClaims = { app_role: "system" };
const usingSystemClaims = `nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'app_role' = 'system'`;
const usingServiceRole = `current_setting('app.role', true) = 'service'`;

let admin: Pool;
let db: CapydbDatabase & { $client: { end: () => Promise<void> } };
let schema: Record<string, unknown>;
let schemaFile: string;

beforeAll(async () => {
	admin = new Pool({
		connectionString: adminUrl,
		options: `-c search_path=${namespace}`,
	});
	await admin.query(`create schema ${namespace}`);
	const { runMigrations } = await getMigrations({
		...options,
		database: {
			db: new Kysely({ dialect: new PostgresDialect({ pool: admin }) }),
			type: "postgres",
		},
	});
	await runMigrations();

	await admin.query(
		`create role ${namespace} login password 'password' nosuperuser nobypassrls`,
	);
	await admin.query(`alter role ${namespace} set search_path to ${namespace}`);
	await admin.query(`grant usage on schema ${namespace} to ${namespace}`);
	const { rows: tables } = await admin.query<{ tablename: string }>(
		"select tablename from pg_tables where schemaname = $1",
		[namespace],
	);
	for (const { tablename } of tables) {
		const table = `${namespace}."${tablename}"`;
		await admin.query(`alter table ${table} enable row level security`);
		await admin.query(`alter table ${table} force row level security`);
		await admin.query(
			`create policy system_claims on ${table} to ${namespace} using (${usingSystemClaims}) with check (${usingSystemClaims})`,
		);
		await admin.query(
			`create policy service_role on ${table} to ${namespace} using (${usingServiceRole}) with check (${usingServiceRole})`,
		);
		await admin.query(
			`grant select, insert, update, delete on ${table} to ${namespace}`,
		);
	}

	// The migrations above name columns as the fields are named.
	const generated = await generateDrizzleSchema({
		options,
		provider: "pg",
		camelCase: true,
		adapterConfig: { provider: "pg", camelCase: true },
	});
	const cacheDir = path.join(import.meta.dirname, "../node_modules/.cache");
	await fs.mkdir(cacheDir, { recursive: true });
	schemaFile = path.join(cacheDir, `${namespace}.ts`);
	await fs.writeFile(schemaFile, generated.code ?? "");
	schema = await import(schemaFile);

	const appUrl = new URL(adminUrl);
	appUrl.username = namespace;
	appUrl.password = "password";
	// `pooled` gives the transaction-pooler defaults: no prepared statements
	// and a single connection, so a nested transaction would deadlock here.
	db = createDb({
		connectionString: appUrl.toString(),
		pooled: true,
		relations: schema.authRelations as never,
	});
	installTimestampParsers(db.$client as never);
});

afterAll(async () => {
	await db?.$client.end();
	if (schemaFile) await fs.rm(schemaFile, { force: true });
	await admin.query(`drop schema if exists ${namespace} cascade`);
	await admin.query(`drop role if exists ${namespace}`);
	await admin.end();
});

const newUser = () => ({
	name: "Ada",
	email: `${randomUUID()}@example.com`,
	emailVerified: false,
	createdAt: new Date(),
	updatedAt: new Date(),
});

describe("capydbAdapter on a database with forced row-level security", () => {
	it("cannot read or write without a context", async () => {
		const adapter = capydbAdapter(db, { schema })(options);

		await expect(
			adapter.create({ model: "user", data: newUser() }),
		).rejects.toMatchObject({
			cause: { message: expect.stringContaining("row-level security") },
		});
		await expect(adapter.count({ model: "user" })).resolves.toBe(0);
	});

	it("runs every operation under the configured claims", async () => {
		const adapter = capydbAdapter(db, {
			schema,
			rls: { claims: systemClaims },
		})(options);

		const created = await adapter.create<{ id: string; email: string }>({
			model: "user",
			data: newUser(),
		});
		const where = [{ field: "id", value: created.id }];
		await expect(
			adapter.findOne<{ email: string }>({ model: "user", where }),
		).resolves.toMatchObject({ email: created.email });
		await expect(
			adapter.update<{ name: string }>({
				model: "user",
				where,
				update: { name: "Grace" },
			}),
		).resolves.toMatchObject({ name: "Grace" });
		await expect(adapter.count({ model: "user", where })).resolves.toBe(1);
		await adapter.delete({ model: "user", where });
		await expect(adapter.count({ model: "user", where })).resolves.toBe(0);
	});

	it("supports the app.* settings convention", async () => {
		const adapter = capydbAdapter(db, {
			schema,
			rls: { context: { role: "service" } },
		})(options);

		const created = await adapter.create<{ id: string }>({
			model: "user",
			data: newUser(),
		});
		await expect(
			adapter.count({
				model: "user",
				where: [{ field: "id", value: created.id }],
			}),
		).resolves.toBe(1);
	});

	it("resolves the context again for each operation", async () => {
		let calls = 0;
		const adapter = capydbAdapter(db, {
			schema,
			rls: {
				claims: () => {
					calls++;
					return systemClaims;
				},
			},
		})(options);

		await adapter.count({ model: "user" });
		await adapter.count({ model: "user" });
		expect(calls).toBe(2);
	});

	it("keeps a core transaction in one block and rolls it back as a whole", async () => {
		const adapter = capydbAdapter(db, {
			schema,
			rls: { claims: systemClaims },
		})(options);
		const user = newUser();

		await expect(
			adapter.transaction(async (trx) => {
				await trx.create({ model: "user", data: user });
				// Visible to the same block, on the single pooled connection.
				expect(
					await trx.count({
						model: "user",
						where: [{ field: "email", value: user.email }],
					}),
				).toBe(1);
				throw new Error("roll back");
			}),
		).rejects.toThrow("roll back");
		await expect(
			adapter.count({
				model: "user",
				where: [{ field: "email", value: user.email }],
			}),
		).resolves.toBe(0);
	});

	it("joins core's open transaction when the adapter itself is called inside it", async () => {
		const adapter = capydbAdapter(db, {
			schema,
			rls: { claims: systemClaims },
		})(options);
		const user = newUser();

		// Plugins reach for `ctx.context.adapter` inside a transaction. On the
		// pooler's single connection a second block could never start.
		await expect(
			runWithAdapter(adapter, () =>
				runWithTransaction(adapter, async () => {
					await adapter.create({ model: "user", data: user });
					throw new Error("roll back");
				}),
			),
		).rejects.toThrow("roll back");
		await expect(
			adapter.count({
				model: "user",
				where: [{ field: "email", value: user.email }],
			}),
		).resolves.toBe(0);
	});

	it("refuses to open its block inside an application block", async () => {
		const adapter = capydbAdapter(db, {
			schema,
			rls: { claims: systemClaims },
		})(options);

		await expect(
			withSupabaseJwtClaims(db, systemClaims, () =>
				adapter.count({ model: "user" }),
			),
		).rejects.toThrow(NestedDbTransactionError);
	});

	it("returns dates when the client parses timestamps as ISO strings", async () => {
		const adapter = capydbAdapter(db, {
			schema,
			rls: { claims: systemClaims },
		})(options);
		const user = newUser();

		const created = await adapter.create<{ id: string; createdAt: Date }>({
			model: "user",
			data: user,
		});
		const found = await adapter.findOne<{ createdAt: Date }>({
			model: "user",
			where: [{ field: "id", value: created.id }],
		});
		expect(found?.createdAt).toBeInstanceOf(Date);
		expect(found?.createdAt.getTime()).toBe(user.createdAt.getTime());
	});

	it("checks the live tables without the context they are read under", async () => {
		const check = schemaCheckFor(
			capydbAdapter(db, { schema, rls: { claims: systemClaims } })(options),
		);
		await expect(check?.()).resolves.toBeUndefined();
		expect(check?.source).toBe("drizzle-database");

		await admin.query('alter table verification rename to "verification_old"');
		try {
			await expect(
				schemaCheckFor(capydbAdapter(db, { schema })(options))?.(),
			).rejects.toMatchObject({
				source: "drizzle-database",
				findings: [{ kind: "missing-table", table: "verification" }],
			});
		} finally {
			await admin.query(
				'alter table "verification_old" rename to verification',
			);
		}
	});

	it("signs a user up and in through entroAuth", async () => {
		const auth = entroAuth({
			...options,
			database: capydbAdapter(db, { schema, rls: { claims: systemClaims } }),
		});
		const email = `${randomUUID()}@example.com`;
		const password = "correct horse battery staple";

		await auth.api.signUpEmail({ body: { email, password, name: "Ada" } });
		const signIn = await auth.api.signInEmail({
			body: { email, password },
			returnHeaders: true,
		});
		const cookie = signIn.headers
			.getSetCookie()
			.map((value) => value.split(";")[0])
			.join("; ");

		const session = await auth.api.getSession({
			headers: new Headers({ cookie }),
		});
		expect(session?.user.email).toBe(email);
	});

	describe("when a scale-to-zero pause cut the connection", () => {
		/** Fails the first transaction the way a paused cell does. */
		const pausedOnce = (method: "transaction" | "execute" = "transaction") => {
			let failed = false;
			return new Proxy(db, {
				get(target, property) {
					const value: unknown = Reflect.get(target, property, target);
					if (property !== method || failed) {
						return typeof value === "function" ? value.bind(target) : value;
					}
					return () => {
						failed = true;
						return Promise.reject(
							Object.assign(
								new Error(
									"terminating connection due to administrator command",
								),
								{ code: "57P01" },
							),
						);
					};
				},
			});
		};

		it("retries a read", async () => {
			const adapter = capydbAdapter(pausedOnce(), {
				schema,
				rls: { claims: systemClaims },
			})(options);

			await expect(adapter.count({ model: "user" })).resolves.toEqual(
				expect.any(Number),
			);
		});

		it("retries the schema check", async () => {
			const adapter = capydbAdapter(pausedOnce("execute"), { schema })(options);
			await expect(schemaCheckFor(adapter)?.()).resolves.toBeUndefined();
		});

		it("does not retry a write", async () => {
			const adapter = capydbAdapter(pausedOnce(), {
				schema,
				rls: { claims: systemClaims },
			})(options);
			const user = newUser();

			await expect(
				adapter.create({ model: "user", data: user }),
			).rejects.toMatchObject({ code: "57P01" });
			await expect(
				adapter.count({
					model: "user",
					where: [{ field: "email", value: user.email }],
				}),
			).resolves.toBe(0);
		});
	});
});
