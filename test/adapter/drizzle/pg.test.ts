import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import { buildDrizzleSchema } from "@entro-auth/drizzle-adapter/build-schema";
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
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { pushSchema, removeGeneratedSchemas, schemaFor } from "./schema";

/**
 * The shared adapter suites through `drizzleAdapter` on Postgres, with the
 * schema from `buildDrizzleSchema`. The tables are created from the file
 * `generateDrizzleSchema` writes, so the two are checked against each other.
 *
 * Needs the Postgres from docker-compose.yml: `docker compose up -d postgres`.
 * It creates a database of its own: `drizzle-kit push` reads the whole
 * catalog, and fails when another file drops a schema of the shared database
 * in the middle of that read.
 */
const adminUrl =
	process.env.DRIZZLE_PG_URL ??
	"postgres://user:password@localhost:5432/entro_auth";
const databaseName = "entro_auth_drizzle_pg";
const databaseUrl = new URL(adminUrl);
databaseUrl.pathname = `/${databaseName}`;
const url = databaseUrl.toString();

const admin = new Pool({ connectionString: adminUrl });
await admin.query(`drop database if exists ${databaseName} with (force)`);
await admin.query(`create database ${databaseName}`);
const pool = new Pool({ connectionString: url });

async function resetPublicSchema() {
	await pool.query("drop schema public cascade; create schema public;");
}

const { execute } = await testAdapter({
	adapter: async (options) => {
		const { tables, relations } = buildDrizzleSchema(options, {
			provider: "pg",
		});
		const schema = { ...tables, relations };
		return drizzleAdapter(drizzle({ client: pool, relations }), {
			debugLogs: { isRunningAdapterTests: true },
			schema,
			provider: "pg",
			transaction: true,
		});
	},
	async runMigrations(options) {
		await resetPublicSchema();
		const { file } = await schemaFor(options, "pg");
		pushSchema(file, "pg", url, "public");
	},
	prefixTests: "drizzle-pg",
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
		await pool.end();
		await removeGeneratedSchemas("pg");
		await admin.query(`drop database if exists ${databaseName} with (force)`);
		await admin.end();
	},
});

execute();
