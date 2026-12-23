import type { EntroAuthOptions } from "@entro-auth/core";
import type {
	BuildColumns,
	ColumnBuilderBase,
	Table,
	UnionToIntersection,
} from "drizzle-orm";
import type {
	MySqlBigInt53Builder,
	MySqlBooleanBuilder,
	MySqlEnumColumnBuilder,
	MySqlIntBuilder,
	MySqlJsonBuilder,
	MySqlTableWithColumns,
	MySqlTextBuilder,
	MySqlTimestampBuilder,
} from "drizzle-orm/mysql-core";
import type {
	AnyPgColumnBuilder,
	PgBigInt53Builder,
	PgBooleanBuilder,
	PgBuildColumns,
	PgIntegerBuilder,
	PgJsonbBuilder,
	PgTableWithColumns,
	PgTextBuilder,
	PgTimestampBuilder,
	PgUUIDBuilder,
} from "drizzle-orm/pg-core";
import type {
	SQLiteBooleanBuilder,
	SQLiteIntegerBuilder,
	SQLiteTableWithColumns,
	SQLiteTextBuilder,
	SQLiteTextJsonBuilder,
	SQLiteTimestampBuilder,
} from "drizzle-orm/sqlite-core";
import type { DrizzleProvider } from "./describe-drizzle-schema";

/*
 * The types of the tables `buildDrizzleSchema` builds: `describeDrizzleSchema`
 * restated over the types of the options. Column types are Drizzle's own
 * builders', so a table infers what the generated file's table infers.
 *
 * Where the options' types do not say what the run-time value is (a
 * `modelName` typed `string`, a plugin typed `EntroAuthPlugin`), the table is a
 * plain `Table` or is left to an index signature. A type that says less is
 * safe; one that guesses is not.
 */

/** What the types of the options do not say. */
export interface Unknown {
	readonly "~unknown": true;
}

export type IsUnknown<T> = [T] extends [Unknown] ? true : false;

/** The value of a string option, `Default` when the options do not set it. */
type StringOption<
	T,
	Key extends string,
	Default extends string,
> = Key extends keyof T
	? string extends T[Key]
		? Unknown
		: T[Key] extends string
			? T[Key]
			: Unknown
	: Default;

/** An option by name, `{}` when the options do not have it. */
type Option<T, Key extends string> = Key extends keyof T
	? undefined extends T[Key]
		? Unknown
		: T[Key]
	: {};

export type Merge<A, B> = {
	[Key in keyof A | keyof B]: Key extends keyof B
		? B[Key]
		: Key extends keyof A
			? A[Key]
			: never;
};

// --- The core tables -------------------------------------------------------

interface Text {
	type: "string";
}
interface OptionalText extends Text {
	required: false;
}
interface OptionalDate {
	type: "date";
	required: false;
}
interface UserReference extends Text {
	references: { model: "user"; field: "id" };
}
/** A date the database or `$onUpdate` fills in. */
interface AutomaticDate {
	type: "date";
	automatic: true;
}

/**
 * The fields `getAuthTables` gives the core tables. It returns them without
 * their literal types, so they are stated again here; `build-schema.test.ts`
 * compares the types with a generated schema.
 */
export interface CoreTableFields {
	user: {
		name: Text;
		email: Text;
		emailVerified: { type: "boolean"; defaultValue: false };
		image: OptionalText;
		createdAt: AutomaticDate;
		updatedAt: AutomaticDate;
	};
	session: {
		expiresAt: { type: "date" };
		token: Text;
		createdAt: AutomaticDate;
		updatedAt: AutomaticDate;
		ipAddress: OptionalText;
		userAgent: OptionalText;
		userId: UserReference;
	};
	account: {
		accountId: Text;
		providerId: Text;
		userId: UserReference;
		accessToken: OptionalText;
		refreshToken: OptionalText;
		idToken: OptionalText;
		accessTokenExpiresAt: OptionalDate;
		refreshTokenExpiresAt: OptionalDate;
		scope: OptionalText;
		password: OptionalText;
		createdAt: AutomaticDate;
		updatedAt: AutomaticDate;
	};
	verification: {
		identifier: Text;
		value: Text;
		expiresAt: { type: "date" };
		createdAt: AutomaticDate;
		updatedAt: AutomaticDate;
	};
	rateLimit: {
		key: Text;
		count: { type: "number" };
		lastRequest: { type: "number"; bigint: true };
	};
}

