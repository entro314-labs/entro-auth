import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import type { EntroAuthOptions } from "@entro-auth/core";
import { generateDrizzleSchema } from "@entro-auth/drizzle-adapter/generate-schema";

export type Provider = "pg" | "mysql" | "sqlite";

const dialects = {
	pg: "postgresql",
	mysql: "mysql",
	sqlite: "sqlite",
} as const satisfies Record<Provider, string>;

const cacheDir = path.join(
	import.meta.dirname,
	"../../node_modules/.cache/drizzle-adapter-suites",
);

const drizzleKit = path.join(
	path.dirname(createRequire(import.meta.url).resolve("drizzle-kit")),
	"bin.js",
);

/** A generated schema module: the table exports and `authRelations`. */
export type GeneratedSchema = { authRelations: never } & Record<
	string,
	unknown
>;

const generated = new Map<string, { file: string; schema: GeneratedSchema }>();

/**
 * Writes the Drizzle schema the CLI's `generate` would write for these
 * options, once per provider and options, and imports it.
 */
export async function schemaFor(options: EntroAuthOptions, provider: Provider) {
	const key = `${provider}:${JSON.stringify(options)}`;
	const cached = generated.get(key);
	if (cached) return cached;
	const { code } = await generateDrizzleSchema({
		options,
		provider,
		adapterConfig: { provider },
	});
	const dir = path.join(cacheDir, provider);
	await fs.mkdir(dir, { recursive: true });
	const file = path.join(dir, `schema-${generated.size}.ts`);
	await fs.writeFile(file, code ?? "");
	const entry = { file, schema: (await import(file)) as GeneratedSchema };
	generated.set(key, entry);
	return entry;
}

/** Splits a generated schema into the adapter's `schema` and `relations`. */
export function splitSchema(schema: GeneratedSchema) {
	const { authRelations: relations, ...tables } = schema;
	return { relations, schema: { ...tables, relations } };
}

/**
 * Creates the tables of a generated schema with `drizzle-kit push`.
 *
 * @param schemaFilter - Postgres only: the schema drizzle-kit looks at. Other
 * test runs leave schemas of their own in the same database, and drizzle-kit
 * stops to ask about renames when it sees tables of the same names there.
 */
export function pushSchema(
	file: string,
	provider: Provider,
	url: string,
	schemaFilter?: string,
) {
	const args = [
		drizzleKit,
		"push",
		`--dialect=${dialects[provider]}`,
		`--schema=${file}`,
		`--url=${url}`,
		"--force",
	];
	if (schemaFilter) args.push(`--schemaFilter=${schemaFilter}`);
	try {
		execFileSync(process.execPath, args, { stdio: "pipe" });
	} catch (error) {
		const stderr =
			error instanceof Error && "stderr" in error ? String(error.stderr) : "";
		const stdout =
			error instanceof Error && "stdout" in error ? String(error.stdout) : "";
		throw new Error(
			`drizzle-kit push (${provider}) failed:\n${stdout}${stderr}`,
			{
				cause: error,
			},
		);
	}
}

/**
 * Removes the schema files generated for one provider. Each test file uses one
 * provider, and the files run in parallel.
 */
export async function removeGeneratedSchemas(provider: Provider) {
	for (const key of generated.keys()) {
		if (key.startsWith(`${provider}:`)) generated.delete(key);
	}
	await fs.rm(path.join(cacheDir, provider), { recursive: true, force: true });
}
