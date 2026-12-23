import type { EntroAuthOptions } from "@entro-auth/core";
import type {
	AuthRelations,
	AuthTables,
} from "@entro-auth/drizzle-adapter/build-schema";
import { buildDrizzleSchema } from "@entro-auth/drizzle-adapter/build-schema";
import { generateDrizzleSchema } from "@entro-auth/drizzle-adapter/generate-schema";
import type { Table } from "drizzle-orm";
import { getColumns } from "drizzle-orm";
import { twoFactor } from "entro-auth/plugins";
import { describe, expect, expectTypeOf, it } from "vitest";
import type * as mysqlSchema from "./generated/mysql";
import type * as pgSchema from "./generated/pg";
import type * as pgSerialSchema from "./generated/pg-serial";
import type * as sqliteSerialSchema from "./generated/sqlite-serial";
import { serialOptions, typedOptions } from "./typed-options";

/**
 * The types of `buildDrizzleSchema`'s tables against those of the file the CLI
 * writes for the same options. The comparisons are types only: `tsc` on this
 * workspace checks them (`pnpm typecheck`), Vitest does not.
 */
type Same<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
type Inferred = { $inferSelect: object; $inferInsert: object };

/** `table.column` for each column whose select or insert type differs. */
type Differences<Generated, Built> = {
	[Key in keyof Generated]: Generated[Key] extends Inferred
		? Key extends keyof Built
			? Built[Key] extends Inferred
				? {
						[Mode in keyof Inferred]: {
							[
								Column in keyof Generated[Key][Mode] | keyof Built[Key][Mode]
							]-?: Column extends keyof Generated[Key][Mode]
								? Column extends keyof Built[Key][Mode]
									? Same<
											Pick<Generated[Key][Mode], Column>,
											Pick<Built[Key][Mode], Column>
										> extends true
										? never
										: `${Key & string}.${Column & string} (${Mode})`
									: `${Key & string}.${Column & string} (${Mode}, not built)`
								: `${Key & string}.${Column & string} (${Mode}, not generated)`;
						}[keyof Generated[Key][Mode] | keyof Built[Key][Mode]];
					}[keyof Inferred]
				: `${Key & string} (untyped)`
			: `${Key & string} (missing)`
		: never;
}[keyof Generated];

/** What a relations part says: each relation's kind, target and optionality. */
type Relations<Part> = {
	[Table in keyof Part]: Part[Table] extends { relations: infer Relation }
		? {
				[Key in keyof Relation]: Relation[Key] extends {
					relationType: infer Kind;
					targetTableName: infer Target;
				}
					? Relation[Key] extends { optional: infer Optional }
						? [Kind, Target, Optional]
						: [Kind, Target]
					: never;
			}
		: never;
};

const pg = buildDrizzleSchema(typedOptions, { provider: "pg" });
const mysql = buildDrizzleSchema(typedOptions, { provider: "mysql" });
const pgSerial = buildDrizzleSchema(serialOptions, { provider: "pg" });
const sqliteSerial = buildDrizzleSchema(serialOptions, { provider: "sqlite" });

