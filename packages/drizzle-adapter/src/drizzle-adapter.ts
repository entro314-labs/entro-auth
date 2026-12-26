import type { EntroAuthOptions } from "@entro-auth/core";
import type { EntroAuthDBSchema } from "@entro-auth/core/db";
import type {
	AdapterFactoryCustomizeAdapterCreator,
	AdapterFactoryOptions,
	DBAdapter,
	DBAdapterDebugLogOption,
	Where,
} from "@entro-auth/core/db/adapter";
import { createAdapterFactory } from "@entro-auth/core/db/adapter";
import {
	checksSchema,
	createSchemaCheck,
	registerSchemaCheck,
} from "@entro-auth/core/db/internal";
import { logger } from "@entro-auth/core/env";
import { EntroAuthError } from "@entro-auth/core/error";
import type { SQL } from "drizzle-orm";
import {
	and,
	asc,
	Column,
	count,
	desc,
	entityKind,
	eq,
	gt,
	gte,
	inArray,
	is,
	isNotNull,
	isNull,
	lt,
	lte,
	ne,
	notInArray,
	or,
	sql,
} from "drizzle-orm";
import { canReadDatabase, findDatabaseProblems } from "./database-check";
import { fromDriverDate, toDriverDate } from "./date-columns";
import type { RelationKeysByModel } from "./join-relation-key";
import {
	buildRelationKeysByModel,
	getOneToOneRelationKey,
} from "./join-relation-key";
import {
	escapedLike,
	insensitiveEq,
	insensitiveInArray,
	insensitiveNe,
	insensitiveNotInArray,
} from "./query-builders";
import type { DrizzleRlsConfig } from "./row-level-security";
import { rlsStatement, runInTransactions } from "./row-level-security";
import { findDrizzleSchemaProblems } from "./schema-check";

export interface DB {
	[key: string]: any;
}

function escapeLikePattern(
	value: string | number | boolean | string[] | number[] | Date | null,
): string {
	if (value == null) return "";
	// Escape the backslash first so the `\` added for `%` and `_` is not
	// re-escaped, and a literal backslash in the input stays literal under the
	// `ESCAPE '\'` clause.
	return String(value)
		.replace(/\\/g, "\\\\")
		.replace(/%/g, "\\%")
		.replace(/_/g, "\\_");
}

/**
 * How many rows a write on MySQL matched, which has no RETURNING to count.
 * mysql2 answers `[ResultSetHeader]`, serverless drivers an object. A result
 * that tells no number is an error: taken for 0, a write that went through
 * would read as one that found no row.
 */
function getAffectedRowCount(
	result: unknown,
	operation: "updateMany" | "deleteMany" | "consumeOne",
	context: { model: string; where: Where[] },
): number {
	let count: unknown;
	for (const answer of [result, Array.isArray(result) ? result[0] : null]) {
		if (!answer || typeof answer !== "object") continue;
		if ("affectedRows" in answer) count ??= answer.affectedRows;
		if ("rowsAffected" in answer) count ??= answer.rowsAffected;
	}
	if (typeof count !== "number" || !Number.isFinite(count)) {
		logger.error(
			`[Drizzle Adapter] The driver did not tell how many rows the ${operation} operation changed. The write may have gone through.`,
			// Without the values: they can hold a password's hash or a token.
			{ model: context.model, fields: context.where.map(({ field }) => field) },
		);
		throw new EntroAuthError(
			`Drizzle adapter ${operation} returned an invalid affected row count`,
		);
	}
	return count;
}

/**
 * Maps a single Where entry to a drizzle SQL expression.
 * Shared by convertWhereClause across single / AND / OR branches.
 */
function applyWhereOperator(
	column: any,
	w: Where,
	fieldLabel: string,
	provider: "pg" | "mysql" | "sqlite",
): SQL<unknown> {
	const mode = w.mode ?? "sensitive";
	const isInsensitive =
		mode === "insensitive" &&
		(typeof w.value === "string" ||
			(Array.isArray(w.value) && w.value.every((v) => typeof v === "string")));

	if (w.operator === "in") {
		if (!Array.isArray(w.value)) {
			throw new EntroAuthError(
				`The value for the field "${fieldLabel}" must be an array when using the "in" operator.`,
			);
		}
		if (isInsensitive) {
			return insensitiveInArray(column, w.value as string[]);
		}
		return inArray(column, w.value);
	}
	if (w.operator === "not_in") {
		if (!Array.isArray(w.value)) {
			throw new EntroAuthError(
				`The value for the field "${fieldLabel}" must be an array when using the "not_in" operator.`,
			);
		}
		if (isInsensitive) {
			return insensitiveNotInArray(column, w.value as string[]);
		}
		return notInArray(column, w.value);
	}
	const likeMode =
		isInsensitive && typeof w.value === "string" ? "insensitive" : "sensitive";
	if (w.operator === "contains") {
		return escapedLike(
			column,
			`%${escapeLikePattern(w.value)}%`,
			provider,
			likeMode,
		);
	}
	if (w.operator === "starts_with") {
		return escapedLike(
			column,
			`${escapeLikePattern(w.value)}%`,
			provider,
			likeMode,
		);
	}
	if (w.operator === "ends_with") {
		return escapedLike(
			column,
			`%${escapeLikePattern(w.value)}`,
			provider,
			likeMode,
		);
	}
	if (w.operator === "lt") {
		return lt(column, w.value);
	}
	if (w.operator === "lte") {
		return lte(column, w.value);
	}
	if (w.operator === "ne") {
		if (w.value === null) {
			return isNotNull(column);
		}
		if (isInsensitive && typeof w.value === "string") {
			return insensitiveNe(column, w.value);
		}
		return ne(column, w.value);
	}
	if (w.operator === "gt") {
		return gt(column, w.value);
	}
	if (w.operator === "gte") {
		return gte(column, w.value);
	}
	// eq operator (default)
	if (w.value === null) {
		return isNull(column);
	}
	if (isInsensitive && typeof w.value === "string") {
		return insensitiveEq(column, w.value);
	}
	return eq(column, w.value);
}

