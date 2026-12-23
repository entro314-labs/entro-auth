import { defineRelationsPart } from "drizzle-orm";
import { mysqlTable, varchar, text, bigint, timestamp, boolean, int, mysqlEnum, json, index, uniqueIndex } from "drizzle-orm/mysql-core";

export const members = mysqlTable("members", {
					id: varchar('id', { length: 36 }).primaryKey(),
					name: varchar('name', { length: 255 }).notNull(),
 emailAddress: varchar('email_address', { length: 255 }).notNull().unique(),
 emailVerified: boolean('email_verified').default(false).notNull(),
 image: text('image'),
 createdAt: timestamp('created_at', { fsp: 3 }).defaultNow().notNull(),
 updatedAt: timestamp('updated_at', { fsp: 3 }).defaultNow().$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 twoFactorEnabled: boolean('two_factor_enabled').default(false),
 twoFactorClaim: text('two_factor_claim'),
 username: varchar('username', { length: 255 }).unique(),
 displayUsername: text('display_username'),
 role: text('role'),
 banned: boolean('banned').default(false),
 banReason: text('ban_reason'),
 banExpires: timestamp('ban_expires', { fsp: 3 }),
 plan: mysqlEnum('plan', ['free', 'paid']).default("free").notNull(),
 tags: json('tags').$type<string[]>().default(["a"]),
 scores: json('scores').$type<number[]>(),
 settings: json('settings'),
 visits: bigint('visits', { mode: 'number' }),
 company: text('company').notNull(),
 joinedAt: timestamp('joined_at', { fsp: 3 }).notNull()
					});

export const session = mysqlTable("session", {
					id: varchar('id', { length: 36 }).primaryKey(),
					expiresAt: timestamp('expires_at', { fsp: 3 }).notNull(),
 token: varchar('token', { length: 255 }).notNull().unique(),
 createdAt: timestamp('created_at', { fsp: 3 }).defaultNow().notNull(),
 updatedAt: timestamp('updated_at', { fsp: 3 }).$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 ipAddress: text('ip_address'),
 userAgent: text('user_agent'),
 userId: varchar('user_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' }),
 impersonatedBy: text('impersonated_by'),
 activeOrganizationId: text('active_organization_id'),
 activeTeamId: text('active_team_id'),
 device: text('device')
					}, (table) => [
  index("session_userId_idx").on(table.userId),
]);

export const account = mysqlTable("account", {
					id: varchar('id', { length: 36 }).primaryKey(),
					accountId: text('account_id').notNull(),
 providerId: text('provider_id').notNull(),
 userId: varchar('user_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' }),
 accessToken: text('access_token'),
 refreshToken: text('refresh_token'),
 idToken: text('id_token'),
 accessTokenExpiresAt: timestamp('access_token_expires_at', { fsp: 3 }),
 refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { fsp: 3 }),
 scope: text('scope'),
 password: text('password'),
 createdAt: timestamp('created_at', { fsp: 3 }).defaultNow().notNull(),
 updatedAt: timestamp('updated_at', { fsp: 3 }).$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("account_userId_idx").on(table.userId),
]);

export const verification = mysqlTable("verification", {
					id: varchar('id', { length: 36 }).primaryKey(),
					identifier: varchar('identifier', { length: 255 }).notNull(),
 value: text('value').notNull(),
 expiresAt: timestamp('expires_at', { fsp: 3 }).notNull(),
 createdAt: timestamp('created_at', { fsp: 3 }).defaultNow().notNull(),
 updatedAt: timestamp('updated_at', { fsp: 3 }).defaultNow().$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("verification_identifier_idx").on(table.identifier),
]);

