import fs from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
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
import { drizzle } from "drizzle-orm/node-sqlite";
import { pushSchema, removeGeneratedSchemas, schemaFor } from "./schema";

/** The shared adapter suites through `drizzleAdapter` on `node:sqlite`, with the
 * schema from `buildDrizzleSchema`. The tables are created from the file
 * `generateDrizzleSchema` writes, so the two are checked against each other. */
const file = path.join(
	import.meta.dirname,
	"../../node_modules/.cache/drizzle-adapter-sqlite.db",
);
let client: DatabaseSync | undefined;

async function resetDatabase() {
	client?.close();
	await fs.mkdir(path.dirname(file), { recursive: true });
	await fs.rm(file, { force: true });
	client = new DatabaseSync(file);
	return client;
}

const { execute } = await testAdapter({
	adapter: async (options) => {
		const { tables, relations } = buildDrizzleSchema(options, {
			provider: "sqlite",
		});
		const schema = { ...tables, relations };
		client ??= await resetDatabase();
		return drizzleAdapter(drizzle({ client, relations }), {
			debugLogs: { isRunningAdapterTests: true },
			schema,
			provider: "sqlite",
			// Left off: Drizzle's synchronous SQLite drivers commit before an
			// async callback settles, so a rollback would not happen (BACKLOG.md).
		});
	},
	async runMigrations(options) {
		await resetDatabase();
		const { file: schemaFile } = await schemaFor(options, "sqlite");
		pushSchema(schemaFile, "sqlite", file);
	},
	prefixTests: "drizzle-sqlite",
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
		client?.close();
		await fs.rm(file, { force: true });
		await removeGeneratedSchemas("sqlite");
	},
});

execute();
