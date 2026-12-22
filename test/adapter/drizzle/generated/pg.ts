import { defineRelationsPart } from "drizzle-orm";
import { pgTable, text, bigint, timestamp, boolean, integer, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";

export const members = pgTable("members", {
					id: text('id').primaryKey(),
					name: text('name').notNull(),
 emailAddress: text('email_address').notNull().unique(),
 emailVerified: boolean('email_verified').default(false).notNull(),
 image: text('image'),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 twoFactorEnabled: boolean('two_factor_enabled').default(false),
 twoFactorClaim: text('two_factor_claim'),
 username: text('username').unique(),
 displayUsername: text('display_username'),
 role: text('role'),
 banned: boolean('banned').default(false),
 banReason: text('ban_reason'),
 banExpires: timestamp('ban_expires'),
 plan: text('plan', { enum: ['free', 'paid'] }).default("free").notNull(),
 tags: text('tags').array().default(["a"]),
 scores: integer('scores').array(),
 settings: jsonb('settings'),
 visits: bigint('visits', { mode: 'number' }),
 company: text('company').notNull(),
 joinedAt: timestamp('joined_at').notNull()
					});

export const session = pgTable("session", {
					id: text('id').primaryKey(),
					expiresAt: timestamp('expires_at').notNull(),
 token: text('token').notNull().unique(),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').$onUpdate(() => /* @__PURE__ */ new Date()).notNull(),
 ipAddress: text('ip_address'),
 userAgent: text('user_agent'),
 userId: text('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 impersonatedBy: text('impersonated_by'),
 activeOrganizationId: text('active_organization_id'),
 activeTeamId: text('active_team_id'),
 device: text('device')
					}, (table) => [
  index("session_userId_idx").on(table.userId),
]);

export const account = pgTable("account", {
					id: text('id').primaryKey(),
					accountId: text('account_id').notNull(),
 providerId: text('provider_id').notNull(),
 userId: text('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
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
					id: text('id').primaryKey(),
					identifier: text('identifier').notNull(),
 value: text('value').notNull(),
 expiresAt: timestamp('expires_at').notNull(),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => /* @__PURE__ */ new Date()).notNull()
					}, (table) => [
  index("verification_identifier_idx").on(table.identifier),
]);

export const twoFactor = pgTable("two_factor", {
					id: text('id').primaryKey(),
					secret: text('secret').notNull(),
 backupCodes: text('backup_codes').notNull(),
 userId: text('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 verified: boolean('verified').default(true),
 failedVerificationCount: integer('failed_verification_count').default(0),
 lockedUntil: timestamp('locked_until')
					}, (table) => [
  uniqueIndex("twoFactor_userId_unique").on(table.userId),
  index("twoFactor_secret_idx").on(table.secret),
]);

export const jwks = pgTable("jwks", {
					id: text('id').primaryKey(),
					publicKey: text('public_key').notNull(),
 privateKey: text('private_key').notNull(),
 createdAt: timestamp('created_at').notNull(),
 expiresAt: timestamp('expires_at'),
 alg: text('alg'),
 crv: text('crv')
					});

export const organization = pgTable("organization", {
					id: text('id').primaryKey(),
					name: text('name').notNull(),
 slug: text('slug').notNull().unique(),
 logo: text('logo'),
 createdAt: timestamp('created_at').notNull(),
 metadata: text('metadata')
					});

export const organizationRole = pgTable("organization_role", {
					id: text('id').primaryKey(),
					organizationId: text('organization_id').notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 role: text('role').notNull(),
 permission: text('permission').notNull(),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 updatedAt: timestamp('updated_at').$onUpdate(() => /* @__PURE__ */ new Date())
					}, (table) => [
  index("organizationRole_organizationId_idx").on(table.organizationId),
  index("organizationRole_role_idx").on(table.role),
]);

export const team = pgTable("team", {
					id: text('id').primaryKey(),
					name: text('name').notNull(),
 memberCount: integer('member_count').default(0).notNull(),
 organizationId: text('organization_id').notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 createdAt: timestamp('created_at').notNull(),
 updatedAt: timestamp('updated_at').$onUpdate(() => /* @__PURE__ */ new Date())
					}, (table) => [
  index("team_organizationId_idx").on(table.organizationId),
]);

export const teamMember = pgTable("team_member", {
					id: text('id').primaryKey(),
					teamId: text('team_id').notNull().references(()=> team.id, { onDelete: 'cascade' }),
 userId: text('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 membershipKey: text('membership_key').unique(),
 createdAt: timestamp('created_at')
					}, (table) => [
  index("teamMember_teamId_idx").on(table.teamId),
  index("teamMember_userId_idx").on(table.userId),
]);

export const member = pgTable("member", {
					id: text('id').primaryKey(),
					organizationId: text('organization_id').notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 userId: text('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 role: text('role').default("member").notNull(),
 createdAt: timestamp('created_at').notNull()
					}, (table) => [
  index("member_organizationId_idx").on(table.organizationId),
  index("member_userId_idx").on(table.userId),
]);

export const invitation = pgTable("invitation", {
					id: text('id').primaryKey(),
					organizationId: text('organization_id').notNull().references(()=> organization.id, { onDelete: 'cascade' }),
 email: text('email').notNull(),
 role: text('role'),
 teamId: text('team_id'),
 status: text('status').default("pending").notNull(),
 expiresAt: timestamp('expires_at').notNull(),
 createdAt: timestamp('created_at').defaultNow().notNull(),
 inviterId: text('inviter_id').notNull().references(()=> members.id, { onDelete: 'cascade' })
					}, (table) => [
  index("invitation_organizationId_idx").on(table.organizationId),
  index("invitation_email_idx").on(table.email),
]);

export const passkey = pgTable("passkey", {
					id: text('id').primaryKey(),
					name: text('name'),
 publicKey: text('public_key').notNull(),
 userId: text('user_id').notNull().references(()=> members.id, { onDelete: 'cascade' }),
 credentialID: text('credential_id').notNull(),
 counter: integer('counter').notNull(),
 deviceType: text('device_type').notNull(),
 backedUp: boolean('backed_up').notNull(),
 transports: text('transports'),
 createdAt: timestamp('created_at'),
 aaguid: text('aaguid')
					}, (table) => [
  index("passkey_userId_idx").on(table.userId),
  index("passkey_credentialID_idx").on(table.credentialID),
]);

export const rateLimit = pgTable("rate_limit", {
					id: text('id').primaryKey(),
					key: text('key').notNull().unique(),
 count: integer('count').notNull(),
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