/** A core table's fields, under the names `user.fields` and the like give. */
type CoreFields<Options, Key extends string> = Key extends keyof CoreTableFields
	? {
			[Field in keyof CoreTableFields[Key]]: CoreTableFields[Key][Field] & {
				fieldName: StringOption<
					Option<Option<Options, Key>, "fields">,
					Field & string,
					Field & string
				>;
			};
		}
	: {};

// --- The plugins' tables ---------------------------------------------------

type PluginOf<Options> = Options extends { plugins: readonly (infer Plugin)[] }
	? Plugin
	: never;

/** The `schema` a plugin was given, to rename its tables and fields. */
type PluginSchemaOption<Plugin> = Plugin extends {
	options: { schema: infer Schema extends object };
}
	? Schema
	: {};

/** A plugin's tables, by key; none for one whose type does not list them. */
type PluginSchema<Plugin> = Plugin extends { schema: infer Schema }
	? string extends keyof Schema
		? {}
		: Schema
	: {};

type PluginTableKey<Plugin> = Plugin extends unknown
	? keyof PluginSchema<Plugin> & string
	: never;

/** Whether some plugin's type does not say which tables it has. */
type HasUntypedPlugin<Plugin> = true extends (
	Plugin extends unknown
		? Plugin extends { schema: infer Schema }
			? string extends keyof Schema
				? true
				: false
			: "schema" extends keyof Plugin
				? true
				: false
		: never
)
	? true
	: false;

/** One plugin's fields for a table: `Unknown` where its `schema` renames them. */
type FieldsOfPlugin<Plugin, Key extends string> = Plugin extends unknown
	? PluginSchema<Plugin> extends { [K in Key]: { fields: infer Fields } }
		? PluginSchemaOption<Plugin> extends { [K in Key]: { fields: object } }
			? Unknown
			: Fields
		: never
	: never;

type PluginFields<Plugin, Key extends string> = [
	FieldsOfPlugin<Plugin, Key>,
] extends [never]
	? {}
	: UnionToIntersection<FieldsOfPlugin<Plugin, Key>>;

type NameOfPluginTable<Plugin, Key extends string> = Plugin extends unknown
	? Key extends keyof PluginSchema<Plugin>
		? PluginSchemaOption<Plugin> extends { [K in Key]: infer Renamed }
			? StringOption<Renamed, "modelName", Key>
			: PluginSchema<Plugin>[Key] extends { modelName: infer Name }
				? string extends Name
					? Key
					: Name
				: Key
		: never
	: never;

type HasDisabledMigration<Plugin, Key extends string> = true extends (
	Plugin extends unknown
		? PluginSchema<Plugin> extends { [K in Key]: { disableMigration: infer D } }
			? D extends false | undefined
				? false
				: true
			: false
		: never
)
	? true
	: false;

// --- Tables: names and fields ----------------------------------------------

type CoreKey = "user" | "session" | "account" | "verification";

/** Whether a core table may be missing, kept in secondary storage instead. */
export type MayBeMissing<Options, Key extends string> = Key extends
	| "session"
	| "verification"
	? "secondaryStorage" extends keyof Options
		? Option<Options, Key> extends {
				[
					K in Key extends "session"
						? "storeSessionInDatabase"
						: "storeInDatabase"
				]: true;
			}
			? false
			: true
		: false
	: HasDisabledMigration<PluginOf<Options>, Key>;

type RateLimitKey<Options> = Options extends {
	rateLimit: { storage: "database" };
}
	? "rateLimit"
	: never;

export type TableKey<Options> =
	| CoreKey
	| RateLimitKey<Options>
	| PluginTableKey<PluginOf<Options>>;

export type ModelName<
	Options,
	Key extends string,
> = Key extends keyof CoreTableFields
	? StringOption<Option<Options, Key>, "modelName", Key>
	: NameOfPluginTable<PluginOf<Options>, Key>;

type AdditionalFields<Options, Key extends string> = Key extends CoreKey
	? Option<Option<Options, Key>, "additionalFields">
	: {};

/** The fields of a table: the core's, then the plugins', then the application's. */
export type TableFields<Options, Key extends string> =
	IsUnknown<PluginFields<PluginOf<Options>, Key>> extends true
		? Unknown
		: IsUnknown<AdditionalFields<Options, Key>> extends true
			? Unknown
			: string extends keyof AdditionalFields<Options, Key>
				? Unknown
				: Merge<
						Merge<
							CoreFields<Options, Key>,
							PluginFields<PluginOf<Options>, Key>
						>,
						AdditionalFields<Options, Key>
					>;

