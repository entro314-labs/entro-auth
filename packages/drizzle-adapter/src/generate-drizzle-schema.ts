import { existsSync } from "node:fs";
import path from "node:path";
import type { EntroAuthOptions } from "@entro-auth/core";
import type { EntroAuthDBSchema } from "@entro-auth/core/db";
import { getAuthTables } from "@entro-auth/core/db";
import type { DBAdapterSchemaCreation } from "@entro-auth/core/db/adapter";
import type { DrizzleAdapterConfig } from ".";
import type {
	DrizzleColumnDescription,
	DrizzleProvider,
	DrizzleTableDescription,
} from "./describe-drizzle-schema";
import { describeDrizzleSchema } from "./describe-drizzle-schema";

interface SchemaGenerator {
	<Options extends EntroAuthOptions>(opts: {
		file?: string;
		options: Options;
		provider: "sqlite" | "mysql" | "pg";
		adapterConfig: DrizzleAdapterConfig;
		camelCase?: boolean;
		tables?: EntroAuthDBSchema;
	}): Promise<DBAdapterSchemaCreation>;
}

/**
 * Convert a schema namespace into a valid JavaScript identifier so it can be
 * used as the `export const <name>Schema = pgSchema(...)` variable name.
 * e.g. "my-auth" -> "myAuth", "123schema" -> "_123schema".
 */
function toValidIdentifier(str: string): string {
	// camelCase across any separator (hyphen, underscore, space, etc.), drop any
	// remaining invalid characters, then prefix a leading digit last so the
	// identifier stays valid.
	let result = str
		.replace(/[^a-zA-Z0-9]+([a-zA-Z0-9])/g, (_, char: string) =>
			char.toUpperCase(),
		)
		.replace(/[^a-zA-Z0-9]/g, "")
		.replace(/^[0-9]/, "_$&");

	if (result.length > 0 && /[A-Z]/.test(result[0]!)) {
		result = result[0]!.toLowerCase() + result.slice(1);
	}

	return result || "schema";
}

const quoteList = (values: readonly string[]) =>
	`[${values.map((x) => `'${x}'`).join(", ")}]`;

/** The column's builder call, e.g. `varchar('email', { length: 255 })`. */
function renderColumnType(column: DrizzleColumnDescription): string {
	const { type } = column;
	// The id column is written with double quotes when it has a database
	// default; every other column with single quotes.
	const name =
		column.default?.kind === "uuid" || column.generated
			? `"${column.name}"`
			: `'${column.name}'`;
	switch (type.fn) {
		case "text":
			if (type.enum) return `text(${name}, { enum: ${quoteList(type.enum)} })`;
			if (type.json) return `text(${name}, { mode: "json" })`;
			return `text(${name})`;
		case "varchar":
			return `varchar(${name}, { length: ${type.length} })`;
		case "integer":
			if (type.mode === "number") return `integer(${name}, { mode: "number" })`;
			if (type.mode) return `integer(${name}, { mode: '${type.mode}' })`;
			return `integer(${name})`;
		case "bigint":
			return `bigint(${name}, { mode: 'number' })`;
		case "timestamp":
			return type.fsp
				? `timestamp(${name}, { fsp: ${type.fsp} })`
				: `timestamp(${name})`;
		case "mysqlEnum":
			return `mysqlEnum(${name}, ${quoteList(type.values)})`;
		case "int":
		case "boolean":
		case "uuid":
		case "jsonb":
		case "json":
			return `${type.fn}(${name})`;
	}
}

/** A column as written in the table definition, after its key. */
function renderColumn(
	column: DrizzleColumnDescription,
	provider: DrizzleProvider,
): string {
	let code = renderColumnType(column);
	if (column.array) code += ".array()";
	if (column.jsonItems) code += `.$type<${column.jsonItems}[]>()`;
	if (column.generated === "identity")
		code += ".generatedByDefaultAsIdentity()";
	if (column.generated === "autoincrement" && provider === "mysql") {
		code += ".autoincrement()";
	}
	const columnDefault = column.default;
	if (columnDefault?.kind === "uuid") {
		code += ".default(sql`pg_catalog.gen_random_uuid()`)";
	} else if (columnDefault?.kind === "now") {
		code +=
			provider === "sqlite"
				? ".default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)"
				: ".defaultNow()";
	} else if (columnDefault?.kind === "value") {
		const { value } = columnDefault;
		if (Array.isArray(value)) {
			// Stringify each element so a `["customer"]` default emits
			// `.default(["customer"])` rather than `.default(customer)`
			// from JS's implicit Array#toString.
			code += `.default([${value.map((element) => JSON.stringify(element)).join(", ")}])`;
		} else if (typeof value === "string" || typeof value === "object") {
			// JSON.stringify so a value containing a quote or backslash (e.g.
			// `hello "admin"`) is escaped instead of breaking the schema file.
			code += `.default(${JSON.stringify(value)})`;
		} else {
			code += `.default(${String(value)})`;
		}
	}
	if (column.onUpdate) code += `.$onUpdate(${column.onUpdate.toString()})`;
	if (column.primaryKey) {
		code +=
			column.generated === "autoincrement" && provider === "sqlite"
				? ".primaryKey({ autoIncrement: true })"
				: ".primaryKey()";
	}
	if (column.notNull) code += ".notNull()";
	if (column.unique) code += ".unique()";
	if (column.references) {
		code += `.references(()=> ${column.references.table}.${column.references.column}, { onDelete: '${column.references.onDelete}' })`;
	}
	return code;
}

