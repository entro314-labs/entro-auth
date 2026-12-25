import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import type { EntroAuthOptions, EntroAuthPlugin } from "@entro-auth/core";
import type { DBAdapter } from "@entro-auth/core/db/adapter";
import Database from "better-sqlite3";
import { entroAuth } from "entro-auth";
import { drizzleAdapter } from "entro-auth/adapters/drizzle";
import { twoFactor, username } from "entro-auth/plugins";
import prompts from "prompts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generate } from "../src/commands/generate";
import { generateSchema } from "../src/generators";
import { generateDrizzleSchema } from "../src/generators/drizzle";
import { generateKyselySchema } from "../src/generators/kysely";
import * as config from "../src/utils/get-config";
import { cliPath } from "./utils";

// These tests answer prompts as if the run had a terminal.
vi.mock(import("../src/utils/interactive"));

const execFileAsync = promisify(execFile);

const compoundIndexPlugin = (): EntroAuthPlugin => ({
	id: "compound-index-test",
	schema: {
		directoryUser: {
			modelName: "directory_user",
			fields: {
				connectionId: {
					type: "string",
					fieldName: "connection_id",
				},
				externalId: {
					type: "string",
					fieldName: "external_id",
				},
				status: {
					type: ["active", "suspended"],
					fieldName: "provisioning_status",
				},
			},
			indexes: [
				{
					fields: ["connectionId", "externalId"],
					unique: true,
				},
				{ fields: ["connectionId", "status"] },
			],
		},
	},
});

