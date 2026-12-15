import { buildDrizzleAdapter } from "@entro-auth/drizzle-adapter/build-schema";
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
import { pushSchema, removeGeneratedSchemas, schemaFor } from "./schema";

/**
 * The shared adapter suites through `buildDrizzleAdapter` on postgres-js: no
 * schema file, the auth tables in a Postgres schema of their own, and the
 * application's client shared with the adapter.
 *
 * Needs the Postgres from docker-compose.yml: `docker compose up -d postgres`.
 * It creates a database of its own, so it can run beside the other suites.
 */
const adminUrl =
	process.env.DRIZZLE_PG_URL ??
	"postgres://user:password@localhost:5432/entro_auth";
const databaseName = "entro_auth_drizzle_postgres_js";
const url = new URL(adminUrl);
url.pathname = `/${databaseName}`;
const schemaName = "auth";

const admin = new Pool({ connectionString: adminUrl });
await admin.query(`drop database if exists ${databaseName} with (force)`);
await admin.query(`create database ${databaseName}`);
const client = postgres(url.toString(), { max: 3, prepare: false });

const { execute } = await testAdapter({
	adapter: async () =>
		buildDrizzleAdapter((relations) => drizzle({ client, relations }), {
			debugLogs: { isRunningAdapterTests: true },
			provider: "pg",
			schemaName,
			transaction: true,
		}),
	async runMigrations(options) {
		await client.unsafe(
			`drop schema if exists ${schemaName} cascade; create schema ${schemaName};`,
		);
		const { file } = await schemaFor(options, "pg", { schemaName });
		pushSchema(file, "pg", url.toString(), schemaName);
	},
	prefixTests: "drizzle-postgres-js",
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
		await removeGeneratedSchemas("pg");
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
	},
});

execute();