export interface DrizzleAdapterConfig {
	/**
	 * The schema object that defines the tables and fields
	 */
	schema?: Record<string, any> | undefined;
	/**
	 * The database provider
	 */
	provider: "pg" | "mysql" | "sqlite";
	/**
	 * If the table names in the schema are plural
	 * set this to true. For example, if the schema
	 * has an object with a key "users" instead of "user"
	 */
	usePlural?: boolean | undefined;
	/**
	 * Enable debug logs for the adapter
	 *
	 * @default false
	 */
	debugLogs?: DBAdapterDebugLogOption | undefined;
	/**
	 * By default snake case is used for table and field names
	 * when the CLI is used to generate the schema. If you want
	 * to use camel case, set this to true.
	 * @default false
	 */
	camelCase?: boolean | undefined;
	/**
	 * Whether to execute multiple operations in a transaction.
	 *
	 * If the database doesn't support transactions,
	 * set this to `false` and operations will be executed sequentially.
	 * Refused on Drizzle's synchronous SQLite drivers (`node:sqlite`,
	 * better-sqlite3, `bun:sqlite`, Durable Object SQLite, Expo), which commit
	 * before an async callback finishes.
	 * @default false
	 */
	transaction?: boolean | undefined;
	/**
	 * Database schema namespace, used during the Entro Auth CLI to generate the schema.
	 *
	 * Only applies to PostgreSQL. It will generate something like this:
	 *
	 * ```ts
	 * export const authSchema = pgSchema("auth");
	 *
	 * export const user = authSchema.table("user", {...});
	 * export const session = authSchema.table("session", {...});
	 * ```
	 *
	 * @example "auth"
	 * @default undefined
	 */
	schemaName?: string | undefined;
	/**
	 * How the schema `buildDrizzleSchema`, `buildDrizzleAdapter` and the
	 * migrations build stores `string[]` and `number[]` fields on Postgres:
	 * native arrays (`text[]`, `integer[]`), as `generate` writes them, or
	 * `jsonb`, as the built-in migrations of a direct database connection
	 * made them. MySQL and SQLite always use JSON.
	 *
	 * @default "native"
	 */
	arrays?: "native" | "json" | undefined;
	/**
	 * Run every auth query in a transaction that carries these Postgres
	 * settings, for auth tables with row-level security enabled. Your policies
	 * read them with `current_setting()`; a function is called again for each
	 * transaction. Implies `transaction: true`, so the driver must support
	 * interactive transactions. Migrations run without the settings.
	 *
	 * @example { "app.role": "auth" }
	 * @example { "request.jwt.claims": { role: "service_role" } }
	 */
	rls?: DrizzleRlsConfig | undefined;
}

/**
 * Sessions of Drizzle's synchronous SQLite drivers (`node:sqlite` and sql.js,
 * better-sqlite3, `bun:sqlite`, Durable Object SQLite, Expo). Their
 * `transaction(cb)` sends `commit` as soon as `cb` returns, without awaiting
 * the promise it returns, so the adapter's statements would run after the
 * commit and a failure would roll nothing back.
 */
const SYNC_SQLITE_SESSION_KINDS = new Set([
	"SQLJsSession",
	"BetterSQLiteSession",
	"SQLiteBunSession",
	"SQLiteDOSession",
	"ExpoSQLiteSession",
]);

function isSyncSQLiteSession(db: DB): boolean {
	const kind: unknown = db.session?.constructor?.[entityKind];
	return typeof kind === "string" && SYNC_SQLITE_SESSION_KINDS.has(kind);
}