function renderTable(
	table: DrizzleTableDescription,
	tableFunction: string,
	provider: DrizzleProvider,
): string {
	const [id, ...fields] = table.columns;
	const indexes = table.indexes.length
		? [
				`, (table) => [`,
				...table.indexes.map(
					(index) =>
						`  ${index.unique ? "uniqueIndex" : "index"}(${JSON.stringify(index.name)}).on(${index.on.map((key) => `table.${key}`).join(", ")}),`,
				),
				`]`,
			].join("\n")
		: "";
	return `export const ${table.key} = ${tableFunction}("${table.name}", {
					id: ${renderColumn(id!, provider)},
					${fields
						.map((column) => `${column.key}: ${renderColumn(column, provider)}`)
						.join(",\n ")}
					}${indexes});`;
}

export const generateDrizzleSchema: SchemaGenerator = async ({
	options,
	file,
	provider,
	adapterConfig,
	camelCase,
	tables: propsTables,
}) => {
	const tables = propsTables ?? getAuthTables(options);
	const filePath = file || "./auth-schema.ts";
	const description = describeDrizzleSchema({
		options,
		provider,
		adapterConfig,
		camelCase,
		tables,
	});
	const fileExist = existsSync(filePath);

	let code: string = generateImport({
		databaseType: provider,
		tables,
		options,
		schemaName: description.schemaName,
	});

	// Add schema declaration for PostgreSQL when schemaName is provided.
	// Relations only reference the exported table consts, so the namespace has
	// no effect on the generated defineRelationsPart block.
	let tableFunction = `${provider}Table`;
	if (description.schemaName) {
		let schemaVarName = `${toValidIdentifier(description.schemaName)}Schema`;
		if (schemaVarName === "pgSchema") {
			schemaVarName = "pgCustomSchema";
		}
		code += `\nexport const ${schemaVarName} = pgSchema(${JSON.stringify(description.schemaName)});\n`;
		tableFunction = `${schemaVarName}.table`;
	}

	for (const table of description.tables) {
		code += `\n${renderTable(table, tableFunction, provider)}\n`;
	}

	const relationsEntries: string[] = [];
	for (const [modelName, relations] of description.relations) {
		const relationDefs = relations.map(
			(relation) =>
				`    ${relation.key}: r.${relation.type}.${relation.targetModel}({\n      from: r.${relation.sourceModel}.${relation.fromField},\n      to: r.${relation.targetModel}.${relation.toField},\n    })`,
		);
		relationsEntries.push(
			`  ${modelName}: {\n${relationDefs.join(",\n")}\n  }`,
		);
	}
	if (relationsEntries.length > 0) {
		const schemaObject = `{ ${description.tables.map((table) => table.key).join(", ")} }`;
		code += `\n\nexport const authRelations = defineRelationsPart(${schemaObject}, (r) => ({\n${relationsEntries.join(",\n")}\n}));\n`;
	}

	let formattedCode = code;
	try {
		// oxfmt is an optional runtime dependency: import it through a runtime
		// wrapper so the adapter neither bundles it nor needs its types. This won't
		// work under strict CSP environments, but formatting is best-effort: when
		// oxfmt is missing or reports errors, the code is returned unformatted.
		// oxlint-disable-next-line typescript/no-implied-eval -- a runtime import wrapper keeps bundlers from resolving the optional oxfmt module
		const dynamicImport = new Function(
			"moduleName",
			"return import(moduleName);",
		) as (moduleName: string) => Promise<{
			format: (
				fileName: string,
				sourceText: string,
				options: { printWidth: number },
			) => Promise<{ code: string; errors: unknown[] }>;
		}>;
		const { format } = await dynamicImport("oxfmt");
		const result = await format("schema.ts", code, { printWidth: 80 });
		if (result.errors.length === 0) {
			formattedCode = result.code;
		}
	} catch {}

	return {
		code: formattedCode,
		fileName: path.basename(filePath),
		overwrite: fileExist,
		path: filePath,
		append: false,
	};
};