describe("generate", async () => {
	describe("command output paths", () => {
		it("should use adapter-specific filenames when output points to an existing directory", async () => {
			const cases = [
				{
					adapter: "drizzle",
					dialect: "sqlite",
					expectedFileName: "auth-schema.ts",
				},
				{
					adapter: "kysely",
					expectedFileName: /^\d{4}-\d{2}-\d{2}T.*\.sql$/,
				},
			];

			for (const testCase of cases) {
				const cacheDir = path.join(
					process.cwd(),
					"node_modules",
					".cache",
					"generate-output-",
				);
				fs.mkdirSync(path.dirname(cacheDir), { recursive: true });
				const tmpDir = fs.mkdtempSync(cacheDir);
				const outputDir = path.join(tmpDir, "schema-output");
				fs.mkdirSync(outputDir);
				fs.writeFileSync(
					path.join(tmpDir, "auth.ts"),
					`import { entroAuth } from "entro-auth";
import Database from "better-sqlite3";

export const auth = entroAuth({
	database: new Database(":memory:"),
	secret: "test-secret",
	baseURL: "http://localhost:3000",
});
`,
				);
				try {
					const args = [
						cliPath,
						"generate",
						"--cwd",
						tmpDir,
						"--config",
						"auth.ts",
						"--adapter",
						testCase.adapter,
						"--output",
						"schema-output",
						"--yes",
					];
					if (testCase.dialect) {
						args.push("--dialect", testCase.dialect);
					}
					await execFileAsync(process.execPath, args, {
						cwd: tmpDir,
					});
					const files = fs.readdirSync(outputDir);
					expect(files).toHaveLength(1);
					if (typeof testCase.expectedFileName === "string") {
						expect(files[0]).toBe(testCase.expectedFileName);
					} else {
						expect(files[0]).toMatch(testCase.expectedFileName);
					}
				} finally {
					fs.rmSync(tmpDir, { recursive: true, force: true });
				}
			}
		});
	});

	it("says what it needed when the database cannot be reached", async () => {
		const cacheDir = path.join(
			process.cwd(),
			"node_modules",
			".cache",
			"generate-unreachable-",
		);
		fs.mkdirSync(path.dirname(cacheDir), { recursive: true });
		const tmpDir = fs.mkdtempSync(cacheDir);
		fs.writeFileSync(
			path.join(tmpDir, "auth.ts"),
			`import { entroAuth } from "entro-auth";

// A database nothing answers for: every attempt to connect is refused.
const refused = () => {
	const parts = ["::1", "127.0.0.1"].map((address) =>
		Object.assign(new Error(\`connect ECONNREFUSED \${address}:5432\`), {
			code: "ECONNREFUSED",
		}),
	);
	return Promise.reject(new AggregateError(parts, ""));
};

export const auth = entroAuth({
	database: {
		type: "sqlite",
		dialect: {
			createDriver: () => ({
				init: async () => {},
				acquireConnection: refused,
				beginTransaction: refused,
				commitTransaction: refused,
				rollbackTransaction: refused,
				releaseConnection: async () => {},
				destroy: async () => {},
			}),
			createQueryCompiler: () => ({}),
			createAdapter: () => ({
				supportsCreateIfNotExists: true,
				supportsTransactionalDdl: false,
				supportsReturning: false,
				acquireMigrationLock: async () => {},
				releaseMigrationLock: async () => {},
			}),
			createIntrospector: () => ({
				getSchemas: refused,
				getTables: refused,
				getMetadata: refused,
			}),
		},
	},
	secret: "test-secret",
	baseURL: "http://localhost:3000",
});
`,
		);
		try {
			const run = execFileAsync(
				process.execPath,
				[cliPath, "generate", "--cwd", tmpDir, "--config", "auth.ts", "--yes"],
				{ cwd: tmpDir },
			);
			await expect(run).rejects.toMatchObject({
				code: 1,
				stderr: expect.stringMatching(
					/could not reach the database[\s\S]*ECONNREFUSED[\s\S]*compares your schema with the database/i,
				),
			});
			expect(fs.readdirSync(tmpDir)).toEqual(["auth.ts"]);
		} finally {
			fs.rmSync(tmpDir, { recursive: true, force: true });
		}
	});

	it.each([
		{
			name: "a database other than PostgreSQL",
			args: ["--if-not-exists"],
			message: /PostgreSQL only/,
		},
		{
			name: "an adapter whose schema is not SQL",
			args: ["--if-not-exists", "--adapter", "drizzle", "--dialect", "sqlite"],
			message: /built-in Kysely adapter on PostgreSQL/,
		},
	])(
		"refuses --if-not-exists for $name, and writes nothing",
		async ({ args, message }) => {
			const cacheDir = path.join(
				process.cwd(),
				"node_modules",
				".cache",
				"generate-if-not-exists-",
			);
			fs.mkdirSync(path.dirname(cacheDir), { recursive: true });
			const tmpDir = fs.mkdtempSync(cacheDir);
			fs.writeFileSync(
				path.join(tmpDir, "auth.ts"),
				`import { entroAuth } from "entro-auth";
import Database from "better-sqlite3";

export const auth = entroAuth({
	database: new Database(":memory:"),
	secret: "test-secret",
	baseURL: "http://localhost:3000",
});
`,
			);
			try {
				const run = execFileAsync(
					process.execPath,
					[
						cliPath,
						"generate",
						"--cwd",
						tmpDir,
						"--config",
						"auth.ts",
						"--yes",
						...args,
					],
					{ cwd: tmpDir },
				);
				await expect(run).rejects.toMatchObject({
					code: 1,
					stderr: expect.stringMatching(message),
				});
				expect(fs.readdirSync(tmpDir)).toEqual(["auth.ts"]);
			} finally {
				fs.rmSync(tmpDir, { recursive: true, force: true });
			}
		},
	);

	it("should generate drizzle schema", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "pg",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "pg",
						schema: {},
					},
				),
				plugins: [twoFactor(), username()],
				user: {
					modelName: "custom_user",
				},
				account: {
					modelName: "custom_account",
				},
				session: {
					modelName: "custom_session",
				},
				verification: {
					modelName: "custom_verification",
				},
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema.txt",
		);
	});

	it("should generate Drizzle compound indexes with physical field names", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "mysql",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "mysql",
						schema: {},
					},
				),
				plugins: [compoundIndexPlugin()],
			},
		});

		expect(schema.code).toMatch(
			/uniqueIndex\("directory_user_connection_id_external_id_uidx"\)\.on\(\s*table\.connection_id,\s*table\.external_id,?\s*\)/,
		);
		expect(schema.code).toMatch(
			/index\("directory_user_connection_id_provisioning_status_idx"\)\.on\(\s*table\.connection_id,\s*table\.provisioning_status,?\s*\)/,
		);
		expect(schema.code).toMatch(
			/connection_id:\s*varchar\(["']connection_id["'], \{ length: 191 \}\)/,
		);
		expect(schema.code).toMatch(
			/external_id:\s*varchar\(["']external_id["'], \{ length: 191 \}\)/,
		);
		expect(schema.code).toMatch(
			/provisioning_status:\s*mysqlEnum\("provisioning_status", \[\s*"active",\s*"suspended",?\s*\]\)/,
		);
	});

	it("should reject duplicate Drizzle field-level and table-level indexes", async () => {
		await expect(
			generateDrizzleSchema({
				file: "test.drizzle",
				adapter: drizzleAdapter(
					{},
					{
						provider: "sqlite",
						schema: {},
					},
				)({} as EntroAuthOptions),
				options: {
					plugins: [
						{
							id: "directory",
							schema: {
								directoryUser: {
									fields: {
										subject: { type: "string", index: true },
									},
									indexes: [{ fields: ["subject"] }],
								},
							},
						},
					],
				},
			}),
		).rejects.toThrow(
			'Database index name "directoryUser_subject_idx" is already reserved by field-level index metadata on table "directoryUser".',
		);
	});

	it("should generate drizzle schema with number id", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "pg",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "pg",
						schema: {},
					},
				),
				plugins: [twoFactor(), username()],
				advanced: {
					database: {
						generateId: "serial",
					},
				},
				user: {
					modelName: "custom_user",
				},
				account: {
					modelName: "custom_account",
				},
				session: {
					modelName: "custom_session",
				},
				verification: {
					modelName: "custom_verification",
				},
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-number-id.txt",
		);
	});

	it("should treat fields with omitted required as notNull (default true)", async () => {
		const pluginWithOmittedRequired = (): EntroAuthPlugin => ({
			id: "omitted-required-test",
			schema: {
				testTable: {
					fields: {
						requiredField: {
							type: "string",
							// required is omitted — should default to true
						},
						explicitRequired: {
							type: "string",
							required: true,
						},
						explicitOptional: {
							type: "string",
							required: false,
						},
					},
				},
			},
		});

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				plugins: [pluginWithOmittedRequired()],
			} as EntroAuthOptions,
		});

		// Fields with omitted `required` should have .notNull()
		expect(schema.code).toContain(
			'requiredField: text("required_field").notNull()',
		);
		// Fields with explicit `required: true` should have .notNull()
		expect(schema.code).toContain(
			'explicitRequired: text("explicit_required").notNull()',
		);
		// Fields with explicit `required: false` should NOT have .notNull()
		expect(schema.code).not.toMatch(/explicitOptional:.*\.notNull\(\)/);
	});

	it("should escape string default values so the generated schema stays valid TypeScript", async () => {
		const pluginWithQuotedDefault = (): EntroAuthPlugin => ({
			id: "quoted-default-test",
			schema: {
				testTable: {
					fields: {
						greeting: {
							type: "string",
							defaultValue: 'say "hi"\\done',
						},
					},
				},
			},
		});

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				plugins: [pluginWithQuotedDefault()],
			} as EntroAuthOptions,
		});

		// Quotes and backslashes must be escaped so the default is a valid
		// literal. The raw interpolation would emit `.default("say "hi"\done")`
		// and break the generated schema file. The generated schema is formatted
		// afterward, so the JSON-stringified value normalizes to single quotes.
		const escapedDefault = String.raw`.default('say "hi"\\done')`;
		expect(schema.code).toContain(escapedDefault);
		expect(schema.code).not.toContain(String.raw`.default("say "hi"\done")`);
	});

	it("should not emit duplicate unique indexes for unique indexed fields", async () => {
		const pluginWithUniqueIndexedField = (): EntroAuthPlugin => ({
			id: "unique-index-test",
			schema: {
				testTable: {
					fields: {
						slug: {
							type: "string",
							index: true,
							unique: true,
						},
					},
				},
			},
		});

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				plugins: [pluginWithUniqueIndexedField()],
			} as EntroAuthOptions,
		});

		expect(schema.code).toContain('slug: text("slug").notNull().unique()');
		expect(schema.code).not.toContain("slug_uidx");
	});

	it.each(["pg", "mysql", "sqlite"] as const)(
		"should not import uniqueIndex for %s when no table has a unique index",
		async (provider) => {
			const database = drizzleAdapter({}, { provider, schema: {} });
			const schema = await generateDrizzleSchema({
				file: "test.drizzle",
				adapter: database({}),
				options: {
					database,
					plugins: [
						{
							id: "unique-column-test",
							schema: {
								testTable: {
									fields: {
										// Written as a unique column, not as a unique index.
										slug: { type: "string", index: true, unique: true },
									},
								},
							},
						},
					],
				},
			});

			expect(schema.code).toMatch(/slug: .*\.unique\(\)/);
			expect(schema.code).toContain('index("');
			expect(schema.code).not.toContain("uniqueIndex");
		},
	);

	// Minimal plugin that reproduces the bug: two fields referencing the same model
	const testPlugin = (): EntroAuthPlugin => {
		return {
			id: "test",
			schema: {
				test: {
					fields: {
						userId: {
							type: "string",
							required: false,
							references: {
								model: "user",
								field: "id",
								onDelete: "set null",
							},
						},
						managerId: {
							type: "string",
							required: false,
							references: {
								model: "user",
								field: "id",
								onDelete: "set null",
							},
						},
					},
				},
			},
		};
	};

	it("should generate drizzle schema without duplicate relations", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "sqlite",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "sqlite",
						schema: {},
					},
				),
				plugins: [testPlugin()],
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-duplicate-relations.txt",
		);
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/8849
	 */
	it("should disambiguate duplicate relations when usePlural is enabled", async () => {
		const database = drizzleAdapter(
			{},
			{
				provider: "sqlite",
				schema: {},
				usePlural: true,
			},
		);
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: database({} as EntroAuthOptions),
			options: {
				database,
				plugins: [testPlugin()],
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-drizzle-use-plural-duplicate-relations.txt",
		);
	});

	it("should emit one() for unique reverse relations", async () => {
		const uniqueProfilePlugin = (): EntroAuthPlugin => ({
			id: "unique-profile",
			schema: {
				profile: {
					fields: {
						userId: {
							type: "string",
							required: true,
							unique: true,
							references: {
								model: "user",
								field: "id",
								onDelete: "cascade",
							},
						},
					},
				},
			},
		});
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "sqlite",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "sqlite",
						schema: {},
					},
				),
				plugins: [uniqueProfilePlugin()],
			},
		});
		expect(schema.code).toContain("profile: r.one.profile(");
		expect(schema.code).not.toMatch(/profile:\s*r\.many\.profile\(/);
	});

	it("should avoid colliding one-side relation keys after Id stripping", async () => {
		const collidingFkPlugin = (
			fieldOrder: "owner-first" | "ownerId-first",
		): EntroAuthPlugin => ({
			id: "colliding-fk",
			schema: {
				project: {
					fields:
						fieldOrder === "owner-first"
							? {
									owner: {
										type: "string",
										required: false,
										references: {
											model: "user",
											field: "id",
											onDelete: "set null",
										},
									},
									ownerId: {
										type: "string",
										required: false,
										references: {
											model: "user",
											field: "id",
											onDelete: "set null",
										},
									},
								}
							: {
									ownerId: {
										type: "string",
										required: false,
										references: {
											model: "user",
											field: "id",
											onDelete: "set null",
										},
									},
									owner: {
										type: "string",
										required: false,
										references: {
											model: "user",
											field: "id",
											onDelete: "set null",
										},
									},
								},
				},
			},
		});

		for (const fieldOrder of ["owner-first", "ownerId-first"] as const) {
			const schema = await generateDrizzleSchema({
				file: "test.drizzle",
				adapter: drizzleAdapter(
					{},
					{
						provider: "sqlite",
						schema: {},
					},
				)({} as EntroAuthOptions),
				options: {
					database: drizzleAdapter(
						{},
						{
							provider: "sqlite",
							schema: {},
						},
					),
					plugins: [collidingFkPlugin(fieldOrder)],
				},
			});
			expect(schema.code).toBeTruthy();
			const projectRelations = schema.code!.match(
				/\n {4}project: \{[\s\S]*?\n {4}\},/,
			)?.[0];
			expect(projectRelations).toBeTruthy();
			const oneKeys = [
				...projectRelations!.matchAll(/^\s+(\w+): r\.one\.user\(/gm),
			].map((match) => match[1]);
			expect(oneKeys).toHaveLength(2);
			expect(new Set(oneKeys).size).toBe(2);
			// Each one-side relation reads its own foreign key.
			expect(projectRelations).toContain("from: r.project.owner,");
			expect(projectRelations).toContain("from: r.project.ownerId,");
			// The reverse side keeps the two relations apart as well.
			const manyKeys = [
				...schema.code!.matchAll(/^\s+(\w+): r\.many\.project\(/gm),
			].map((match) => match[1]);
			expect(manyKeys).toHaveLength(2);
			expect(new Set(manyKeys).size).toBe(2);
		}
	});

	// Plugin that tests multiple relations to different models (should be combined)
	const multiRelationPlugin = (): EntroAuthPlugin => {
		return {
			id: "multi-relation",
			schema: {
				project: {
					fields: {
						ownerId: {
							type: "string",
							required: false,
							references: {
								model: "user",
								field: "id",
								onDelete: "set null",
							},
						},
						sessionId: {
							type: "string",
							required: false,
							references: {
								model: "session",
								field: "id",
								onDelete: "set null",
							},
						},
					},
				},
			},
		};
	};

	it("should combine multiple relations to different models into single export", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "sqlite",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "sqlite",
						schema: {},
					},
				),
				plugins: [multiRelationPlugin()],
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-multi-relation.txt",
		);
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/10587
	 */
	it("should generate drizzle schema with schemaName for PostgreSQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "pg",
					schema: {},
					schemaName: "auth",
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "pg",
						schema: {},
						schemaName: "auth",
					},
				),
				plugins: [twoFactor(), username()],
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-pg-with-schema-name.txt",
		);
		// Should declare the schema
		expect(schema.code).toContain('export const authSchema = pgSchema("auth")');
		// Should use schema.table() instead of pgTable() for table definitions
		expect(schema.code).toContain("authSchema.table");
		// Should not use or import pgTable() when schemaName is set
		expect(schema.code).not.toMatch(/export const \w+ = pgTable\(/);
		expect(schema.code).not.toContain("pgTable");
	});

	it("should generate drizzle schema without schemaName for PostgreSQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "pg",
					schema: {},
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "pg",
						schema: {},
					},
				),
				plugins: [twoFactor(), username()],
			},
		});
		// Should not import pgSchema when schemaName is undefined
		expect(schema.code).not.toContain(
			'import { pgSchema } from "drizzle-orm/pg-core"',
		);
		// Should use pgTable() for table definitions
		expect(schema.code).toMatch(/export const \w+ = pgTable\(/);
		expect(schema.code).not.toContain("pgSchema(");
	});

	it("should ignore schemaName for SQLite", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "sqlite",
					schema: {},
					schemaName: "auth", // Should be ignored
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "sqlite",
						schema: {},
						schemaName: "auth",
					},
				),
				plugins: [twoFactor(), username()],
			},
		});
		// Should not import pgSchema (SQLite doesn't support schemas)
		expect(schema.code).not.toContain("pgSchema");
		// Should use sqliteTable() for table definitions
		expect(schema.code).toMatch(/export const \w+ = sqliteTable\(/);
		expect(schema.code).not.toContain("pgSchema(");
	});

	it("should ignore schemaName for MySQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "mysql",
					schema: {},
					schemaName: "auth", // Should be ignored
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "mysql",
						schema: {},
						schemaName: "auth",
					},
				),
				plugins: [twoFactor(), username()],
			},
		});
		// Should not import pgSchema (MySQL doesn't support schemas in the same way)
		expect(schema.code).not.toContain("pgSchema");
		// Should use mysqlTable() for table definitions
		expect(schema.code).toMatch(/export const \w+ = mysqlTable\(/);
		expect(schema.code).not.toContain("pgSchema(");
	});

	it("should generate drizzle schema with schemaName containing hyphens", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: drizzleAdapter(
				{},
				{
					provider: "pg",
					schema: {},
					schemaName: "my-auth-schema",
				},
			)({} as EntroAuthOptions),
			options: {
				database: drizzleAdapter(
					{},
					{
						provider: "pg",
						schema: {},
						schemaName: "my-auth-schema",
					},
				),
				plugins: [],
			},
		});
		// Should convert hyphenated schema name to valid identifier
		expect(schema.code).toContain(
			'export const myAuthSchemaSchema = pgSchema("my-auth-schema")',
		);
		expect(schema.code).toContain("myAuthSchemaSchema.table");
	});

	it("should generate kysely schema", async () => {
		const schema = await generateKyselySchema({
			file: "test.sql",
			options: {
				database: new Database(":memory:"),
			},
			adapter: {} as any,
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/migrations.sql",
		);
	});

	it("should throw for unsupported additionalFields type in migrations", async () => {
		await expect(
			generateKyselySchema({
				file: "test.sql",
				options: {
					database: new Database(":memory:"),
					user: {
						additionalFields: {
							is_subscribed: { type: "object" } as unknown as any,
						} as any,
					},
				},
				adapter: {} as any,
			}),
		).rejects.toThrow(/Unsupported field type/);
	});
});

