import { defineRelationsPart } from "drizzle-orm";
import { pgTable, text, bigint, timestamp, boolean, integer, jsonb, index } from "drizzle-orm/pg-core";

export const members = pgTable("members", {
					id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
					name: text('name').notNull(),
 emailAddress: text('email_address').notNull().unique(),
 emailVerified: boolean('email_verified').default(false).notNull(),
 image: text('image'),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 plan: text('plan', { enum: ['free', 'paid'] }).default("free").notNull(),
 tags: text('tags').array().default(["a"]),
 scores: integer('scores').array(),
 settings: jsonb('settings'),
 visits: bigint('visits', { mode: 'number' }),
 company: text('company').notNull(),
 joinedAt: timestamp('joined_at').notNull()
					});

export const session = pgTable("session", {
					id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
					expiresAt: timestamp('expires_at').notNull(),
 token: text('token').notNull().unique(),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 ipAddress: text('ip_address'),
 userAgent: text('user_agent'),
 userId: integer('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 device: text('device')
					}, (table) => [
  index("session_userId_idx").on(table.userId),
]);

export const account = pgTable("account", {
					id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
					accountId: text('account_id').notNull(),
 providerId: text('provider_id').notNull(),
 userId: integer('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 accessToken: text('access_token'),
 refreshToken: text('refresh_token'),
 idToken: text('id_token'),
 accessTokenExpiresAt: timestamp('access_token_expires_at'),
 refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
 scope: text('scope'),
 password: text('password'),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("account_userId_idx").on(table.userId),
]);

export const verification = pgTable("verification", {
					id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
					identifier: text('identifier').notNull(),
 value: text('value').notNull(),
 expiresAt: timestamp('expires_at').notNull(),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("verification_identifier_idx").on(table.identifier),
]);

export const rateLimit = pgTable("rate_limit", {
					id: integer("id").generatedByDefaultAsIdentity().primaryKey(),
					key: text('key').notNull().unique(),
 count: integer('count').notNull(),
 lastRequest: bigint('last_request', { mode: 'number' }).notNull()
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
