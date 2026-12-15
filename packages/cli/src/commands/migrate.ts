import { existsSync } from "node:fs";
import path from "node:path";
import type { DBAdapterMigrationPlan } from "@entro-auth/core/db/adapter";
import chalk from "chalk";
import { Command } from "commander";
import { getAdapter } from "entro-auth/db/adapter";
import { getMigrations, UnsafeMigrationError } from "entro-auth/db/migration";
import yoctoSpinner from "yocto-spinner";
import * as z from "zod";
import { getConfig } from "../utils/get-config";
import { prompt } from "../utils/prompt";

/** @internal */
export async function migrateAction(opts: any) {
	const options = z
		.object({
			cwd: z.string(),
			config: z.string().optional(),
			y: z.boolean().optional(),
			yes: z.boolean().optional(),
		})
		.parse(opts);

	const cwd = path.resolve(options.cwd);
	if (!existsSync(cwd)) {
		console.error(`The directory "${cwd}" does not exist.`);
		process.exit(1);
	}

	const config = await getConfig({
		cwd,
		configPath: options.config,
	});
	if (!config) {
		console.error(
			"No configuration file found. Add a `auth.ts` file to your project or pass the path to the configuration file using the `--config` flag.",
		);
		process.exit(1);
	}

	const db = await getAdapter(config);

	if (!db) {
		console.error(
			"Invalid database configuration. Make sure you're not using adapters. Migrate command only works with built-in Kysely adapter.",
		);
		process.exit(1);
	}

	if (options.y) {
		console.warn("WARNING: --y is deprecated. Consider -y or --yes");
		options.yes = true;
	}

	if (db.getMigrations) {
		await migrateThroughAdapter(db.getMigrations, options.yes);
		return;
	}

	if (db.id !== "kysely") {
		if (db.id === "drizzle") {
			console.error(
				"This adapter does not run migrations itself: the Drizzle adapter does on Postgres only. Run `npx @entro-auth/cli@latest generate` to create the schema, then use drizzle-kit's migrate or push to apply it.",
			);
			process.exit(0);
		}
		console.error("Migrate command isn't supported for this adapter.");
		process.exit(1);
	}

	const spinner = yoctoSpinner({ text: "preparing migration..." }).start();

	let plan: Awaited<ReturnType<typeof getMigrations>>;
	try {
		plan = await getMigrations(config);
	} catch (error) {
		spinner.stop();
		if (!(error instanceof UnsafeMigrationError)) throw error;
		console.error(chalk.red("The migration was refused, and nothing ran."));
		console.error(error.message);
		console.error(
			`Run ${chalk.yellow("npx @entro-auth/cli@latest generate")} to read the statements without executing them.`,
		);
		process.exit(1);
	}
	if (plan.schemaProblems.length) {
		spinner.stop();
		console.error(
			chalk.red.bold(
				`The database has ${plan.schemaProblems.length} ${plan.schemaProblems.length === 1 ? "column" : "columns"} Entro Auth cannot write to. Nothing ran.`,
			),
		);
		for (const problem of plan.schemaProblems) {
			console.error(chalk.red(`-> ${problem}`));
		}
		process.exit(1);
	}
	const { toBeAdded, toBeAddedIndexes, toBeCreated, runMigrations } = plan;

	if (!toBeAdded.length && !toBeAddedIndexes.length && !toBeCreated.length) {
		spinner.stop();
		console.log("🚀 No migrations needed.");
		process.exit(0);
	}

	spinner.stop();
	console.log(`🔑 The migration will affect the following:`);

	for (const table of [...toBeCreated, ...toBeAdded]) {
		console.log(
			"->",
			chalk.magenta(Object.keys(table.fields).join(", ")),
			chalk.white("fields on"),
			chalk.yellow(table.table),
			chalk.white("table."),
		);
	}
	for (const { index, table } of toBeAddedIndexes) {
		console.log(
			"->",
			chalk.magenta(index.columns.join(", ")),
			chalk.white(
				index.unique ? "fields in a unique index on" : "fields indexed on",
			),
			chalk.yellow(table),
			chalk.white("table."),
		);
	}

	if (!(await confirmMigration(options.yes))) {
		console.log("Migration cancelled.");
		process.exit(130);
	}

	spinner?.start("migrating...");
	await runMigrations();
	spinner.stop();
	console.log("🚀 migration was completed successfully!");
	process.exit(0);
}

async function confirmMigration(yes: boolean | undefined) {
	let migrate = yes;
	if (!migrate) {
		const response = await prompt(
			{
				type: "confirm",
				name: "migrate",
				message: "Are you sure you want to run these migrations?",
				initial: false,
			},
			{
				action: "run these migrations",
				input: "--yes",
			},
		);
		migrate = response.migrate;
	}
	return migrate === true;
}

/**
 * Migrates through an adapter that plans its own migration, such as the
 * Drizzle adapter on Postgres: lists the statements, asks, and runs them.
 */
async function migrateThroughAdapter(
	getMigrations: () => Promise<DBAdapterMigrationPlan>,
	yes: boolean | undefined,
) {
	const spinner = yoctoSpinner({ text: "preparing migration..." }).start();
	const plan = await getMigrations();
	spinner.stop();
	if (plan.unsafeChanges.length) {
		console.error(chalk.red("The migration was refused, and nothing ran."));
		for (const change of plan.unsafeChanges) {
			console.error(chalk.red(`-> ${change}`));
		}
		process.exit(1);
	}
	if (plan.leftAlone?.length) {
		console.log(
			"These change or remove what already exists; they are left out and the database keeps it as it is:",
		);
		for (const statement of plan.leftAlone) {
			console.log("->", chalk.dim(statement));
		}
	}
	if (plan.statements.length === 0) {
		console.log("🚀 No migrations needed.");
		process.exit(0);
	}
	console.log(`🔑 The migration will run these statements:`);
	for (const statement of plan.statements) {
		console.log("->", chalk.yellow(statement));
	}
	if (!(await confirmMigration(yes))) {
		console.log("Migration cancelled.");
		process.exit(130);
	}
	spinner.start("migrating...");
	await plan.runMigrations();
	spinner.stop();
	console.log("🚀 migration was completed successfully!");
	process.exit(0);
}

export const migrate = new Command("migrate")
	.option(
		"-c, --cwd <cwd>",
		"the working directory. defaults to the current directory.",
		process.cwd(),
	)
	.option(
		"--config <config>",
		"the path to the configuration file. defaults to the first configuration file found.",
	)
	.option(
		"-y, --yes",
		"automatically accept and run migrations without prompting",
		false,
	)
	.option("--y", "(deprecated) same as --yes", false)
	.action(migrateAction);