describe("JSON field support in CLI generators", () => {
	it("should generate Drizzle schema with JSON fields for PostgreSQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						preferences: {
							type: "json",
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain("preferences: jsonb(");
	});

	it("should generate Drizzle schema with JSON fields for MySQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "mysql",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						preferences: {
							type: "json",
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain("preferences: json(");
	});

	it("should generate Drizzle schema with JSON fields for SQLite", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "sqlite",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						preferences: {
							type: "json",
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain("preferences: text(");
	});
});

describe("Enum field support in Drizzle schemas", () => {
	it("should generate Drizzle schema with enum fields for PostgreSQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						role: {
							type: ["admin", "user", "guest"],
							required: true,
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain(
			'role: text("role", { enum: ["admin", "user", "guest"] })',
		);
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-pg-enum.txt",
		);
	});

	it("should generate Drizzle schema with enum fields for MySQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "mysql",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						status: {
							type: ["active", "inactive", "pending"],
							required: false,
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain("mysqlEnum");
		expect(schema.code).toContain(
			'status: mysqlEnum("status", ["active", "inactive", "pending"])',
		);
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-mysql-enum.txt",
		);
	});

	it("should generate Drizzle schema with enum fields for SQLite", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "sqlite",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						priority: {
							type: ["high", "medium", "low"],
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain('text("priority", { enum: [');
		expect(schema.code).toContain(
			'priority: text("priority", { enum: ["high", "medium", "low"] })',
		);
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-sqlite-enum.txt",
		);
	});

	it("should include correct imports for enum fields in MySQL", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "mysql",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						status: {
							type: ["active", "inactive"],
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toMatch(
			/import.*mysqlEnum.*from.*drizzle-orm\/mysql-core/s,
		);
	});

	it("should not include enum imports when no enum fields are present", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						name: {
							type: "string",
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).not.toContain("enum");
	});
	it("should throw for unsupported additionalFields type in migrations", async () => {
		await expect(
			generateKyselySchema({
				file: "test.sql",
				options: {
					database: new Database(":memory:"),
					user: {
						additionalFields: {
							is_subscribed: { type: "object" } as unknown as any,
						} as any,
					},
				},
				adapter: {} as any,
			}),
		).rejects.toThrow(/Unsupported field type/);
	});
});