describe("the types of the built tables", () => {
	// After a change to the generator, run this file with `-u`.
	it.each([
		["pg", "pg", typedOptions],
		["mysql", "mysql", typedOptions],
		["pg-serial", "pg", serialOptions],
		["sqlite-serial", "sqlite", serialOptions],
	] as const)(
		"are compared with an up-to-date generated schema: %s",
		async (name, provider, options) => {
			const { code } = await generateDrizzleSchema({
				options,
				provider,
				adapterConfig: { provider },
			});
			await expect(code).toMatchFileSnapshot(`./generated/${name}.ts`);
		},
	);

	it("are the generated tables' types", () => {
		expectTypeOf<
			Differences<typeof pgSchema, typeof pg.tables>
		>().toEqualTypeOf<never>();
		expectTypeOf<
			Differences<typeof mysqlSchema, typeof mysql.tables>
		>().toEqualTypeOf<never>();
		expectTypeOf<
			Differences<typeof pgSerialSchema, typeof pgSerial.tables>
		>().toEqualTypeOf<never>();
		expectTypeOf<
			Differences<typeof sqliteSerialSchema, typeof sqliteSerial.tables>
		>().toEqualTypeOf<never>();
		// The comparison does find a difference.
		expectTypeOf<
			Differences<
				{ user: Inferred & { $inferSelect: { id: string } } },
				{ user: Inferred & { $inferSelect: { id: number } } }
			>
		>().toEqualTypeOf<"user.id ($inferSelect)">();
	});

	it("relate the tables as the generated relations do", () => {
		expectTypeOf<Relations<typeof pg.relations>>().toEqualTypeOf<
			Relations<typeof pgSchema.authRelations>
		>();
		expectTypeOf<Relations<typeof mysql.relations>>().toEqualTypeOf<
			Relations<typeof mysqlSchema.authRelations>
		>();
		expectTypeOf<Relations<typeof sqliteSerial.relations>>().toEqualTypeOf<
			Relations<typeof sqliteSerialSchema.authRelations>
		>();
		expectTypeOf<Relations<typeof pg.relations>["session"]>().toEqualTypeOf<{
			members: ["one", "members", true];
		}>();
	});

	it("relate a table with several foreign keys to another, or a unique one", () => {
		const reference = {
			type: "string",
			references: { model: "user", field: "id" },
		} as const;
		const { relations } = buildDrizzleSchema(
			{
				plugins: [
					{
						id: "tasks",
						schema: {
							task: { fields: { ownerId: reference, reviewerId: reference } },
							profile: { fields: { userId: { ...reference, unique: true } } },
						},
					},
				],
			},
			{ provider: "pg", usePlural: true },
		);
		expect(Object.keys(relations.users.relations).toSorted()).toEqual([
			"accounts",
			"profiles",
			"sessions",
			"tasksByOwnerId",
			"tasksByReviewerId",
		]);
		expectTypeOf<Relations<typeof relations>["users"]>().toEqualTypeOf<{
			sessions: ["many", "sessions"];
			accounts: ["many", "accounts"];
			tasksByOwnerId: ["many", "tasks"];
			tasksByReviewerId: ["many", "tasks"];
			profiles: ["one", "profiles", true];
		}>();
		// Which of the two is the second is not in the types.
		expect(Object.keys(relations.tasks.relations)).toEqual([
			"user",
			"ReviewerIdUser",
		]);
		expectTypeOf<Relations<typeof relations>["tasks"]>().toEqualTypeOf<{
			user: ["one", "users", true];
		}>();
	});

	it("relate no table by a foreign key whose types leave it open", () => {
		const { relations } = buildDrizzleSchema(
			{
				plugins: [
					{
						id: "notes",
						schema: {
							note: {
								fields: {
									authorId: {
										type: "string",
										references: { model: "user" as string, field: "id" },
									},
								},
							},
						},
					},
				],
			},
			{ provider: "pg" },
		);
		expect(Object.keys(relations.user.relations)).toContain("notes");
		expectTypeOf<keyof typeof relations>().toEqualTypeOf<
			"user" | "session" | "account"
		>();
		expectTypeOf<keyof typeof relations.user.relations>().toEqualTypeOf<
			"sessions" | "accounts"
		>();
	});

	it("name the tables that are built", () => {
		expect(Object.keys(pg.tables).toSorted()).toEqual([
			"account",
			"invitation",
			"jwks",
			"member",
			"members",
			"organization",
			"organizationRole",
			"passkey",
			"rateLimit",
			"session",
			"team",
			"teamMember",
			"twoFactor",
			"verification",
		]);
		expectTypeOf<keyof typeof pg.tables>().toEqualTypeOf<
			| "account"
			| "invitation"
			| "jwks"
			| "member"
			| "members"
			| "organization"
			| "organizationRole"
			| "passkey"
			| "rateLimit"
			| "session"
			| "team"
			| "teamMember"
			| "twoFactor"
			| "verification"
		>();
	});

	it("follow the adapter's settings", () => {
		const { tables } = buildDrizzleSchema(
			{ advanced: { database: { generateId: "uuid" } }, plugins: [] },
			{ provider: "pg", usePlural: true, schemaName: "auth" },
		);
		expect(Object.keys(tables)).toContain("users");
		type Users = typeof tables.users;
		expectTypeOf<Users["_"]["name"]>().toEqualTypeOf<"users">();
		expectTypeOf<Users["_"]["schema"]>().toEqualTypeOf<"auth">();
		// The database makes a UUID id.
		expectTypeOf<Users["$inferInsert"]["id"]>().toEqualTypeOf<
			string | undefined
		>();
		expectTypeOf<
			(typeof pg.tables.twoFactor)["_"]["name"]
		>().toEqualTypeOf<"two_factor">();
	});

	it("say what a JSON column's array holds", () => {
		const { tables } = buildDrizzleSchema(typedOptions, {
			provider: "pg",
			arrays: "json",
		});
		expect(getColumns(tables.members).tags.getSQLType()).toBe("jsonb");
		type Member = (typeof tables.members)["$inferSelect"];
		expectTypeOf<Member["tags"]>().toEqualTypeOf<string[] | null>();
		expectTypeOf<Member["scores"]>().toEqualTypeOf<number[] | null>();
		// Any JSON value: the options do not say more.
		expectTypeOf<Member["settings"]>().toEqualTypeOf<unknown>();
	});

	it("make a table optional that secondary storage may replace", () => {
		const { tables } = buildDrizzleSchema(
			{
				secondaryStorage: {
					get: () => null,
					getAndDelete: () => null,
					increment: () => 1,
					set: () => {},
					delete: () => {},
				},
				verification: { storeInDatabase: true },
			},
			{ provider: "sqlite" },
		);
		expect(tables.session).toBeUndefined();
		expect(getColumns(tables.verification).id.name).toBe("id");
		expectTypeOf<undefined>().toExtend<typeof tables.session>();
	});

	it("leave a table a plugin's own `schema` option renames columns of untyped", () => {
		const { tables } = buildDrizzleSchema(
			{
				plugins: [
					twoFactor({
						schema: {
							user: { fields: { twoFactorEnabled: "secondFactor" } },
							twoFactor: { modelName: "factors" },
						},
					}),
				],
			},
			{ provider: "pg" },
		);
		expect(Object.keys(getColumns(tables.user))).toContain("secondFactor");
		expectTypeOf<typeof tables.user>().toEqualTypeOf<Table>();
		// The plugin's type has the new name as `string`.
		expect(Object.keys(tables)).toContain("factors");
		expectTypeOf<(typeof tables)["factors"]>().toEqualTypeOf<Table>();
	});

	it("say nothing of what the options' types do not", () => {
		// The options' own type is lost.
		expectTypeOf<
			AuthTables<EntroAuthOptions, { provider: "pg" }>
		>().toEqualTypeOf<Record<string, Table>>();
		expectTypeOf<
			keyof AuthRelations<EntroAuthOptions, { provider: "pg" }>
		>().toEqualTypeOf<string>();
		// A name typed `string`: the other tables keep their types.
		const renamed = {
			user: { modelName: "people" as string },
			session: { fields: { token: "secret" } },
		} satisfies EntroAuthOptions;
		const { tables } = buildDrizzleSchema(renamed, { provider: "pg" });
		expect(Object.keys(tables)).toContain("people");
		expectTypeOf<(typeof tables)["people"]>().toEqualTypeOf<Table>();
		expectTypeOf<(typeof tables)["session"]>().toEqualTypeOf<Table>();
		expectTypeOf<
			(typeof tables.account)["$inferSelect"]["scope"]
		>().toEqualTypeOf<string | null>();
	});
});