type ColumnKey<Field, Key> = Field extends { fieldName: infer Name }
	? string extends Name
		? Unknown
		: Name
	: Key;

/** Whether the name of some column is not in the types. */
type HasUnknownColumn<Fields> = true extends {
	[Key in keyof Fields]: IsUnknown<ColumnKey<Fields[Key], Key>>;
}[keyof Fields]
	? true
	: false;

// --- Columns ---------------------------------------------------------------

/** What of the options and the adapter's settings decides a column's type. */
interface Context {
	provider: DrizzleProvider;
	/** What ids hold; `Unknown` when the options' types do not say. */
	ids: "text" | "serial" | "uuid" | Unknown;
	jsonArrays: boolean;
}

/** Any column whose values the types do not tell. */
interface UnknownBuilder {
	_: { dataType: "custom"; data: unknown; driverParam: unknown };
}

/** The builder for each type of field, in each dialect. */
interface Builders<Enum extends [string, ...string[]]> {
	pg: {
		string: PgTextBuilder;
		enum: PgTextBuilder<Enum>;
		boolean: PgBooleanBuilder;
		number: PgIntegerBuilder;
		bigint: PgBigInt53Builder;
		date: PgTimestampBuilder;
		json: PgJsonbBuilder;
		uuid: PgUUIDBuilder;
	};
	mysql: {
		string: MySqlTextBuilder<[string, ...string[]]>;
		enum: MySqlEnumColumnBuilder<Enum>;
		boolean: MySqlBooleanBuilder;
		number: MySqlIntBuilder<false>;
		bigint: MySqlBigInt53Builder<false>;
		date: MySqlTimestampBuilder;
		json: MySqlJsonBuilder;
		uuid: MySqlTextBuilder<[string, ...string[]]>;
	};
	sqlite: {
		string: SQLiteTextBuilder<[string, ...string[]]>;
		enum: SQLiteTextBuilder<Enum>;
		boolean: SQLiteBooleanBuilder;
		number: SQLiteIntegerBuilder;
		bigint: SQLiteIntegerBuilder;
		date: SQLiteTimestampBuilder;
		json: SQLiteTextJsonBuilder;
		uuid: SQLiteTextBuilder<[string, ...string[]]>;
	};
}

type BuilderOf<
	C extends Context,
	Kind extends keyof Builders<[string]>["pg"],
	Enum extends string = string,
> = Builders<[Enum, ...Enum[]]>[C["provider"]][Kind];

/** The column of an id, or of a reference to one. */
type IdBuilder<C extends Context> =
	IsUnknown<C["ids"]> extends true
		? UnknownBuilder
		: C["ids"] extends "serial"
			? BuilderOf<C, "number">
			: C["ids"] extends "uuid"
				? BuilderOf<C, "uuid">
				: BuilderOf<C, "string">;

type NumberBuilder<C extends Context, Field> = Field extends { bigint: true }
	? BuilderOf<C, "bigint">
	: BuilderOf<C, "number">;

type ArrayBuilder<C extends Context, Item, Value> = C["provider"] extends "pg"
	? C["jsonArrays"] extends true
		? With<BuilderOf<C, "json">, { $type: Value[] }>
		: With<Item, { dimensions: 1 }>
	: With<BuilderOf<C, "json">, { $type: Value[] }>;

type ValueBuilder<C extends Context, Field> = Field extends {
	type: infer Type;
}
	? Type extends readonly (infer Value extends string)[]
		? BuilderOf<C, "enum", Value>
		: Type extends "string"
			? BuilderOf<C, "string">
			: Type extends "boolean"
				? BuilderOf<C, "boolean">
				: Type extends "number"
					? NumberBuilder<C, Field>
					: Type extends "date"
						? BuilderOf<C, "date">
						: Type extends "json"
							? BuilderOf<C, "json">
							: Type extends "string[]"
								? ArrayBuilder<C, BuilderOf<C, "string">, string>
								: Type extends "number[]"
									? ArrayBuilder<C, NumberBuilder<C, Field>, number>
									: UnknownBuilder
	: UnknownBuilder;