export const drizzleAdapter = (db: DB, config: DrizzleAdapterConfig) => {
	if (
		config.provider === "sqlite" &&
		config.transaction === true &&
		isSyncSQLiteSession(db)
	) {
		throw new EntroAuthError(
			"[Drizzle Adapter] `transaction: true` is not supported on a synchronous SQLite driver " +
				"(node:sqlite, better-sqlite3, bun:sqlite, Durable Object SQLite, Expo): Drizzle commits " +
				"before the adapter's writes run, so a failure would roll nothing back. " +
				"Remove `transaction` or set it to `false`.",
		);
	}
	const { rls } = config;
	if (rls && config.provider !== "pg") {
		throw new EntroAuthError(
			'[Drizzle Adapter] `rls` sets Postgres settings and works with `provider: "pg"` only. Remove it.',
		);
	}
	let lazyOptions: EntroAuthOptions | null = null;
	let mysqlNoIdWarned = false;
	let relationKeysByModel: RelationKeysByModel | undefined;
	const getRelationKeysByModel = () =>
		(relationKeysByModel ??= buildRelationKeysByModel(db._?.relations));
	const createCustomAdapter =
		(db: DB, inTransaction = false): AdapterFactoryCustomizeAdapterCreator =>
		({ getFieldName, getDefaultModelName, options, schema: baSchema }) => {
			if (
				config.provider === "mysql" &&
				options.advanced?.database?.generateId === false &&
				!mysqlNoIdWarned
			) {
				mysqlNoIdWarned = true;
				logger.warn(
					"[Drizzle Adapter] MySQL does not support INSERT...RETURNING. " +
						"With generateId set to false, the adapter uses best-effort fallback " +
						"strategies (unique columns, full-field match) to retrieve inserted rows. " +
						'For reliable behavior, use Entro Auth\'s default ID generation, a custom generateId function, or generateId: "serial" for auto-increment.',
				);
			}

			function getSchema(model: string) {
				const schemaModel =
					config.schema?.[model] ??
					db._?.relations?.[model]?.table ??
					db._?.fullSchema?.[model];
				if (!schemaModel) {
					throw new EntroAuthError(
						`[# Drizzle Adapter]: The model "${model}" was not found in the schema object. Please pass the schema directly to the adapter options.`,
					);
				}
				return schemaModel;
			}

			/**
			 * Resolve the `db.query` key for a model.
			 *
			 * `db.query` is keyed by the Drizzle schema export names, which are
			 * often plural ("users") even when Entro Auth uses singular model
			 * names. Try the model directly, then the `usePlural` variant, then
			 * scan the schema for the key pointing at the same table.
			 */
			function getQueryModel(model: string): string | null {
				if (!db.query) return null;
				if (db.query[model]) return model;

				if (config.usePlural) {
					const plural = `${model}s`;
					if (db.query[plural]) return plural;
				}

				if (config.schema) {
					const targetTable = config.schema[model];
					if (targetTable) {
						// `db.query` is keyed by the relations export names, so map each
						// key back to its table to find the one for this model.
						// `db._.relations` is the relations-v2 internal and
						// `db._.fullSchema` the v1 RQB one, so check both to survive the
						// drizzle-orm beta to 1.0 transition.
						const relations = db._?.relations;
						const fullSchema = db._?.fullSchema;
						for (const key of Object.keys(db.query)) {
							const table = relations?.[key]?.table ?? fullSchema?.[key];
							if (table === targetTable) {
								return key;
							}
						}
					}
				}

				return null;
			}
			function getJoinRelationKey(
				baseModel: string,
				joinModel: string,
				baseModelKey: string,
				joinModelKey: string,
				relationKeys: ReadonlySet<string> | undefined,
				isUnique: boolean,
			) {
				if (isUnique) {
					return getOneToOneRelationKey({
						baseModel,
						joinModel,
						baseModelKey,
						joinModelKey,
						relationKeys,
						schema: baSchema,
						getDefaultModelName,
					});
				}
				// Match the Relations v2 generator rule: preserve a trailing "s" when usePlural is disabled.
				if (config.usePlural || joinModel.endsWith("s")) return joinModel;
				return `${joinModel}s`;
			}
			/**
			 * Runs a write of any number of rows and counts those it matched. The
			 * rows themselves are counted where the database can return them: not
			 * every SQLite driver tells a number (Durable Objects, sql.js, a proxy).
			 */
			const countWritten = async (
				builder: PromiseLike<unknown> & {
					returning: (fields?: Record<string, unknown>) => PromiseLike<unknown>;
				},
				operation: "updateMany" | "deleteMany",
				{
					model,
					modelKey,
					where,
				}: { model: string; modelKey: string; where: Where[] },
			): Promise<number> => {
				if (config.provider === "mysql") {
					return getAffectedRowCount(await builder, operation, {
						model,
						where,
					});
				}
				const id =
					getSchema(model)[getFieldName({ model: modelKey, field: "id" })];
				const rows: unknown = await (id
					? builder.returning({ id })
					: builder.returning());
				if (!Array.isArray(rows)) {
					throw new EntroAuthError(
						`The Drizzle driver did not return the rows the ${operation} operation changed.`,
					);
				}
				return rows.length;
			};
			const withReturning = async (
				model: string,
				modelKey: string,
				builder: any,
				data: Record<string, any>,
				where?: Where[] | undefined,
			) => {
				if (config.provider !== "mysql") {
					const c = await builder.returning();
					return c[0];
				}
				// MySQL has no RETURNING. For serial ids, Drizzle's `$returningId`
				// performs the insert and hands back the generated id, normalizing the
				// per-driver result shape for us. `create` calls this without a `where`,
				// `update` always passes one (even if empty), and `$returningId` only
				// exists on the insert builder, so gate on the absence of `where`.
				const isSerialInsert =
					where === undefined &&
					options.advanced?.database?.generateId === "serial";
				const insertResult = isSerialInsert
					? await builder.$returningId().execute()
					: await builder.execute();
				const schemaModel = getSchema(model);
				const builderVal = builder.config?.values;
				if (where?.length) {
					// If we're updating a field that's in the where clause, use the new value
					const updatedWhere = where.map((w) => {
						// If this field was updated, use the new value for lookup
						if (data[w.field] !== undefined) {
							return { ...w, value: data[w.field] };
						}
						return w;
					});

					const clause = convertWhereClause(updatedWhere, model, modelKey);
					const res = await db
						.select()
						.from(schemaModel)
						.where(...clause);
					return res[0];
				}

				const fetchInserted = async (tx: DB) => {
					// 1. Known id from the Drizzle builder internals
					const builderId = builderVal?.[0]?.id?.value;
					if (builderId) {
						const res = await tx
							.select()
							.from(schemaModel)
							.where(eq(schemaModel.id, builderId))
							.limit(1)
							.execute();
						return res[0] ?? null;
					}

					// 2. Known id from the data object
					if (data.id) {
						const res = await tx
							.select()
							.from(schemaModel)
							.where(eq(schemaModel.id, data.id))
							.limit(1)
							.execute();
						return res[0] ?? null;
					}

					// 3. Serial auto-increment: `$returningId` above gave us the generated
					// id, so resolve the full row by it. This is connection-correct even
					// on a pool or serverless driver, unlike a scoped LAST_INSERT_ID().
					const insertId = isSerialInsert ? insertResult?.[0]?.id : undefined;
					if (insertId && schemaModel.id) {
						const res = await tx
							.select()
							.from(schemaModel)
							.where(eq(schemaModel.id, insertId))
							.limit(1)
							.execute();
						return res[0] ?? null;
					}

					// 4. Unique column lookup via Entro Auth schema
					const modelSchema = baSchema[modelKey]?.fields;
					if (modelSchema) {
						for (const [fieldKey, fieldAttr] of Object.entries(modelSchema)) {
							if (!fieldAttr.unique) continue;
							const dbFieldName = getFieldName({
								model: modelKey,
								field: fieldKey,
							});
							const val = data[dbFieldName];
							if (val === undefined || val === null) continue;
							if (!schemaModel[dbFieldName]) continue;
							const res = await tx
								.select()
								.from(schemaModel)
								.where(eq(schemaModel[dbFieldName], val))
								.limit(1)
								.execute();
							if (res[0]) return res[0];
						}
					}

					// 5. Full-field match (last resort) — LIMIT 2 to detect ambiguity
					const conditions: SQL<unknown>[] = [];
					for (const [key, val] of Object.entries(data)) {
						if (val === undefined || !schemaModel[key]) continue;
						conditions.push(
							val === null
								? isNull(schemaModel[key])
								: eq(schemaModel[key], val),
						);
					}
					if (conditions.length > 0) {
						const combined = and(...conditions);
						if (combined) {
							const res = await tx
								.select()
								.from(schemaModel)
								.where(combined)
								.limit(2)
								.execute();
							if (res.length === 1) return res[0];
						}
					}

					logger.warn(
						`[Drizzle Adapter] Unable to safely identify the inserted "${model}" row on MySQL. ` +
							'Enable Entro Auth ID generation or use generateId: "serial" for reliable behavior.',
					);
					return null;
				};

				return inTransaction
					? fetchInserted(db)
					: db.transaction(fetchInserted);
			};
			function resolveColumn(model: string, modelKey: string, w: Where) {
				const schemaModel = getSchema(model);
				const field = getFieldName({ model: modelKey, field: w.field });
				if (!is(schemaModel[field], Column)) {
					throw new EntroAuthError(
						`The field "${w.field}" does not exist in the schema for the model "${model}". Please update your schema.`,
					);
				}
				return { column: schemaModel[field], field };
			}

			function convertWhereClause(
				where: Where[],
				model: string,
				modelKey: string,
			) {
				if (!where) return [];
				if (where.length === 1) {
					const w = where[0];
					if (!w) {
						return [];
					}
					const { column } = resolveColumn(model, modelKey, w);
					return [applyWhereOperator(column, w, w.field, config.provider)];
				}
				const andGroup = where.filter(
					(w) => w.connector === "AND" || !w.connector,
				);
				const orGroup = where.filter((w) => w.connector === "OR");

				const andClause = and(
					...andGroup.map((w) => {
						const { column } = resolveColumn(model, modelKey, w);
						return applyWhereOperator(column, w, w.field, config.provider);
					}),
				);
				const orClause = or(
					...orGroup.map((w) => {
						const { column } = resolveColumn(model, modelKey, w);
						return applyWhereOperator(column, w, w.field, config.provider);
					}),
				);

				// `.where()` takes one condition, so combine both groups with `and()`
				// instead of passing two (Drizzle keeps only the first).
				const combined = and(andClause, orClause);
				return combined ? [combined] : [];
			}

			function convertNewWhereClause(
				where: Where[],
				model: string,
				modelKey: string,
			) {
				const schemaModel = getSchema(model);
				if (!where || where.length === 0) {
					return {};
				}

				// The object filter cannot express an ESCAPE clause (LIKE) or portable
				// case-insensitive matching, so those conditions go through `RAW`.
				// applyWhereOperator builds the same SQL as the non-relational path,
				// and the callback form lets Drizzle supply the aliased column.
				const rawCondition = (w: Where, field: string) => ({
					RAW: (table: Record<string, any>) =>
						applyWhereOperator(table[field], w, w.field, config.provider),
				});

				const convertWhereToColumn = (w: Where) => {
					const field = getFieldName({ model: modelKey, field: w.field });
					if (!is(schemaModel[field], Column)) {
						throw new EntroAuthError(
							`The field "${w.field}" does not exist in the schema for the model "${model}". Please update your schema.`,
						);
					}

					const columnObj: Record<string, any> = {};
					let raw: ReturnType<typeof rawCondition> | undefined;

					const isInsensitive =
						w.mode === "insensitive" &&
						(typeof w.value === "string" ||
							(Array.isArray(w.value) &&
								w.value.every((v) => typeof v === "string")));
					const isLikeOperator =
						w.operator === "contains" ||
						w.operator === "starts_with" ||
						w.operator === "ends_with";

					if (isLikeOperator || isInsensitive) {
						raw = rawCondition(w, field);
					} else if (w.operator === "in") {
						if (!Array.isArray(w.value)) {
							throw new EntroAuthError(
								`The value for the field "${w.field}" must be an array when using the "in" operator.`,
							);
						}
						columnObj.in = w.value;
					} else if (w.operator === "not_in") {
						if (!Array.isArray(w.value)) {
							throw new EntroAuthError(
								`The value for the field "${w.field}" must be an array when using the "not_in" operator.`,
							);
						}
						columnObj.notIn = w.value;
					} else if (w.operator === "lt") {
						columnObj.lt = w.value;
					} else if (w.operator === "lte") {
						columnObj.lte = w.value;
					} else if (w.operator === "ne") {
						if (w.value === null) {
							columnObj.isNotNull = true;
						} else {
							columnObj.ne = w.value;
						}
					} else if (w.operator === "gt") {
						columnObj.gt = w.value;
					} else if (w.operator === "gte") {
						columnObj.gte = w.value;
					} else if (w.value === null) {
						columnObj.isNull = true;
					} else {
						columnObj.eq = w.value;
					}

					return { field, columnObj, raw };
				};

				if (where.length === 1) {
					const w = where[0];
					if (!w) {
						return {};
					}
					const { field, columnObj, raw } = convertWhereToColumn(w);
					return raw ?? { [field]: columnObj };
				}

				const andGroup = where.filter(
					(w) => w.connector === "AND" || !w.connector,
				);
				const orGroup = where.filter((w) => w.connector === "OR");

				const result: Record<string, any> = {};

				if (andGroup.length > 0) {
					const fieldMap: Record<string, any[]> = {};
					// RAW LIKE conditions are ANDed as siblings.
					const rawConditions: any[] = [];

					for (const w of andGroup) {
						const { field, columnObj, raw } = convertWhereToColumn(w);
						if (raw) {
							rawConditions.push(raw);
							continue;
						}
						if (!fieldMap[field]) {
							fieldMap[field] = [];
						}
						fieldMap[field].push(columnObj);
					}

					// Build field conditions - multiple fields are implicitly ANDed
					for (const [field, conditions] of Object.entries(fieldMap)) {
						if (conditions.length === 1) {
							result[field] = conditions[0];
						} else {
							// Multiple conditions for same field - use AND array
							result[field] = {
								AND: conditions,
							};
						}
					}

					if (rawConditions.length > 0) {
						result.AND = rawConditions;
					}
				}

				if (orGroup.length > 0) {
					const orConditions: any[] = [];

					for (const w of orGroup) {
						const { field, columnObj, raw } = convertWhereToColumn(w);
						orConditions.push(raw ?? { [field]: columnObj });
					}

					if (orConditions.length > 0) {
						result.OR = orConditions;
					}
				}

				return result;
			}

			function checkMissingFields(
				schema: Record<string, any>,
				model: string,
				values: Record<string, any>,
			) {
				if (!schema) {
					throw new EntroAuthError(
						"Drizzle adapter failed to initialize. Drizzle Schema not found. Please provide a schema object in the adapter options object.",
					);
				}
				for (const key in values) {
					if (!schema[key]) {
						throw new EntroAuthError(
							`The field "${key}" does not exist in the "${model}" Drizzle schema. Please update your drizzle schema or re-generate using "npx @entro-auth/cli@latest generate".`,
						);
					}
				}
			}

			return {
				async create({ model, modelKey = model, data: values }) {
					const table = getSchema(model);
					checkMissingFields(table, modelKey, values);
					const builder = db.insert(table).values(values);
					const returned = await withReturning(
						model,
						modelKey,
						builder,
						values,
					);
					return returned;
				},
				async findOne({ model, modelKey = model, where, select, join }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);

					if (join) {
						const queryModel = getQueryModel(model);
						if (!db.query || !queryModel) {
							logger.error(
								`[# Drizzle Adapter]: The model "${model}" was not found in the query object. Please update your Drizzle schema to include relations or re-generate using "npx @entro-auth/cli@latest generate".`,
							);
							logger.info("Falling back to regular query");
						} else {
							// oxlint-disable-next-line prefer-const -- assigned once below; declared apart so its type is the wider one
							let includes:
								| Record<string, { limit: number } | boolean>
								| undefined;

							const renamedJoinResults: { key: string; target: string }[] = [];
							const relationKeys = getRelationKeysByModel().get(queryModel);
							includes = {};
							const joinEntries = Object.entries(join);
							for (const [joinModel, joinAttr] of joinEntries) {
								const limit =
									joinAttr.limit ??
									options.advanced?.database?.defaultFindManyLimit ??
									100;
								const isUnique = joinAttr.relation === "one-to-one";
								const relationKey = getJoinRelationKey(
									model,
									joinModel,
									modelKey,
									joinAttr.modelKey ?? joinModel,
									relationKeys,
									isUnique,
								);
								includes[relationKey] = isUnique ? true : { limit };
								if (relationKey !== joinModel) {
									renamedJoinResults.push({
										key: relationKey,
										target: joinModel,
									});
								}
							}
							const clause = convertNewWhereClause(where, model, modelKey);
							const query = db.query[queryModel].findFirst({
								where: clause,
								columns:
									select?.length && select.length > 0
										? select.reduce<Record<string, boolean>>((acc, field) => {
												acc[getFieldName({ model: modelKey, field })] = true;
												return acc;
											}, {})
										: undefined,
								with: includes,
							});
							const res = await query;

							if (res) {
								for (const { key, target } of renamedJoinResults) {
									res[target] = res[key];
									delete res[key];
								}
							}
							return res;
						}
					}

					const query = db
						.select(
							select?.length && select.length > 0
								? select.reduce((acc, field) => {
										const fieldName = getFieldName({
											model: modelKey,
											field,
										});
										return {
											...acc,
											[fieldName]: table[fieldName],
										};
									}, {})
								: undefined,
						)
						.from(table)
						.where(...clause);

					const res = await query;

					if (!res.length) return null;
					return res[0];
				},
				async findMany({
					model,
					modelKey = model,
					where,
					sortBy,
					limit,
					select,
					offset,
					join,
				}) {
					const table = getSchema(model);
					const clause = where
						? convertWhereClause(where, model, modelKey)
						: [];
					const sortFn = sortBy?.direction === "desc" ? desc : asc;

					if (join) {
						const queryModel = getQueryModel(model);
						if (!db.query || !queryModel) {
							logger.error(
								`[# Drizzle Adapter]: The model "${model}" was not found in the query object. Please update your Drizzle schema to include relations or re-generate using "npx @entro-auth/cli@latest generate".`,
							);
							logger.info("Falling back to regular query");
						} else {
							// oxlint-disable-next-line prefer-const -- assigned once below; declared apart so its type is the wider one
							let includes:
								| Record<string, { limit: number; offset?: number } | boolean>
								| undefined;

							const renamedJoinResults: { key: string; target: string }[] = [];
							const relationKeys = getRelationKeysByModel().get(queryModel);
							includes = {};
							const joinEntries = Object.entries(join);
							for (const [joinModel, joinAttr] of joinEntries) {
								const isUnique = joinAttr.relation === "one-to-one";
								const limit =
									joinAttr.limit ??
									options.advanced?.database?.defaultFindManyLimit ??
									100;
								const relationKey = getJoinRelationKey(
									model,
									joinModel,
									modelKey,
									joinAttr.modelKey ?? joinModel,
									relationKeys,
									isUnique,
								);
								includes[relationKey] = isUnique ? true : { limit };
								if (relationKey !== joinModel) {
									renamedJoinResults.push({
										key: relationKey,
										target: joinModel,
									});
								}
							}
							let orderBy: Record<string, "asc" | "desc"> | undefined =
								undefined;
							if (sortBy?.field) {
								const fieldName = getFieldName({
									model: modelKey,
									field: sortBy.field,
								});
								orderBy = {
									[fieldName]: sortBy.direction === "desc" ? "desc" : "asc",
								};
							}

							const query = db.query[queryModel].findMany({
								// Drizzle rejects `where: undefined`; leave the key out
								// when there is nothing to filter on.
								...(where?.length
									? { where: convertNewWhereClause(where, model, modelKey) }
									: {}),
								with: includes,
								columns:
									select?.length && select.length > 0
										? select.reduce<Record<string, boolean>>((acc, field) => {
												acc[getFieldName({ model: modelKey, field })] = true;
												return acc;
											}, {})
										: undefined,
								limit: limit ?? 100,
								offset: offset ?? 0,
								orderBy,
							});
							const res = await query;
							if (res) {
								for (const item of res) {
									for (const { key, target } of renamedJoinResults) {
										item[target] = item[key];
										delete item[key];
									}
								}
							}
							return res;
						}
					}

					let builder = db
						.select(
							select?.length && select.length > 0
								? select.reduce((acc, field) => {
										const fieldName = getFieldName({
											model: modelKey,
											field,
										});
										return {
											...acc,
											[fieldName]: table[fieldName],
										};
									}, {})
								: undefined,
						)
						.from(table);

					const effectiveLimit = limit;
					const effectiveOffset = offset;

					if (typeof effectiveLimit !== "undefined") {
						builder = builder.limit(effectiveLimit);
					}

					if (typeof effectiveOffset !== "undefined") {
						builder = builder.offset(effectiveOffset);
					}

					if (sortBy?.field) {
						builder = builder.orderBy(
							sortFn(
								table[getFieldName({ model: modelKey, field: sortBy?.field })],
							),
						);
					}

					const res = await builder.where(...clause);
					return res;
				},
				async count({ model, modelKey = model, where }) {
					const table = getSchema(model);
					const clause = where
						? convertWhereClause(where, model, modelKey)
						: [];
					const res = await db
						.select({ count: count() })
						.from(table)
						.where(...clause);
					return res[0].count;
				},
				async update({ model, modelKey = model, where, update: values }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);
					const builder = db
						.update(table)
						.set(values)
						.where(...clause);
					return await withReturning(
						model,
						modelKey,
						builder,
						values as any,
						where,
					);
				},
				async updateMany({ model, modelKey = model, where, update: values }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);
					const builder = db
						.update(table)
						.set(values)
						.where(...clause);
					return countWritten(builder, "updateMany", {
						model,
						modelKey,
						where,
					});
				},
				async delete({ model, modelKey = model, where }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);
					const builder = db.delete(table).where(...clause);
					return await builder;
				},
				async deleteMany({ model, modelKey = model, where }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);
					const builder = db.delete(table).where(...clause);
					return countWritten(builder, "deleteMany", {
						model,
						modelKey,
						where,
					});
				},
				async consumeOne({ model, modelKey = model, where }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);
					const idField = getFieldName({ model: modelKey, field: "id" });
					const idColumn = table[idField];

					if (config.provider === "mysql") {
						const claimFromTransaction = async (tx: DB) => {
							const rows = await tx
								.select()
								.from(table)
								.where(...clause)
								.for("update")
								.limit(1);
							const target = rows[0];
							if (!target) return null;
							const targetId = target[idField] ?? (target as any).id;
							if (targetId === undefined || targetId === null || !idColumn) {
								return null;
							}
							const delRes = await tx
								.delete(table)
								.where(eq(idColumn, targetId))
								.execute();
							// This branch only runs for mysql, but route through the shared
							// helper so the affected-row read stays in one place.
							const delCount = getAffectedRowCount(delRes, "consumeOne", {
								model,
								where,
							});
							return delCount > 0 ? (target as any) : null;
						};
						return inTransaction
							? claimFromTransaction(db)
							: db.transaction(claimFromTransaction);
					}

					if (!idColumn) {
						return null;
					}
					const candidate = db
						.select({ id: idColumn })
						.from(table)
						.where(...clause)
						.limit(1);
					// Locking makes PostgreSQL re-check the guard when a concurrent
					// consumer wins the row first. SQLite has no row locks.
					const targetIds =
						config.provider === "sqlite" ? candidate : candidate.for("update");
					const deleted = await db
						.delete(table)
						.where(inArray(idColumn, targetIds))
						.returning();
					return (deleted[0] as any) ?? null;
				},
				async incrementOne({ model, modelKey = model, where, increment, set }) {
					const table = getSchema(model);
					const clause = convertWhereClause(where, model, modelKey);
					const idField = getFieldName({ model: modelKey, field: "id" });
					const idColumn = table[idField];

					const assignments: Record<string, unknown> = {};
					for (const [field, delta] of Object.entries(increment)) {
						const columnName = getFieldName({ model: modelKey, field });
						const column = table[columnName];
						if (!column) {
							throw new EntroAuthError(
								`The field "${field}" does not exist in the schema for the model "${model}". Please update your schema.`,
							);
						}
						// A counter that was never written is NULL, and `NULL + delta`
						// stays NULL, so it counts from 0.
						assignments[columnName] =
							sql`COALESCE(${column}, 0) + ${sql.param(delta)}`;
					}
					if (set) {
						for (const [field, value] of Object.entries(set)) {
							const columnName = getFieldName({ model: modelKey, field });
							if (!table[columnName]) {
								throw new EntroAuthError(
									`The field "${field}" does not exist in the schema for the model "${model}". Please update your schema.`,
								);
							}
							assignments[columnName] = value;
						}
					}

					if (config.provider === "mysql") {
						const mutateInTransaction = async (tx: DB) => {
							const rows = await tx
								.select()
								.from(table)
								.where(...clause)
								.for("update")
								.limit(1);
							const target = rows[0];
							if (!target) return null;
							const targetId = target[idField] ?? (target as any).id;
							if (targetId === undefined || targetId === null || !idColumn) {
								return null;
							}
							await tx
								.update(table)
								.set(assignments)
								.where(eq(idColumn, targetId))
								.execute();
							const updated = await tx
								.select()
								.from(table)
								.where(eq(idColumn, targetId))
								.limit(1)
								.execute();
							return (updated[0] as any) ?? null;
						};
						return inTransaction
							? mutateInTransaction(db)
							: db.transaction(mutateInTransaction);
					}

					if (!idColumn) {
						return null;
					}
					const targetIds = db
						.select({ id: idColumn })
						.from(table)
						.where(...clause)
						.limit(1);
					// The guard is repeated on the UPDATE itself: PostgreSQL re-checks
					// an UPDATE's own WHERE after waiting on a concurrent writer, but not
					// an uncorrelated subquery's, so a guard that lives only in
					// `targetIds` is never re-evaluated (#10557). See the same code in
					// ../drizzle-adapter.ts.
					const updated = await db
						.update(table)
						.set(assignments)
						.where(and(...clause, inArray(idColumn, targetIds)))
						.returning();
					return (updated[0] as any) ?? null;
				},
				async createSchema(props) {
					const { generateDrizzleSchema } =
						await import("./generate-drizzle-schema");
					return await generateDrizzleSchema({
						adapterConfig: config,
						options: options,
						provider: config.provider,
						camelCase: config.camelCase,
						file: props.file,
						tables: props.tables,
					});
				},
				...(config.provider === "pg"
					? {
							async getMigrations({ tables }: { tables: EntroAuthDBSchema }) {
								const { planDrizzleMigrations } = await import("./migrate");
								return planDrizzleMigrations(db, options, config, tables);
							},
						}
					: {}),
				options: config,
			};
		};
	let adapterOptions: AdapterFactoryOptions | null = null;
	adapterOptions = {
		config: {
			adapterId: "drizzle",
			adapterName: "Drizzle Adapter",
			usePlural: config.usePlural ?? false,
			debugLogs: config.debugLogs ?? false,
			supportsUUIDs: config.provider === "pg",
			// All providers generate schemas where Drizzle handles JSON serialization:
			//   - PostgreSQL: native `jsonb` column.
			//   - MySQL: `json()` column (Drizzle stringifies the driver value).
			//   - SQLite: `text(..., { mode: "json" })` column (Drizzle stringifies).
			// If Entro Auth also pre-stringified, the value would be JSON-encoded twice.
			supportsJSON: true,
			// For SQLite and MySQL, the generated schema uses JSON-mode columns
			// (`text({ mode: "json" })` / `json()`) which means Drizzle handles
			// serialization. So we don't need to pre-stringify arrays (which would
			// cause double-stringification). For PostgreSQL, native arrays are used.
			// See: https://github.com/better-auth/better-auth/issues/7440
			supportsArrays: true,
			customTransformInput: ({ data, fieldAttributes, model, field }) => {
				if (fieldAttributes.type !== "date") return data;
				const table =
					config.schema?.[model] ??
					db._?.relations?.[model]?.table ??
					db._?.fullSchema?.[model];
				return toDriverDate(data, table?.[field], config.provider);
			},
			customTransformOutput: ({ data, fieldAttributes }) => {
				if (fieldAttributes.type !== "date" || data == null) return data;
				return fromDriverDate(data);
			},
			transaction:
				(config.transaction ?? false) || rls
					? (cb) =>
							db.transaction(async (tx: DB) => {
								const settings = rls && rlsStatement(rls);
								if (settings) await tx.execute(settings);
								const adapter = createAdapterFactory({
									config: {
										...adapterOptions!.config,
										transaction: false,
									},
									adapter: createCustomAdapter(tx, true),
								})(lazyOptions!);
								return cb(adapter);
							})
					: false,
		},
		adapter: createCustomAdapter(db),
	};
	const adapter = createAdapterFactory(adapterOptions);
	return (options: EntroAuthOptions): DBAdapter<EntroAuthOptions> => {
		lazyOptions = options;
		const instance = adapter(options);
		// The schema object first, then the database behind it. `db` may be made
		// on first use, so nothing here touches it before the check runs.
		const schemaCheck = createSchemaCheck(
			async () => {
				const relations: Record<string, { table: unknown }> =
					db._?.relations ?? {};
				const schema = {
					...db._?.fullSchema,
					...Object.fromEntries(
						Object.entries(relations).map(([name, relation]) => [
							name,
							relation.table,
						]),
					),
					...config.schema,
				};
				const findings = findDrizzleSchemaProblems(
					schema,
					options,
					config.usePlural,
				);
				// A stand-in for a database takes no raw query.
				if (findings.length || !canReadDatabase(db, config.provider)) {
					return findings;
				}
				return {
					source: "drizzle-database",
					findings: await findDatabaseProblems(
						db,
						config.provider,
						schema,
						options,
						config.usePlural,
					),
				};
			},
			"drizzle",
			db,
		);
		registerSchemaCheck(instance, schemaCheck, {
			runtimeEnabled: checksSchema(options),
		});
		if (rls) runInTransactions(instance, { transactional: true });
		return instance;
	};
};
