import { DatabaseSync } from "node:sqlite";
import type { EntroAuthOptions } from "@entro-auth/core";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import { buildDrizzleSchema } from "@entro-auth/drizzle-adapter/build-schema";
import { defineRelations, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-sqlite";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { entroAuth } from "entro-auth";
import { getMigrations } from "entro-auth/db/migration";
import { expect, expectTypeOf, it } from "vitest";

/**
 * An application's own table beside the built auth tables: a foreign key to
 * `user`, a typed join and a typed relational query, while the adapter's own
 * joins keep working on the same Drizzle database.
 */
const options = {
	secret: "test-secret-that-is-at-least-32-chars-long!!",
	baseURL: "http://localhost:3000",
	emailAndPassword: { enabled: true },
	advanced: { database: { joins: true } },
	user: {
		additionalFields: {
			plan: { type: ["free", "paid"], defaultValue: "free" },
		},
	},
} satisfies EntroAuthOptions;

const config = { provider: "sqlite", camelCase: true } as const;
const { tables, relations: authRelations } = buildDrizzleSchema(
	options,
	config,
);

const post = sqliteTable("post", {
	id: integer().primaryKey(),
	title: text().notNull(),
	authorId: text()
		.notNull()
		.references(() => tables.user.id),
});

// The application's relations hold its own tables only: an entry for `user`
// here would replace the one the adapter joins with.
const relations = {
	...defineRelations({ user: tables.user, post }, (r) => ({
		post: {
			author: r.one.user({
				from: r.post.authorId,
				to: r.user.id,
				optional: false,
			}),
		},
	})),
	...authRelations,
};

it("queries across the application's tables and the auth tables, with their types", async () => {
	const client = new DatabaseSync(":memory:");
	await (await getMigrations({ ...options, database: client })).runMigrations();
	client.exec(
		"create table post (id integer primary key, title text not null, authorId text not null references user(id))",
	);
	const db = drizzle({ client, relations });
	const auth = entroAuth({
		...options,
		database: drizzleAdapter(db, {
			...config,
			schema: { ...tables, relations: authRelations },
		}),
	});
	const { user } = await auth.api.signUpEmail({
		body: { email: "ada@example.com", password: "password1234", name: "Ada" },
	});
	await db.insert(post).values({ title: "Notes", authorId: user.id });

	const joined = await db
		.select()
		.from(post)
		.innerJoin(tables.user, eq(post.authorId, tables.user.id));
	expectTypeOf(joined[0]!.user.plan).toEqualTypeOf<"free" | "paid">();
	expect(joined).toMatchObject([
		{ post: { title: "Notes" }, user: { name: "Ada", plan: "free" } },
	]);

	const posts = await db.query.post.findMany({ with: { author: true } });
	expectTypeOf(posts[0]!.author.email).toEqualTypeOf<string>();
	expect(posts).toMatchObject([
		{ title: "Notes", author: { email: "ada@example.com" } },
	]);

	// From the auth tables' own relations.
	const users = await db.query.user.findMany({
		with: { accounts: { columns: { providerId: true } } },
	});
	expectTypeOf(users[0]!.plan).toEqualTypeOf<"free" | "paid">();
	expectTypeOf(users[0]!.accounts).toEqualTypeOf<{ providerId: string }[]>();
	expect(users).toMatchObject([
		{ name: "Ada", accounts: [{ providerId: "credential" }] },
	]);

	// The adapter's join, from a session to its user.
	const { headers } = await auth.api.signInEmail({
		body: { email: "ada@example.com", password: "password1234" },
		returnHeaders: true,
	});
	const cookie = headers
		.getSetCookie()
		.map((value) => value.split(";")[0])
		.join("; ");
	const session = await auth.api.getSession({
		headers: new Headers({ cookie }),
	});
	expect(session?.user.id).toBe(user.id);
});