describe("Drizzle array defaultValue serialization", () => {
	/**
	 * @see https://github.com/better-auth/better-auth/issues/10046
	 */
	it("emits a JS array literal for string[] additionalField defaultValue", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: { provider: "pg", schema: {} },
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						roles: {
							type: "string[]",
							required: true,
							defaultValue: ["customer"],
							input: false,
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain(
			'roles: text("roles").array().default(["customer"]).notNull()',
		);
		expect(schema.code).not.toContain(".default(customer)");
	});

	it("emits a JS array literal for number[] additionalField defaultValue", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: { provider: "pg", schema: {} },
			} as any,
			options: {
				database: {} as any,
				user: {
					additionalFields: {
						scores: {
							type: "number[]",
							required: true,
							defaultValue: [1, 2, 3],
						},
					},
				},
			} as EntroAuthOptions,
		});
		expect(schema.code).toContain(
			'scores: integer("scores").array().default([1, 2, 3]).notNull()',
		);
	});
});

describe("usePlural schema generation", () => {
	it("should generate drizzle schema with usePlural option", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
					usePlural: true,
					adapterConfig: { usePlural: true },
				},
			} as any,
			options: {
				database: {} as any,
			},
		});
		await expect(schema.code).toMatchFileSnapshot(
			"./__snapshots__/auth-schema-drizzle-use-plural.txt",
		);
	});
});

