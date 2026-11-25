import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import type { DBAdapter } from "@entro314labs/entro-auth-core/db/adapter";
import { getAdapter } from "@entro314labs/entro-auth/db/adapter";
import chalk from "chalk";
import { Command } from "commander";
import yoctoSpinner from "yocto-spinner";
import * as z from "zod";
import { generateSchema } from "../generators";
import { getConfig } from "../utils/get-config";
import { prompt } from "../utils/prompt";

function createMockAdapter(adapterId: string, dialect?: string): DBAdapter {
	// Map dialect to provider format for each adapter
	let provider: string | undefined;
	if (dialect) {
		if (adapterId === "drizzle") {
			// Drizzle uses: pg, mysql, sqlite
			if (dialect === "postgresql") {
				provider = "pg";
			} else if (dialect === "mysql" || dialect === "sqlite") {
				provider = dialect;
			} else {
				// For other dialects, try to use as-is or default to pg
				provider = dialect;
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

const CONNECTION_ERROR_CODES = new Set([
	"ECONNREFUSED",
	"ECONNRESET",
	"EHOSTUNREACH",
	"ENETUNREACH",
	"ENOTFOUND",
	"ETIMEDOUT",
]);

/**
 * What a failed connection said, or null when the error is something else.
 * Node reports a refused connection to a host with several addresses as an
 * AggregateError with an empty message, so its parts are read as well.
 */
function connectionFailure(error: unknown): string | null {
	if (typeof error !== "object" || error === null) return null;
	const parts: unknown[] =
		"errors" in error && Array.isArray(error.errors)
			? [error, ...error.errors]
			: [error];
	for (const part of parts) {
		if (typeof part !== "object" || part === null || !("code" in part)) {
			continue;
		}
		if (
			typeof part.code !== "string" ||
			!CONNECTION_ERROR_CODES.has(part.code)
		) {
			continue;
		}
		const message =
			"message" in part && typeof part.message === "string" ? part.message : "";
		return message.includes(part.code)
			? message
			: `${part.code} ${message}`.trim();
	}
	return null;
}

function getDefaultSchemaOutputFileName(adapterId: string, now = new Date()) {
	if (adapterId === "kysely") {
		return `${now.toISOString().replace(/:/g, "-")}.sql`;
	}
	return "auth-schema.ts";
}

async function resolveSchemaOutputPath({
	cwd,
	output,
	adapterId,
	now = new Date(),
}: {
	cwd: string;
	output: string | undefined;
	adapterId: string;
	now?: Date | undefined;
}) {
	if (!output) return output;
	const resolvedOutput = path.resolve(cwd, output);
	try {
		const stat = await fs.stat(resolvedOutput);
		if (stat.isDirectory()) {
			return path.join(output, getDefaultSchemaOutputFileName(adapterId, now));
		}
	} catch {
		// path doesn't exist yet — treat as a file path, which is fine
	}
	return output;
}

async function generateAction(opts: any) {
	const options = z
		.object({
			cwd: z.string(),
			config: z.string().optional(),
			output: z.string().optional(),
			adapter: z.string().optional(),
			dialect: z.string().optional(),
			ifNotExists: z.boolean().optional(),
			y: z.boolean().optional(),
			yes: z.boolean().optional(),
		})
		.parse(opts);

	const cwd = path.resolve(options.cwd);
	if (!existsSync(cwd)) {
		console.error(`The directory "${cwd}" does not exist.`);
		process.exit(1);
	}

	let outputIsDirectory = false;
	if (options.output) {
		try {
			outputIsDirectory = (
				await fs.stat(path.resolve(cwd, options.output))
			).isDirectory();
		} catch {
			// A path that does not exist yet is an output file.
		}
	}
	const configOutputPath =
		options.output && !outputIsDirectory ? options.output : undefined;
	const resolvedConfigOutputPath = configOutputPath
		? path.resolve(cwd, configOutputPath)
		: undefined;
	const outputExistedBefore = resolvedConfigOutputPath
		? existsSync(resolvedConfigOutputPath)
		: true;
	const removeGeneratedStub = async () => {
		if (!resolvedConfigOutputPath || outputExistedBefore) return;
		await fs.rm(resolvedConfigOutputPath, { force: true }).catch(() => {});
	};

	const config = await getConfig({
		cwd,
		configPath: options.config,
		outputPath: configOutputPath,
	});
	if (!config) {
		await removeGeneratedStub();
		console.error(
			"No configuration file found. Add a `auth.ts` file to your project or pass the path to the configuration file using the `--config` flag.",
		);
		process.exit(1);
	}
	await removeGeneratedStub();

	let adapter: DBAdapter;
	if (options.adapter) {
		// Use mock adapter when --adapter flag is provided
		adapter = createMockAdapter(options.adapter, options.dialect);
	} else {
		// Get adapter from config (existing behavior)
		adapter = await getAdapter(config).catch(async (e) => {
			console.error(e.message);
			await removeGeneratedStub();
			process.exit(1);
		});
	}

	if (options.ifNotExists && adapter.id !== "kysely") {
		console.error(
			`--if-not-exists is for the built-in Kysely adapter on PostgreSQL, where generate writes SQL. The ${adapter.id} adapter's schema is not a list of statements.`,
		);
		await removeGeneratedStub();
		process.exit(1);
	}

	options.output = await resolveSchemaOutputPath({
		cwd,
		output: options.output,
		adapterId: adapter.id,
	});
	const resolvedOutputPath = options.output
		? path.resolve(cwd, options.output)
		: undefined;

	const spinner = yoctoSpinner({ text: "preparing schema..." }).start();

	let schema: Awaited<ReturnType<typeof generateSchema>>;
	try {
		schema = await generateSchema({
			adapter,
			file: resolvedOutputPath ?? options.output,
			options: config,
			ifNotExists: options.ifNotExists,
		});
	} catch (error) {
		spinner.stop();
		// The database cannot have what was asked for (--if-not-exists away
		// from PostgreSQL): its message says so, and a stack adds nothing.
		if (
			options.ifNotExists &&
			error instanceof Error &&
			error.name === "EntroAuthError"
		) {
			console.error(chalk.red(error.message));
			await removeGeneratedStub();
			process.exit(1);
		}
		const failure = connectionFailure(error);
		if (!failure) throw error;
		console.error(
			chalk.red("Could not reach the database, so no schema was generated."),
		);
		console.error(failure);
		console.error(
			"For a database Entro Auth talks to directly, generate compares your schema with the database and writes the statements that are missing, so the database in your auth config has to be reachable from here.",
		);
		process.exit(1);
	}

	spinner.stop();
	if (schema.schemaProblems?.length) {
		console.warn(
			chalk.red.bold(
				`⚠ ${schema.schemaProblems.length} ${schema.schemaProblems.length === 1 ? "column rejects" : "columns reject"} every insert Entro Auth makes. No migration fixes this.`,
			),
		);
		for (const problem of schema.schemaProblems) {
			console.warn(chalk.red(`-> ${problem}`));
		}
	}
	if (schema.unsafeChanges?.length) {
		console.warn(
			chalk.red.bold(
				`⚠ ${schema.unsafeChanges.length} ${schema.unsafeChanges.length === 1 ? "change in this schema corrupts" : "changes in this schema corrupt"} a populated database.`,
			),
		);
		for (const change of schema.unsafeChanges) {
			console.warn(chalk.red(`-> ${change}`));
		}
		console.warn(
			chalk.red.bold(
				"The generated script carries the same warning. Fix the reported columns before you run it.",
			),
		);
	}
	if (!schema.code) {
		await removeGeneratedStub();
		console.log("Your schema is already up to date.");
		process.exit(0);
	}
	if (schema.overwrite) {
		let confirm = options.y || options.yes;
		if (!confirm) {
			const response = await prompt(
				{
					type: "confirm",
					name: "confirm",
					message: `The file ${
						schema.fileName
					} already exists. Do you want to ${chalk.yellow(
						`${schema.overwrite ? "overwrite" : "append"}`,
					)} the schema to the file?`,
				},
				{
					action: `overwrite ${schema.fileName}`,
					input: "--yes",
				},
			);
			confirm = response.confirm;
		}

		if (confirm) {
			const schemaPath = path.isAbsolute(schema.fileName)
				? schema.fileName
				: path.join(cwd, schema.fileName);
			const exist = existsSync(schemaPath);
			if (!exist) {
				await fs.mkdir(path.dirname(schemaPath), {
					recursive: true,
				});
			}
			if (schema.overwrite) {
				await fs.writeFile(schemaPath, schema.code);
			} else {
				await fs.appendFile(schemaPath, schema.code);
			}
			console.log(
				`🚀 Schema was ${
					schema.overwrite ? "overwritten" : "appended"
				} successfully!`,
			);
			process.exit(0);
		} else {
			console.error("Schema generation aborted.");
			await removeGeneratedStub();
			process.exit(130);
		}
	}

	if (options.y) {
		console.warn("WARNING: --y is deprecated. Consider -y or --yes");
		options.yes = true;
	}

	let confirm = options.yes;

	if (!confirm) {
		const response = await prompt(
			{
				type: "confirm",
				name: "confirm",
				message: `Do you want to generate the schema to ${chalk.yellow(
					schema.fileName,
				)}?`,
			},
			{
				action: `generate the schema to ${schema.fileName}`,
				input: "--yes",
			},
		);
		confirm = response.confirm;
	}

	if (!confirm) {
		console.error("Schema generation aborted.");
		await removeGeneratedStub();
		process.exit(130);
	}

	const writePath = resolvedOutputPath ?? path.join(cwd, schema.fileName);
	const dirExist = existsSync(path.dirname(writePath));
	if (!dirExist) {
		await fs.mkdir(path.dirname(writePath), {
			recursive: true,
		});
	}
	await fs.writeFile(writePath, schema.code);
	console.log(`🚀 Schema was generated successfully!`);
	process.exit(0);
}

export const generate = new Command("generate")
	.option(
		"-c, --cwd <cwd>",
		"the working directory. defaults to the current directory.",
		process.cwd(),
	)
	.option(
		"--config <config>",
		"the path to the configuration file. defaults to the first configuration file found.",
	)
	.option("--output <output>", "the file to output to the generated schema")
	.option(
		"--if-not-exists",
		"write statements that can be run again (IF NOT EXISTS on tables, columns and indexes). PostgreSQL with the built-in Kysely adapter only",
	)
	.option(
		"--adapter <adapter>",
		"specify the adapter type (e.g., drizzle, kysely) without requiring a configured adapter",
	)
	.option(
		"--dialect <dialect>",
		"specify the database dialect/provider (e.g., postgresql, mysql, sqlite). For drizzle, postgresql maps to 'pg'",
	)
	.option("-y, --yes", "automatically answer yes to all prompts", false)
	.option("--y", "(deprecated) same as --yes", false)
	.action(generateAction);