type FieldBuilder<C extends Context, Field> = Field extends {
	references: { field: infer Referenced };
}
	? Referenced extends "id"
		? IdBuilder<C>
		: string extends Referenced
			? // Text either way when ids are text; otherwise it may hold an id.
				C["ids"] extends "text"
				? ValueBuilder<C, Field>
				: UnknownBuilder
			: ValueBuilder<C, Field>
	: ValueBuilder<C, Field>;

/** A builder after a call such as `notNull()`, which adds to its `_`. */
type With<Builder, Change> = Builder extends { _: infer Config }
	? { _: Config & Change }
	: never;

/**
 * Whether an insert may leave the column out. The types do not say what a
 * function returns, so a default given as one is not counted, though
 * `() => new Date()` does become the database's.
 */
type HasDatabaseDefault<Field> = Field extends { automatic: true }
	? true
	: Field extends { type: "date"; onUpdate: () => unknown }
		? true
		: Field extends { defaultValue: infer Value }
			? [Value] extends [
					| Date
					| string
					| number
					| boolean
					| readonly unknown[]
					| { [key: string]: unknown },
				]
				? [Value] extends [() => unknown]
					? false
					: true
				: false
			: false;

type ColumnBuilder<C extends Context, Field> = With<
	FieldBuilder<C, Field>,
	(Field extends { required: infer Required }
		? [Required] extends [true]
			? { notNull: true }
			: {}
		: "required" extends keyof Field
			? {}
			: { notNull: true }) &
		(HasDatabaseDefault<Field> extends true ? { hasDefault: true } : {})
>;

/** The `id` column: only a text id has to be given on insert. */
type IdColumnBuilder<C extends Context> = With<
	IdBuilder<C>,
	{ notNull: true; isPrimaryKey: true } & (C["ids"] extends "serial"
		? { hasDefault: true } & (C["provider"] extends "pg"
				? { identity: "byDefault" }
				: C["provider"] extends "mysql"
					? { isAutoincrement: true }
					: {})
		: C["ids"] extends "uuid"
			? C["provider"] extends "pg"
				? { hasDefault: true }
				: {}
			: {})
>;

type TableColumns<C extends Context, Fields> = {
	id: IdColumnBuilder<C>;
} & {
	[Key in keyof Fields as ColumnKey<Fields[Key], Key> & string]: ColumnBuilder<
		C,
		Fields[Key]
	>;
};

export type Flatten<T> = { [Key in keyof T]: T[Key] };

// --- Names in the database -------------------------------------------------

type Letter =
	| (
			| "a"
			| "b"
			| "c"
			| "d"
			| "e"
			| "f"
			| "g"
			| "h"
			| "i"
			| "j"
			| "k"
			| "l"
			| "m"
	  )
	| (
			| "n"
			| "o"
			| "p"
			| "q"
			| "r"
			| "s"
			| "t"
			| "u"
			| "v"
			| "w"
			| "x"
			| "y"
			| "z"
	  );