export const twoFactor = mysqlTable("two_factor", {
					id: varchar('id', { length: 36 }).primaryKey(),
					secret: varchar('secret', { length: 255 }).notNull(),
 backupCodes: text('backup_codes').notNull(),
 userId: varchar('user_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' }),
 verified: boolean('verified').default(true),
 failedVerificationCount: int('failed_verification_count').default(0),
 lockedUntil: timestamp('locked_until', { fsp: 3 })
					}, (table) => [
  uniqueIndex("twoFactor_userId_unique").on(table.userId),
  index("twoFactor_secret_idx").on(table.secret),
]);

export const jwks = mysqlTable("jwks", {
					id: varchar('id', { length: 36 }).primaryKey(),
					publicKey: text('public_key').notNull(),
 privateKey: text('private_key').notNull(),
 createdAt: timestamp('created_at', { fsp: 3 }).notNull(),
 expiresAt: timestamp('expires_at', { fsp: 3 }),
 alg: text('alg'),
 crv: text('crv')
					});

export const organization = mysqlTable("organization", {
					id: varchar('id', { length: 36 }).primaryKey(),
					name: varchar('name', { length: 255 }).notNull(),
 slug: varchar('slug', { length: 255 }).notNull().unique(),
 logo: text('logo'),
 createdAt: timestamp('created_at', { fsp: 3 }).notNull(),
 metadata: text('metadata')
					});

export const organizationRole = mysqlTable("organization_role", {
					id: varchar('id', { length: 36 }).primaryKey(),
					organizationId: varchar('organization_id', { length: 36 }).notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 role: varchar('role', { length: 255 }).notNull(),
 permission: text('permission').notNull(),
 createdAt: timestamp('created_at', { fsp: 3 }).defaultNow().notNull(),
 updatedAt: timestamp('updated_at', { fsp: 3 }).$onUpdate(() => /* @__PURE__ */ new Date())
					}, (table) => [
  index("organizationRole_organizationId_idx").on(table.organizationId),
  index("organizationRole_role_idx").on(table.role),
]);

export const team = mysqlTable("team", {
					id: varchar('id', { length: 36 }).primaryKey(),
					name: text('name').notNull(),
 memberCount: int('member_count').default(0).notNull(),
 organizationId: varchar('organization_id', { length: 36 }).notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 createdAt: timestamp('created_at', { fsp: 3 }).notNull(),
 updatedAt: timestamp('updated_at', { fsp: 3 }).$onUpdate(() => /* @__PURE__ */ new Date())
					}, (table) => [
  index("team_organizationId_idx").on(table.organizationId),
]);

export const teamMember = mysqlTable("team_member", {
					id: varchar('id', { length: 36 }).primaryKey(),
					teamId: varchar('team_id', { length: 36 }).notNull().references(()=> team.id, { onDelete: 'cascade' }),
 userId: varchar('user_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' }),
 membershipKey: varchar('membership_key', { length: 255 }).unique(),
 createdAt: timestamp('created_at', { fsp: 3 })
					}, (table) => [
  index("teamMember_teamId_idx").on(table.teamId),
  index("teamMember_userId_idx").on(table.userId),
]);

export const member = mysqlTable("member", {
					id: varchar('id', { length: 36 }).primaryKey(),
					organizationId: varchar('organization_id', { length: 36 }).notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 userId: varchar('user_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' }),
 role: varchar('role', { length: 255 }).default("member").notNull(),
 createdAt: timestamp('created_at', { fsp: 3 }).notNull()
					}, (table) => [
  index("member_organizationId_idx").on(table.organizationId),
  index("member_userId_idx").on(table.userId),
]);

export const invitation = mysqlTable("invitation", {
					id: varchar('id', { length: 36 }).primaryKey(),
					organizationId: varchar('organization_id', { length: 36 }).notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 email: varchar('email', { length: 255 }).notNull(),
 role: varchar('role', { length: 255 }),
 teamId: varchar('team_id', { length: 255 }),
 status: varchar('status', { length: 255 }).default("pending").notNull(),
 expiresAt: timestamp('expires_at', { fsp: 3 }).notNull(),
 createdAt: timestamp('created_at', { fsp: 3 }).defaultNow().notNull(),
 inviterId: varchar('inviter_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' })
					}, (table) => [
  index("invitation_organizationId_idx").on(table.organizationId),
  index("invitation_email_idx").on(table.email),
]);