describe("--adapter flag support (mock adapter)", () => {
	// Helper function to create a mock adapter similar to createMockAdapter in generate.ts
	function createMockAdapter(adapterId: string, provider?: string): DBAdapter {
		return {
			id: adapterId,
			create: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			findOne: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			findMany: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			count: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			update: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			updateMany: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			delete: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			deleteMany: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			consumeOne: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			incrementOne: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			transaction: async (callback) => {
				throw new Error("Mock adapter methods should not be called");
			},
			options: {
				adapterConfig: {
					adapterId,
				},
				...(provider && { provider }),
			},
		};
	}

	it("should generate drizzle schema with mock adapter and provider", async () => {
		const mockAdapter = createMockAdapter("drizzle", "pg");
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: mockAdapter,
			options: {
				database: {} as any,
				plugins: [twoFactor(), username()],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("export const user");
		expect(schema.code).toContain("export const account");
		expect(schema.code).toContain("export const session");
	});

	it("should throw error when generating drizzle schema without provider", async () => {
		const mockAdapter = createMockAdapter("drizzle");
		await expect(
			generateDrizzleSchema({
				file: "test.drizzle",
				adapter: mockAdapter,
				options: {
					database: {} as any,
					plugins: [],
				},
			}),
		).rejects.toThrow(/Database provider type is undefined/);
	});

	it("should generate kysely schema with mock adapter", async () => {
		const mockAdapter = createMockAdapter("kysely");
		const schema = await generateKyselySchema({
			file: "test.sql",
			adapter: mockAdapter,
			options: {
				database: new Database(":memory:"),
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("create table");
	});

	it("should route to correct generator using generateSchema with mock drizzle adapter", async () => {
		const mockAdapter = createMockAdapter("drizzle", "pg");
		const schema = await generateSchema({
			adapter: mockAdapter,
			file: "test.drizzle",
			options: {
				database: {} as any,
				plugins: [],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("export const user");
		expect(schema.fileName).toBe("test.drizzle");
	});

	it("should route to correct generator using generateSchema with mock kysely adapter", async () => {
		const mockAdapter = createMockAdapter("kysely");
		const schema = await generateSchema({
			adapter: mockAdapter,
			file: "test.sql",
			options: {
				database: new Database(":memory:"),
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("create table");
		expect(schema.fileName).toBe("test.sql");
	});

	it("should throw error for unsupported adapter id", async () => {
		const mockAdapter = createMockAdapter("unsupported-adapter");
		let error: Error | undefined;
		try {
			await generateSchema({
				adapter: mockAdapter,
				file: "test.txt",
				options: {
					database: {} as any,
					plugins: [],
				},
			});
		} catch (e) {
			error = e as Error;
		}
		expect(error).toBeDefined();
	});

	it("should generate drizzle schema with mock adapter and usePlural option", async () => {
		const mockAdapter: DBAdapter = {
			...createMockAdapter("drizzle", "pg"),
			options: {
				adapterConfig: {
					adapterId: "drizzle",
					usePlural: true,
				},
				provider: "pg",
			},
		};

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: mockAdapter,
			options: {
				database: {} as any,
				plugins: [],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("export const users");
		expect(schema.code).toContain("export const accounts");
	});
});

describe("--dialect flag support", () => {
	// Helper function that matches the implementation in generate.ts
	function createMockAdapterWithDialect(
		adapterId: string,
		dialect?: string,
	): DBAdapter {
		let provider: string | undefined;
		if (dialect) {
			if (adapterId === "drizzle") {
				if (dialect === "postgresql") {
					provider = "pg";
				} else if (dialect === "mysql" || dialect === "sqlite") {
					provider = dialect;
				} else {
					provider = dialect === "pg" ? "pg" : undefined;
				}
			}
		}

		return {
			id: adapterId,
			create: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			findOne: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			findMany: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			count: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			update: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			updateMany: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			delete: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			deleteMany: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			consumeOne: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			incrementOne: async () => {
				throw new Error("Mock adapter methods should not be called");
			},
			transaction: async (callback) => {
				throw new Error("Mock adapter methods should not be called");
			},
			options: {
				adapterConfig: {
					adapterId,
				},
				...(provider && { provider }),
			},
		};
	}

	it("should map postgresql dialect to pg provider for drizzle", async () => {
		const mockAdapter = createMockAdapterWithDialect("drizzle", "postgresql");
		expect(mockAdapter.options?.provider).toBe("pg");

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: mockAdapter,
			options: {
				database: {} as any,
				plugins: [],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("pg");
		expect(schema.code).toContain("export const user");
	});

	it("should map mysql dialect to mysql provider for drizzle", async () => {
		const mockAdapter = createMockAdapterWithDialect("drizzle", "mysql");
		expect(mockAdapter.options?.provider).toBe("mysql");

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: mockAdapter,
			options: {
				database: {} as any,
				plugins: [],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("mysql");
		expect(schema.code).toContain("export const user");
	});

	it("should map sqlite dialect to sqlite provider for drizzle", async () => {
		const mockAdapter = createMockAdapterWithDialect("drizzle", "sqlite");
		expect(mockAdapter.options?.provider).toBe("sqlite");

		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: mockAdapter,
			options: {
				database: {} as any,
				plugins: [],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("sqlite");
		expect(schema.code).toContain("export const user");
	});

	it("should work with generateSchema routing for drizzle with dialect", async () => {
		const mockAdapter = createMockAdapterWithDialect("drizzle", "postgresql");
		const schema = await generateSchema({
			adapter: mockAdapter,
			file: "test.drizzle",
			options: {
				database: {} as any,
				plugins: [],
			},
		});

		expect(schema.code).toBeDefined();
		expect(schema.code).toContain("pg");
		expect(schema.fileName).toBe("test.drizzle");
	});

	const pluginWithDisabledMigration = (): EntroAuthPlugin => ({
		id: "disabled-migration-test",
		schema: {
			emittedTable: {
				fields: {
					name: { type: "string", required: true },
					skippedTableId: {
						type: "string",
						required: false,
						references: {
							model: "skippedTable",
							field: "id",
						},
					},
				},
			},
			skippedTable: {
				fields: {
					name: { type: "string", required: true },
				},
				disableMigration: true,
			},
		},
	});

	it("should not emit drizzle tables with disableMigration", async () => {
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				plugins: [pluginWithDisabledMigration()],
			} as EntroAuthOptions,
		});

		expect(schema.code).toContain("emittedTable");
		expect(schema.code).toContain("skippedTableId");
		expect(schema.code).not.toContain("export const skippedTable");
		expect(schema.code).not.toContain("references(() => skippedTable");
		expect(schema.code).not.toContain("skippedTable: one(skippedTable");
	});

	it("should not emit drizzle relations when a rendered model name references disabled migrations", async () => {
		const plugin: EntroAuthPlugin = {
			id: "disabled-rendered-reference-test",
			schema: {
				emittedTable: {
					fields: {
						skippedTableId: {
							type: "string",
							required: false,
							references: {
								model: "skippedTables",
								field: "id",
							},
						},
					},
				},
				skippedTable: {
					fields: {
						name: { type: "string", required: true },
					},
					disableMigration: true,
				},
			},
		};
		const schema = await generateDrizzleSchema({
			file: "test.drizzle",
			adapter: {
				id: "drizzle",
				options: {
					provider: "pg",
					adapterConfig: { usePlural: true },
					schema: {},
				},
			} as any,
			options: {
				database: {} as any,
				plugins: [plugin],
			} as EntroAuthOptions,
		});

		expect(schema.code).toContain("skippedTableId");
		expect(schema.code).not.toContain("references(() => skippedTables");
		expect(schema.code).not.toContain("skippedTables: one(skippedTables");
	});
});

describe("generate: declined confirmation", () => {
	let cwd: string;

	afterEach(() => {
		fs.rmSync(cwd, { recursive: true, force: true });
	});

	it("exits 130 without writing the schema", async () => {
		cwd = fs.mkdtempSync(path.join(os.tmpdir(), "ba-generate-"));
		const auth = entroAuth({
			baseURL: "http://localhost:3000",
			database: new Database(":memory:"),
		});
		vi.spyOn(config, "getConfig").mockImplementation(async () => auth.options);
		const exit = vi.spyOn(process, "exit").mockImplementation(() => {
			throw new Error("exit");
		});
		vi.spyOn(console, "error").mockImplementation(() => {});
		prompts.inject([false]);

		await expect(
			generate.parseAsync(["node", "generate", "--cwd", cwd]),
		).rejects.toThrow("exit");

		expect(exit).toHaveBeenCalledWith(130);
		expect(fs.readdirSync(cwd)).toEqual([]);
	});
});
