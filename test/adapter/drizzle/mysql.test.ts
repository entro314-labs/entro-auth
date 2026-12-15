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
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2/promise";
import { pushSchema, removeGeneratedSchemas, schemaFor } from "./schema";

/**
 * The shared adapter suites through `drizzleAdapter` on MySQL, with the
 * schema from `buildDrizzleSchema`. The tables are created from the file
 * `generateDrizzleSchema` writes, so the two are checked against each other.
 *
 * Needs the MySQL from docker-compose.yml: `docker compose up -d mysql`.
 * It drops and recreates the `entro_auth` database while it runs.
 */
const database = "entro_auth";
const url =
	process.env.DRIZZLE_MYSQL_URL ??
	`mysql://user:password@127.0.0.1:3306/${database}`;
const pool = createPool({ uri: url, timezone: "Z" });

async function resetDatabase() {
	await pool.query(`drop database if exists ${database}`);
	await pool.query(`create database ${database}`);
	await pool.query(`use ${database}`);
}

const { execute } = await testAdapter({
	adapter: async (options) => {
		const { tables, relations } = buildDrizzleSchema(options, {
			provider: "mysql",
		});
		const schema = { ...tables, relations };
		return drizzleAdapter(drizzle({ client: pool, relations }), {
			debugLogs: { isRunningAdapterTests: true },
			schema,
			provider: "mysql",
			transaction: true,
		});
	},
	async runMigrations(options) {
		await resetDatabase();
		const { file } = await schemaFor(options, "mysql");
		pushSchema(file, "mysql", url);
	},
	prefixTests: "drizzle-mysql",
	tests: [
		normalTestSuite(),
		transactionsTestSuite(),
		authFlowTestSuite(),
		numberIdTestSuite(),
		joinsTestSuite(),
		uuidTestSuite(),
		// MySQL's default collation compares without case.
		caseInsensitiveTestSuite({
			disableTests: {
				"findOne - eq with mode sensitive (default) should not match different case": true,
			},
		}),
	],
	async onFinish() {
		await pool.end();
		await removeGeneratedSchemas("mysql");
	},
});

execute();