export const passkey = mysqlTable("passkey", {
					id: varchar('id', { length: 36 }).primaryKey(),
					name: text('name'),
 publicKey: text('public_key').notNull(),
 userId: varchar('user_id', { length: 36 }).notNull().references(()=> members.id, { onDelete: 'cascade' }),
 credentialID: varchar('credential_id', { length: 255 }).notNull(),
 counter: int('counter').notNull(),
 deviceType: text('device_type').notNull(),
 backedUp: boolean('backed_up').notNull(),
 transports: text('transports'),
 createdAt: timestamp('created_at', { fsp: 3 }),
 aaguid: text('aaguid')
					}, (table) => [
  index("passkey_userId_idx").on(table.userId),
  index("passkey_credentialID_idx").on(table.credentialID),
]);

export const rateLimit = mysqlTable("rate_limit", {
					id: varchar('id', { length: 36 }).primaryKey(),
					key: varchar('key', { length: 255 }).notNull().unique(),
 count: int('count').notNull(),
 lastRequest: bigint('last_request', { mode: 'number' }).notNull()
					});


export const authRelations = defineRelationsPart({ members, session, account, verification, twoFactor, jwks, organization, organizationRole, team, teamMember, member, invitation, passkey, rateLimit }, (r) => ({
  members: {
    sessions: r.many.session({
      from: r.members.id,
      to: r.session.userId,
    }),
    accounts: r.many.account({
      from: r.members.id,
      to: r.account.userId,
    }),
    twoFactors: r.many.twoFactor({
      from: r.members.id,
      to: r.twoFactor.userId,
    }),
    teamMembers: r.many.teamMember({
      from: r.members.id,
      to: r.teamMember.userId,
    }),
    members: r.many.member({
      from: r.members.id,
      to: r.member.userId,
    }),
    invitations: r.many.invitation({
      from: r.members.id,
      to: r.invitation.inviterId,
    }),
    passkeys: r.many.passkey({
      from: r.members.id,
      to: r.passkey.userId,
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
  },
  twoFactor: {
    members: r.one.members({
      from: r.twoFactor.userId,
      to: r.members.id,
    })
  },
  organization: {
    organizationRoles: r.many.organizationRole({
      from: r.organization.id,
      to: r.organizationRole.organizationId,
    }),
    teams: r.many.team({
      from: r.organization.id,
      to: r.team.organizationId,
    }),
    members: r.many.member({
      from: r.organization.id,
      to: r.member.organizationId,
    }),
    invitations: r.many.invitation({
      from: r.organization.id,
      to: r.invitation.organizationId,
    })
  },
  organizationRole: {
    organization: r.one.organization({
      from: r.organizationRole.organizationId,
      to: r.organization.id,
    })
  },
  team: {
    organization: r.one.organization({
      from: r.team.organizationId,
      to: r.organization.id,
    }),
    teamMembers: r.many.teamMember({
      from: r.team.id,
      to: r.teamMember.teamId,
    })
  },
  teamMember: {
    team: r.one.team({
      from: r.teamMember.teamId,
      to: r.team.id,
    }),
    members: r.one.members({
      from: r.teamMember.userId,
      to: r.members.id,
    })
  },
  member: {
    organization: r.one.organization({
      from: r.member.organizationId,
      to: r.organization.id,
    }),
    members: r.one.members({
      from: r.member.userId,
      to: r.members.id,
    })
  },
  invitation: {
    organization: r.one.organization({
      from: r.invitation.organizationId,
      to: r.organization.id,
    }),
    members: r.one.members({
      from: r.invitation.inviterId,
      to: r.members.id,
    })
  },
  passkey: {
    members: r.one.members({
      from: r.passkey.userId,
      to: r.members.id,
    })
  }
}));