function generateImport({
	databaseType,
	tables,
	options,
	schemaName,
}: {
	databaseType: "sqlite" | "mysql" | "pg";
	tables: EntroAuthDBSchema;
	options: EntroAuthOptions;
	schemaName?: string;
}) {
	const rootImports: string[] = ["defineRelationsPart"];
	const coreImports: string[] = [];

	// Import pgSchema for PostgreSQL when a custom schema namespace is provided.
	if (databaseType === "pg" && schemaName) {
		coreImports.push("pgSchema");
	}

	if (!(databaseType === "pg" && schemaName)) {
		coreImports.push(`${databaseType}Table`);
	}

	let hasBigint = false;
	let hasJson = false;

	for (const table of Object.values(tables)) {
		for (const field of Object.values(table.fields)) {
			if (field.bigint) hasBigint = true;
			if (
				field.type === "json" ||
				(databaseType === "mysql" &&
					(field.type === "number[]" || field.type === "string[]"))
			)
				hasJson = true;
		}
		if (hasJson && hasBigint) break;
	}

	const useNumberId = options.advanced?.database?.generateId === "serial";

	const useUUIDs = options.advanced?.database?.generateId === "uuid";

	coreImports.push(
		databaseType === "mysql"
			? "varchar, text"
			: databaseType === "pg"
				? "text"
				: "text",
	);
	coreImports.push(
		hasBigint ? (databaseType !== "sqlite" ? "bigint" : "") : "",
	);
	coreImports.push(databaseType !== "sqlite" ? "timestamp, boolean" : "");
	if (databaseType === "mysql") {
		// Only include int for MySQL if actually needed
		const hasNonBigintNumber = Object.values(tables).some((table) =>
			Object.values(table.fields).some(
				(field) =>
					(field.type === "number" || field.type === "number[]") &&
					!field.bigint,
			),
		);
		const needsInt = !!useNumberId || hasNonBigintNumber;
		if (needsInt) {
			coreImports.push("int");
		}
		const hasEnum = Object.values(tables).some((table) =>
			Object.values(table.fields).some(
				(field) =>
					typeof field.type !== "string" &&
					Array.isArray(field.type) &&
					field.type.every((x) => typeof x === "string"),
			),
		);
		if (hasEnum) {
			coreImports.push("mysqlEnum");
		}
	} else if (databaseType === "pg") {
		if (useUUIDs) {
			rootImports.push("sql");
		}

		// Only include integer for PG if actually needed
		const hasNonBigintNumber = Object.values(tables).some((table) =>
			Object.values(table.fields).some(
				(field) =>
					(field.type === "number" || field.type === "number[]") &&
					!field.bigint,
			),
		);
		const needsInteger =
			hasNonBigintNumber || options.advanced?.database?.generateId === "serial";
		if (needsInteger) {
			coreImports.push("integer");
		}
	} else {
		coreImports.push("integer");
	}
	if (databaseType === "pg" && useUUIDs) {
		coreImports.push("uuid");
	}

	//handle json last on the import order
	if (hasJson) {
		if (databaseType === "pg") coreImports.push("jsonb");
		if (databaseType === "mysql") coreImports.push("json");
		// sqlite uses text for JSON, so there's no need to handle this case
	}

	// Add sql import for SQLite timestamps with defaultNow
	const hasSQLiteTimestamp =
		databaseType === "sqlite" &&
		Object.values(tables).some((table) =>
			Object.values(table.fields).some(
				(field) =>
					field.type === "date" &&
					field.defaultValue &&
					typeof field.defaultValue === "function" &&
					field.defaultValue.toString().includes("new Date()"),
			),
		);

	if (hasSQLiteTimestamp) {
		rootImports.push("sql");
	}

	//handle indexes
	const hasIndexes = Object.values(tables).some(
		(table) =>
			Object.values(table.fields).some(
				(field) => field.index && !field.unique,
			) ||
			(table.indexes?.some((index) => !index.unique) ?? false),
	);
	const hasUniqueIndexes = Object.values(tables).some(
		(table) =>
			Object.values(table.fields).some(
				(field) => field.unique && field.index,
			) ||
			(table.indexes?.some((index) => index.unique) ?? false),
	);
	if (hasIndexes) {
		coreImports.push("index");
	}
	if (hasUniqueIndexes) {
		coreImports.push("uniqueIndex");
	}

	return `${rootImports.length > 0 ? `import { ${rootImports.join(", ")} } from "drizzle-orm";\n` : ""}import { ${coreImports
		.map((x) => x.trim())
		.filter((x) => x !== "")
		.join(", ")} } from "drizzle-orm/${databaseType}-core";\n`;
}
