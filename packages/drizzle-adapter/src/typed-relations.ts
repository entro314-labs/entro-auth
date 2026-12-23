import type { EntroAuthOptions } from "@entro-auth/core";
import type {
	defineRelationsPart,
	ExtractTablesFromSchema,
	ExtractTablesWithRelationsParts,
	Many,
	One,
	RelationsRecord,
} from "drizzle-orm";
import type {
	AuthTables,
	Flatten,
	IsUnion,
	IsUnknown,
	MayBeMissing,
	Merge,
	ModelName,
	PluralOf,
	TableFields,
	TableKey,
	Unknown,
} from "./typed-tables";

/*
 * The type of the relations `buildDrizzleSchema` builds: the relations of
 * `describeDrizzleSchema`, restated over the types of the options. As for the
 * tables, a relation the types cannot be sure of is left out.
 */

/** The table a reference names, by its key or its model name. */
type ReferencedTable<Options, Model> = string extends Model
	? Unknown
	: Model extends TableKey<Options>
		? Model
		: {
					[Key in TableKey<Options>]: ModelName<Options, Key> extends Model
						? Key
						: never;
			  }[TableKey<Options>] extends infer Key
			? [Key] extends [never]
				? Unknown
				: Key
			: never;

type IsUnique<Field> = "unique" extends keyof Field
	? Field["unique" & keyof Field] extends infer Unique
		? [Unique] extends [true]
			? true
			: [Unique] extends [false | undefined]
				? false
				: Unknown
		: never
	: false;

interface ForeignKey {
	/** The key of the referenced table, or `Unknown`. */
	to: unknown;
	/** `true`, `false` or `Unknown`. */
	unique: unknown;
}

/** A table's foreign keys, by field; `Unknown` when its fields are. */
type ForeignKeysOf<Options, Fields> =
	IsUnknown<Fields> extends true
		? Unknown
		: {
				[
					Field in keyof Fields as "references" extends keyof Fields[Field]
						? Field
						: never
				]: {
					to: Fields[Field] extends { references: { model: infer Model } }
						? ReferencedTable<Options, Model>
						: Unknown;
					unique: IsUnique<Fields[Field]>;
				};
			};

/** The foreign keys of every table that is certain to be built. */
type ForeignKeys<Options> = {
	[
		Key in TableKey<Options> as MayBeMissing<Options, Key> extends true
			? never
			: Key
	]: ForeignKeysOf<Options, TableFields<Options, Key>>;
};

type ExportName<
	Options,
	Plural extends string,
	Key,
> = `${ModelName<Options, Key & string> & string}${Plural}`;

/**
 * The relation to each table this one references, under that table's model
 * name. A second foreign key to the same table gets a name of its own, but
 * which of them is the second depends on the order of the fields, which types
 * do not have: only the first one's name is certain.
 */
type OwnRelations<Options, Plural extends string, All, Own> = {
	[
		Field in keyof Own as Own[Field] extends { to: infer To extends keyof All }
			? ModelName<Options, To & string> & string
			: never
	]: Own[Field] extends { to: infer To }
		? One<ExportName<Options, Plural, To>, true>
		: never;
};

/** The fields of `Other` that reference `Key`, each with whether it is unique. */
type FieldsReferencing<Other, Key> = {
	[
		Field in keyof Other as Other[Field] extends { to: Key } ? Field : never
	]: Other[Field] extends ForeignKey ? Other[Field]["unique"] : never;
};

/** Whether the types leave a foreign key of `Other` open. */
type HasUnknownForeignKey<Other> =
	IsUnknown<Other> extends true
		? true
		: true extends {
					[Field in keyof Other]: Other[Field] extends ForeignKey
						? true extends
								| IsUnknown<Other[Field]["to"]>
								| IsUnknown<Other[Field]["unique"]>
							? true
							: false
						: false;
			  }[keyof Other]
			? true
			: false;

type NotUnique<Referencing> = {
	[Field in keyof Referencing]: Referencing[Field] extends true ? never : Field;
}[keyof Referencing];

type ManyName<Name extends string, Plural extends string> = Plural extends "s"
	? Name
	: Name extends `${string}s`
		? Name
		: `${Name}s`;

/** The relations one other table's foreign keys give this one, as entries. */
type EntriesFrom<Name extends string, Plural extends string, Referencing> = [
	keyof Referencing,
] extends [never]
	? never
	: NotUnique<Referencing> extends infer Fields
		? [Fields] extends [never]
			? { name: Name; relation: One<Name, true> }
			: IsUnion<Fields> extends true
				? Fields extends string
					? {
							name: `${ManyName<Name, Plural>}By${Capitalize<Fields>}`;
							relation: Many<Name>;
						}
					: never
				: { name: ManyName<Name, Plural>; relation: Many<Name> }
		: never;

/** The relations the other tables' foreign keys give this one. */
type ReverseRelations<Options, Plural extends string, All, Key> = {
	[Other in Exclude<keyof All, Key>]: HasUnknownForeignKey<
		All[Other]
	> extends true
		? never
		: EntriesFrom<
				ExportName<Options, Plural, Other>,
				Plural,
				FieldsReferencing<All[Other], Key>
			>;
}[Exclude<keyof All, Key>] extends infer Entry extends {
	name: string;
	relation: unknown;
}
	? { [E in Entry as E["name"]]: E["relation"] }
	: never;

/** The tables some foreign key references. */
type Referenced<All> = {
	[Key in keyof All]: {
		[Field in keyof All[Key]]: All[Key][Field] extends ForeignKey
			? All[Key][Field]["to"]
			: never;
	}[keyof All[Key]];
}[keyof All];

type RelationsConfig<Options, Plural extends string, All> = {
	// Drizzle's part has no entry for a table without relations.
	[
		Key in keyof All as Key extends Referenced<All>
			? ExportName<Options, Plural, Key>
			: [keyof OwnRelations<Options, Plural, All, All[Key]>] extends [never]
				? never
				: ExportName<Options, Plural, Key>
	]: Flatten<
		Merge<
			OwnRelations<Options, Plural, All, All[Key]>,
			ReverseRelations<Options, Plural, All, Key>
		>
	>;
};

/**
 * The relations part `buildDrizzleSchema` returns for these options and
 * adapter settings, typed as the generated file's `authRelations`, so
 * `db.query.user.findMany({ with: { sessions: true } })` knows its result.
 *
 * Where `AuthTables` is a record of plain tables, or has some the types do not
 * name, this is any relations part.
 */
export type AuthRelations<Options = EntroAuthOptions, Config = {}> =
	AuthTables<Options, Config> extends infer Tables extends Record<
		string,
		unknown
	>
		? string extends keyof Tables
			? ReturnType<typeof defineRelationsPart>
			: PluralOf<Config> extends infer Plural extends string
				? RelationsConfig<
						Options,
						Plural,
						ForeignKeys<Options>
					> extends infer Relations extends Record<string, RelationsRecord>
					? ExtractTablesWithRelationsParts<
							Relations,
							ExtractTablesFromSchema<Tables>
						>
					: never
				: never
		: never;