type Digit = `${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;

/**
 * `twoFactor` as `two_factor`. A name with capitals in a row is `string` from
 * there on: the run time splits it by a rule not restated here.
 */
type SnakeCase<
	Name extends string,
	Previous extends "word" | "capital" | "other" = "other",
> = Name extends `${infer Char}${infer Rest}`
	? Char extends Uppercase<Letter>
		? Previous extends "capital"
			? string
			: `${Previous extends "word" ? "_" : ""}${Lowercase<Char>}${SnakeCase<Rest, "capital">}`
		: `${Char}${SnakeCase<Rest, Char extends Letter | Digit ? "word" : "other">}`
	: "";

type DatabaseName<Config, Key extends string> = "camelCase" extends keyof Config
	? Config["camelCase" & keyof Config] extends true
		? Key
		: Config["camelCase" & keyof Config] extends false | undefined
			? SnakeCase<Key>
			: string
	: SnakeCase<Key>;

type SchemaNameOf<Config> = Config extends {
	provider: "pg";
	schemaName: infer Name extends string;
}
	? Name
	: undefined;

// --- The built tables ------------------------------------------------------

type BuiltTable<
	C extends Context,
	Name extends string,
	SchemaName extends string | undefined,
	Columns,
> = C["provider"] extends "pg"
	? Columns extends Record<string, AnyPgColumnBuilder>
		? PgTableWithColumns<{
				name: Name;
				schema: SchemaName;
				columns: PgBuildColumns<Name, Columns>;
				dialect: "pg";
				isAlias: false;
			}>
		: never
	: Columns extends Record<string, ColumnBuilderBase>
		? C["provider"] extends "mysql"
			? MySqlTableWithColumns<{
					name: Name;
					schema: undefined;
					columns: BuildColumns<Name, Columns, "mysql">;
					dialect: "mysql";
					isAlias: false;
				}>
			: SQLiteTableWithColumns<{
					name: Name;
					schema: undefined;
					columns: BuildColumns<Name, Columns, "sqlite">;
					dialect: "sqlite";
					isAlias: false;
				}>
		: never;

type TableOf<Options, Config, C extends Context, Key extends string, Name> =
	TableFields<Options, Key> extends infer Fields
		? IsUnknown<Fields> extends true
			? Table
			: HasUnknownColumn<Fields> extends true
				? Table
				: BuiltTable<
						C,
						DatabaseName<Config, Name & string>,
						SchemaNameOf<Config>,
						Flatten<TableColumns<C, Fields>>
					>
		: never;

export type IsUnion<T, All = T> = T extends unknown
	? [All] extends [T]
		? false
		: true
	: never;

type IdsOf<Options> =
	Option<Option<Options, "advanced">, "database"> extends infer Database
		? IsUnknown<Database> extends true
			? Unknown
			: "generateId" extends keyof Database
				? Database["generateId" & keyof Database] extends infer Generate
					? Generate extends "serial" | "uuid"
						? IsUnion<Generate> extends true
							? Unknown
							: Generate
						: "serial" extends Generate
							? Unknown
							: "text"
					: never
				: "text"
		: never;

/** The settings that decide the types, or `Unknown` when they are not literal. */
type ContextOf<Options, Config> = Config extends {
	provider: infer Provider extends DrizzleProvider;
}
	? IsUnion<Provider> extends true
		? Unknown
		: {
				provider: Provider;
				ids: IdsOf<Options>;
				jsonArrays: Config extends { arrays: "json" } ? true : false;
			}
	: Unknown;

/** The `s` that `usePlural` adds to a table's key. */
export type PluralOf<Config> = "usePlural" extends keyof Config
	? Config["usePlural" & keyof Config] extends true
		? "s"
		: Config["usePlural" & keyof Config] extends false | undefined
			? ""
			: Unknown
	: "";

type Tables<
	Options,
	Config,
	C extends Context,
	Plural extends string,
> = Flatten<
	{
		[
			Key in TableKey<Options> as MayBeMissing<Options, Key> extends true
				? never
				: ModelName<Options, Key> extends infer Name extends string
					? `${Name}${Plural}`
					: never
		]: TableOf<
			Options,
			Config,
			C,
			Key,
			`${ModelName<Options, Key> & string}${Plural}`
		>;
	} & {
		[
			Key in TableKey<Options> as MayBeMissing<Options, Key> extends true
				? ModelName<Options, Key> extends infer Name extends string
					? `${Name}${Plural}`
					: never
				: never
		]?: TableOf<
			Options,
			Config,
			C,
			Key,
			`${ModelName<Options, Key> & string}${Plural}`
		>;
	}
>;

/** Whether the options have a table whose name their types do not say. */
type HasUnnamedTable<Options> = true extends
	| HasUntypedPlugin<PluginOf<Options>>
	| {
			[Key in TableKey<Options>]: IsUnknown<ModelName<Options, Key>>;
	  }[TableKey<Options>]
	? true
	: false;

/** Whether nothing in the options' type is set, as in `EntroAuthOptions` itself. */
type IsWide<Options> = {} extends Options
	? [keyof Options] extends [never]
		? false
		: true
	: false;

/**
 * The tables `buildDrizzleSchema` returns for these options and adapter
 * settings, by model name, each typed as the generated file's: columns of the
 * core, of the plugins and of `additionalFields`.
 *
 * Options typed as `EntroAuthOptions` say nothing about their tables, so the
 * result is a record of plain `Table`s. Keep their own type with `satisfies`.
 */
export type AuthTables<Options = EntroAuthOptions, Config = {}> =
	IsWide<Options> extends true
		? Record<string, Table>
		: "tables" extends keyof Config
			? Record<string, Table>
			: ContextOf<Options, Config> extends infer C extends Context
				? PluralOf<Config> extends infer Plural extends string
					? HasUnnamedTable<Options> extends true
						? Tables<Options, Config, C, Plural> & Record<string, Table>
						: Tables<Options, Config, C, Plural>
					: Record<string, Table>
				: Record<string, Table>;
