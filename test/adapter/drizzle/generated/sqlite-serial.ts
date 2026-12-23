import { defineRelationsPart, sql } from "drizzle-orm";
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const members = sqliteTable("members", {
					id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
					name: text('name').notNull(),
 emailAddress: text('email_address').notNull().unique(),
 emailVerified: integer('email_verified', { mode: 'boolean' }).default(false).notNull(),
 image: text('image'),
 createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`).notNull(),
 updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`).$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 plan: text('plan', { enum: ['free', 'paid'] }).default("free").notNull(),
 tags: text('tags', { mode: "json" }).$type<string[]>().default(["a"]),
 scores: text('scores', { mode: "json" }).$type<number[]>(),
 settings: text('settings', { mode: "json" }),
 visits: integer('visits'),
 company: text('company').notNull(),
 joinedAt: integer('joined_at', { mode: 'timestamp_ms' }).notNull()
					});

export const session = sqliteTable("session", {
					id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
					expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
 token: text('token').notNull().unique(),
 createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`).notNull(),
 updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 ipAddress: text('ip_address'),
 userAgent: text('user_agent'),
 userId: integer('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 device: text('device')
					}, (table) => [
  index("session_userId_idx").on(table.userId),
]);

export const account = sqliteTable("account", {
					id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
					accountId: text('account_id').notNull(),
 providerId: text('provider_id').notNull(),
 userId: integer('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 accessToken: text('access_token'),
 refreshToken: text('refresh_token'),
 idToken: text('id_token'),
 accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
 refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
 scope: text('scope'),
 password: text('password'),
 createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`).notNull(),
 updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("account_userId_idx").on(table.userId),
]);

export const verification = sqliteTable("verification", {
					id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
					identifier: text('identifier').notNull(),
 value: text('value').notNull(),
 expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
 createdAt: integer('created_at', { mode: 'timestamp_ms' }).default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`).notNull(),
 updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`).$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("verification_identifier_idx").on(table.identifier),
]);

export const rateLimit = sqliteTable("rate_limit", {
					id: integer("id", { mode: "number" }).primaryKey({ autoIncrement: true }),
					key: text('key').notNull().unique(),
 count: integer('count').notNull(),
 lastRequest: integer('last_request').notNull()
					});


export const authRelations = defineRelationsPart({ members, session, account, verification, rateLimit }, (r) => ({
  members: {
    sessions: r.many.session({
      from: r.members.id,
      to: r.session.userId,
    }),
    accounts: r.many.account({
      from: r.members.id,
      to: r.account.userId,
    })
  },
  session: {
    members: r.one.members({
      from: r.session.userId,
      to: r.members.id,
    })
  },
  account: {
    members: r.one.members({
      from: r.account.userId,
      to: r.members.id,
    })
  }
}));
