/**
 * What happens to accounts, and where the library sees it happen. The
 * `accountEvents` plugin posts these events to another service and the
 * `auditLog` plugin writes them to a table; both observe through this one
 * definition, each with its own instance (and its own request state), so two
 * of them in one app do not move each other's bookkeeping.
 *
 * The names follow the events `@entro-auth/infra`'s `dash()` reports where it
 * has the same event, with its field names (`user`, `sessionId`,
 * `organizationId`, `metadata.fields`, `metadata.method`, `metadata.role`,
 * `metadata.actorId`). `session.ended` and `user.deleted` keep the shape
 * `accountEvents` first released them with.
 *
 * Nothing secret is ever part of an event: no password or its hash, no token,
 * no two-factor secret or backup code. `user` carries the account's current id,
 * email and name; `user.updated` names the other fields a write changed without
 * their values.
 */
import type {
	AuthContext,
	EntroAuthOptions,
	GenericEndpointContext,
	HookEndpointContext,
} from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { defineRequestState, hasRequestState } from "@entro-auth/core/context";
import { getIP } from "@entro-auth/core/utils/ip";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { isRecord } from "@entro-auth/core/utils/is-record";
import * as z from "zod";

/** Every event there is, in the order the docs list them. */
export const ACCOUNT_EVENT_TYPES = [
	"user.signed_up",
	"user.updated",
	"user.email_verified",
	"user.password_changed",
	"user.banned",
	"user.unbanned",
	"user.deleted",
	"two_factor.enabled",
	"two_factor.disabled",
	"session.created",
	"session.ended",
	"organization.member_added",
	"organization.member_removed",
	"organization.member_role_changed",
] as const;

export type AccountEventType = (typeof ACCOUNT_EVENT_TYPES)[number];

/** The user an event is about. `email` and `name` when the hook had the row. */
export interface AccountEventUser {
	id: string;
	email?: string | undefined;
	name?: string | undefined;
}

/**
 * Set when someone else did it: the signed-in user of the request, where it
 * is not the user the event is about (an administrator, an organization
 * owner).
 */
interface Acted {
	actorId?: string | undefined;
}

/** How a password came to change. */
export type PasswordChangeMethod =
	| "change"
	| "set"
	| "reset"
	| "email-code"
	| "sms-code"
	| "admin";

/** What each event carries, by its type. */
export interface AccountEventData {
	"user.signed_up": { user: AccountEventUser; metadata: Acted };
	"user.updated": {
		user: AccountEventUser;
		metadata: Acted & {
			/**
			 * The fields the write set, comma separated and sorted, without
			 * `updatedAt`, `emailVerified` and `lastLoginMethod`. Absent where the
			 * change could not be read (a write made outside any request through
			 * a path that also changed the row in between).
			 */
			fields?: string | undefined;
		};
	};
	"user.email_verified": { user: AccountEventUser; metadata: Acted };
	"user.password_changed": {
		user: AccountEventUser;
		metadata: Acted & { method?: PasswordChangeMethod | undefined };
	};
	"user.banned": {
		user: AccountEventUser;
		metadata: Acted & {
			reason?: string | undefined;
			/** ISO 8601; absent for a ban without an end. */
			expiresAt?: string | undefined;
		};
	};
	"user.unbanned": { user: AccountEventUser; metadata: Acted };
	"user.deleted": { id: string };
	"two_factor.enabled": { user: AccountEventUser; metadata: Acted };
	"two_factor.disabled": { user: AccountEventUser; metadata: Acted };
	"session.created": {
		user: AccountEventUser;
		sessionId: string;
		metadata: { impersonatedBy?: string | undefined };
	};
	"session.ended": { id: string; user_id: string };
	"organization.member_added": {
		user: AccountEventUser;
		organizationId: string;
		metadata: Acted & {
			role: string;
			/** Made the organization, accepted an invitation, or was added by server code. */
			via: "create" | "invitation" | "add";
		};
	};
	"organization.member_removed": {
		user: AccountEventUser;
		organizationId: string;
		metadata: Acted & { role: string };
	};
	"organization.member_role_changed": {
		user: AccountEventUser;
		organizationId: string;
		metadata: Acted & { role: string };
	};
}

/**
 * One event as a receiver gets it: `{ type, data }`. Without an argument it is
 * the two events sent by default, as it was before there were more; name the
 * events a receiver subscribes to, or `AccountEventType` for all of them.
 *
 * @example
 * ```ts
 * type Received = AccountEvent<"session.ended" | "user.password_changed">;
 * ```
 */
export type AccountEvent<
	Types extends AccountEventType = "session.ended" | "user.deleted",
> = {
	[Type in Types]: { type: Type; data: AccountEventData[Type] };
}[Types];

/** Any event of the catalogue. */
type AnyEvent = AccountEvent<AccountEventType>;

/** What the request that caused an event says about who caused it. */
export interface EventCircumstances {
	occurredAt: Date;
	/** The signed-in user of the request. */
	actorId?: string | undefined;
	/** The administrator impersonating `actorId` (admin plugin). */
	impersonatorId?: string | undefined;
	/** The agent the request was authenticated as (agent-auth plugin). */
	agentId?: string | undefined;
	/** As `advanced.ipAddress` resolves it; absent with `disableIpTracking`. */
	ipAddress?: string | undefined;
	userAgent?: string | undefined;
}

export interface ObservedEvent {
	event: AnyEvent;
	circumstances: EventCircumstances;
}

/** The ids an event is about, whichever shape it has. */
export function subjectOf(event: AnyEvent): {
	userId: string;
	sessionId?: string | undefined;
	organizationId?: string | undefined;
} {
	switch (event.type) {
		case "session.ended":
			return { userId: event.data.user_id, sessionId: event.data.id };
		case "user.deleted":
			return { userId: event.data.id };
		case "session.created":
			return { userId: event.data.user.id, sessionId: event.data.sessionId };
		case "organization.member_added":
		case "organization.member_removed":
		case "organization.member_role_changed":
			return {
				userId: event.data.user.id,
				organizationId: event.data.organizationId,
			};
		default:
			return { userId: event.data.user.id };
	}
}

/** Written by the instance itself, not a change the user or an admin made. */
const BOOKKEEPING_FIELDS = new Set([
	"updatedAt",
	"emailVerified",
	"lastLoginMethod",
]);

/** A user agent is kept to this many characters. */
const USER_AGENT_MAX = 512;

/** Writes held outside a request, waiting for their after hook. */
const OUTSIDE_MAX = 50;

/**
 * The fields of one write, read by the before hook. The after hook is handed
 * the written row and not the change, so the two are paired: by the request,
 * and within it by the values the change set.
 */
type Change = Record<string, unknown>;

type HookContext = GenericEndpointContext | null | undefined;

function stringOf(source: unknown, key: string): string | undefined {
	if (!isRecord(source)) return undefined;
	const value = source[key];
	return typeof value === "string" ? value : undefined;
}

function userOf(row: Record<string, unknown> & { id: string }) {
	const user: AccountEventUser = { id: row.id };
	const email = stringOf(row, "email");
	const name = stringOf(row, "name");
	if (email) user.email = email.toLowerCase();
	if (name) user.name = name;
	return user;
}

function operationOf(ctx: unknown) {
	return stringOf(ctx, "operationId");
}

type SessionLike = { session: object; user: { id: string } } | null;

/** Who did it, from where, as the request says. */
export function circumstancesOf(
	context: HookContext | HookEndpointContext,
	auth: AuthContext,
	session: SessionLike = context?.context.session ?? null,
): EventCircumstances {
	const headers = context?.request?.headers ?? context?.headers;
	const options: EntroAuthOptions = (context?.context ?? auth).options;
	const agent: unknown = context
		? Reflect.get(context.context, "agentSession")
		: null;
	const userAgent = headers?.get("user-agent");
	return {
		occurredAt: new Date(),
		actorId: session?.user.id,
		impersonatorId: stringOf(session?.session, "impersonatedBy"),
		agentId: stringOf(agent, "agentId"),
		ipAddress: (headers && getIP(headers, options)) || undefined,
		userAgent: userAgent ? userAgent.slice(0, USER_AGENT_MAX) : undefined,
	};
}

/** `actorId` when the request's user is someone other than the subject. */
function actedBy(circumstances: EventCircumstances, subject: string): Acted {
	return circumstances.actorId && circumstances.actorId !== subject
		? { actorId: circumstances.actorId }
		: {};
}

/** Every value the change set is in the row: it is the row this change wrote. */
function wrote(change: Change, row: Record<string, unknown>) {
	for (const [key, value] of Object.entries(change)) {
		if (value === undefined) continue;
		if (
			value === null ||
			typeof value === "string" ||
			typeof value === "number" ||
			typeof value === "boolean"
		) {
			if ((row[key] ?? null) !== value) return false;
		}
	}
	return true;
}

function take(changes: Change[], row: Record<string, unknown>) {
	const index = changes.findIndex((change) => wrote(change, row));
	return index === -1 ? undefined : changes.splice(index, 1)[0];
}

function passwordMethodOf(
	context: HookContext | HookEndpointContext,
): PasswordChangeMethod | undefined {
	switch (context?.path) {
		case "/change-password":
			return "change";
		case "/set-password":
			return "set";
		case "/reset-password":
			return "reset";
		case "/email-otp/reset-password":
			return "email-code";
		case "/phone-number/reset-password":
			return "sms-code";
		case "/admin/set-user-password":
			return "admin";
		default:
			return operationOf(context) === "setPassword" ? "set" : undefined;
	}
}

const memberSchema = z.object({
	userId: z.string(),
	organizationId: z.string(),
	role: z.string(),
});
const withMemberSchema = z.object({ member: memberSchema });
const createdOrganizationSchema = z.object({
	members: z.array(memberSchema).min(1),
});

/** Where an organization's membership changes, and how to read the member. */
function membershipChange(ctx: HookEndpointContext) {
	const returned = ctx.context.returned;
	if (operationOf(ctx) === "addOrganizationMember") {
		const member = memberSchema.safeParse(returned).data;
		return (
			member && {
				type: "organization.member_added" as const,
				member,
				via: "add" as const,
			}
		);
	}
	switch (ctx.path) {
		case "/organization/create": {
			const member =
				createdOrganizationSchema.safeParse(returned).data?.members[0];
			return (
				member && {
					type: "organization.member_added" as const,
					member,
					via: "create" as const,
				}
			);
		}
		case "/organization/accept-invitation": {
			const member = withMemberSchema.safeParse(returned).data?.member;
			return (
				member && {
					type: "organization.member_added" as const,
					member,
					via: "invitation" as const,
				}
			);
		}
		case "/organization/remove-member": {
			const member = withMemberSchema.safeParse(returned).data?.member;
			return member && { type: "organization.member_removed" as const, member };
		}
		case "/organization/leave": {
			const member = memberSchema.safeParse(returned).data;
			return member && { type: "organization.member_removed" as const, member };
		}
		case "/organization/update-member-role": {
			const member = memberSchema.safeParse(returned).data;
			return (
				member && { type: "organization.member_role_changed" as const, member }
			);
		}
		default:
			return undefined;
	}
}

/**
 * The session of the request an after hook runs for. The endpoint's own
 * session middleware does not hand its session to the hooks, so it is read
 * again: the one `auth.api.$asUser` stands in, or the one the session cookie
 * names. Read only, so the answer's cookies are left as they are.
 */
async function requestSession(ctx: HookEndpointContext): Promise<SessionLike> {
	if (ctx.context.session) return ctx.context.session;
	if (!ctx.getSignedCookie) return null;
	try {
		const token = await ctx.getSignedCookie(
			ctx.context.authCookies.sessionToken.name,
			ctx.context.secret,
		);
		return token ? await ctx.context.internalAdapter.findSession(token) : null;
	} catch {
		// Without a readable session the event names no actor; it still happens.
		return null;
	}
}

/**
 * Watches the library for the events of the catalogue and hands each to
 * `emit`, which must not throw: a failure there is logged and never fails the
 * request that caused the event, which has already happened.
 *
 * Observed at:
 * - user rows (`databaseHooks.user`): `user.signed_up`, `user.updated`,
 *   `user.email_verified`, `user.banned`, `user.unbanned`,
 *   `two_factor.enabled`, `two_factor.disabled`, `user.deleted`;
 * - session rows (`databaseHooks.session`): `session.created`,
 *   `session.ended`;
 * - credential accounts (`databaseHooks.account`), the plugin
 *   `onPasswordReset` hook and the after hook of
 *   `/admin/set-user-password`: `user.password_changed`;
 * - after hooks of the organization plugin's member endpoints:
 *   `organization.member_*`. Member rows are not written through database
 *   hooks.
 */
export function observeAccountEvents(
	emit: (auth: AuthContext, observed: ObservedEvent) => Promise<void>,
) {
	const userChanges = defineRequestState<Change[]>(() => []);
	const passwordWrites = defineRequestState<Change[]>(() => []);
	const signedUp = defineRequestState<Set<string>>(() => new Set());
	const passwordChanged = defineRequestState<Set<string>>(() => new Set());
	// Outside a request a write still runs its before hook, then its after
	// hook; a write a later hook refused leaves its change here, so it is kept
	// short.
	const outside = { user: [] as Change[], account: [] as Change[] };

	async function pending(kind: "user" | "account") {
		if (await hasRequestState()) {
			return (kind === "user" ? userChanges : passwordWrites).get();
		}
		return outside[kind];
	}

	async function remember(kind: "user" | "account", change: Change) {
		const list = await pending(kind);
		list.push({ ...change });
		if (!(await hasRequestState()) && list.length > OUTSIDE_MAX) list.shift();
	}

	async function send(
		auth: AuthContext,
		context: HookContext | HookEndpointContext,
		events: (circumstances: EventCircumstances) => AnyEvent[],
		session?: SessionLike,
	) {
		try {
			const circumstances = circumstancesOf(context, auth, session);
			for (const event of events(circumstances)) {
				await emit(auth, { event, circumstances });
			}
		} catch (error) {
			auth.logger.error("account events: an event was not observed", error);
		}
	}

	async function passwordChange(
		auth: AuthContext,
		context: HookContext | HookEndpointContext,
		user: AccountEventUser,
		session?: SessionLike,
	) {
		if (await hasRequestState()) {
			const seen = await passwordChanged.get();
			if (seen.has(user.id)) return;
			seen.add(user.id);
		}
		const method = passwordMethodOf(context);
		await send(auth, context, (circumstances) => [
			{
				type: "user.password_changed",
				data: {
					user,
					metadata: {
						...actedBy(circumstances, user.id),
						...(method ? { method } : {}),
					},
				},
			},
		]);
	}

	function databaseHooks(auth: AuthContext) {
		return {
			user: {
				create: {
					after: async (
						row: Record<string, unknown> & { id: string },
						context: HookContext,
					) => {
						if (await hasRequestState()) (await signedUp.get()).add(row.id);
						const user = userOf(row);
						await send(auth, context, (circumstances) => [
							{
								type: "user.signed_up",
								data: { user, metadata: actedBy(circumstances, user.id) },
							},
						]);
					},
				},
				update: {
					before: async (data: Change) => {
						await remember("user", data);
					},
					after: async (
						row: Record<string, unknown> & { id: string },
						context: HookContext,
					) => {
						const change = take(await pending("user"), row);
						const user = userOf(row);
						await send(auth, context, (circumstances) => {
							const metadata = actedBy(circumstances, user.id);
							const events: AnyEvent[] = [];
							if (
								change?.emailVerified === true &&
								row.emailVerified === true
							) {
								events.push({
									type: "user.email_verified",
									data: { user, metadata },
								});
							}
							if (change?.twoFactorEnabled === true) {
								events.push({
									type: "two_factor.enabled",
									data: { user, metadata },
								});
							} else if (change?.twoFactorEnabled === false) {
								events.push({
									type: "two_factor.disabled",
									data: { user, metadata },
								});
							}
							if (change?.banned === true) {
								const reason = stringOf(row, "banReason");
								const expires = row.banExpires;
								events.push({
									type: "user.banned",
									data: {
										user,
										metadata: {
											...metadata,
											...(reason ? { reason } : {}),
											...(expires instanceof Date || typeof expires === "string"
												? { expiresAt: new Date(expires).toISOString() }
												: {}),
										},
									},
								});
							} else if (change?.banned === false) {
								events.push({
									type: "user.unbanned",
									data: { user, metadata },
								});
							}
							const fields = change
								? Object.keys(change)
										.filter(
											(field) =>
												change[field] !== undefined &&
												!BOOKKEEPING_FIELDS.has(field),
										)
										.sort()
								: undefined;
							if (!fields || fields.length) {
								events.push({
									type: "user.updated",
									data: {
										user,
										metadata: {
											...metadata,
											...(fields ? { fields: fields.join(",") } : {}),
										},
									},
								});
							}
							return events;
						});
					},
				},
				delete: {
					after: async (row: { id: string }, context: HookContext) => {
						await send(auth, context, () => [
							{ type: "user.deleted", data: { id: row.id } },
						]);
					},
				},
			},
			session: {
				create: {
					after: async (
						row: Record<string, unknown> & { id: string; userId: string },
						context: HookContext,
					) => {
						const impersonatedBy = stringOf(row, "impersonatedBy");
						await send(auth, context, () => [
							{
								type: "session.created",
								data: {
									user: { id: row.userId },
									sessionId: row.id,
									metadata: impersonatedBy ? { impersonatedBy } : {},
								},
							},
						]);
					},
				},
				delete: {
					after: async (
						row: { id: string; userId: string },
						context: HookContext,
					) => {
						await send(auth, context, () => [
							{
								type: "session.ended",
								data: { id: row.id, user_id: row.userId },
							},
						]);
					},
				},
			},
			account: {
				create: {
					/**
					 * A credential account made with a password, for a user that
					 * existed before this request: a first password (set-password,
					 * a reset or an administrator's for an account that had none).
					 * The one a sign-up makes is part of the sign-up.
					 */
					after: async (
						row: Record<string, unknown> & { userId: string },
						context: HookContext,
					) => {
						if (
							row.providerId !== "credential" ||
							typeof row.password !== "string" ||
							!(await hasRequestState()) ||
							(await signedUp.get()).has(row.userId)
						) {
							return;
						}
						await passwordChange(auth, context, { id: row.userId });
					},
				},
				update: {
					before: async (data: Change) => {
						if (typeof data.password === "string") {
							await remember("account", { password: data.password });
						}
					},
					/**
					 * `updateAccount` hands the row. `updatePassword` writes every
					 * credential row of the user at once and hands a count, which
					 * names nobody: the reset hook and the admin endpoint's after
					 * hook name the user for those.
					 */
					after: async (row: unknown, context: HookContext) => {
						if (!isRecord(row) || typeof row.userId !== "string") {
							// A count: drop the oldest password waiting, so no hash
							// is held longer than its write.
							(await pending("account")).shift();
							return;
						}
						if (!take(await pending("account"), row)) return;
						await passwordChange(auth, context, { id: row.userId });
					},
				},
			},
		};
	}

	const afterHooks = [
		{
			matcher: (ctx: HookEndpointContext) =>
				ctx.path === "/admin/set-user-password" ||
				!!ctx.path?.startsWith("/organization/") ||
				operationOf(ctx) === "addOrganizationMember",
			handler: createAuthMiddleware(async (ctx) => {
				if (isAPIError(ctx.context.returned)) return;
				const change =
					ctx.path === "/admin/set-user-password"
						? null
						: membershipChange(ctx);
				if (change === undefined) return;
				const session = await requestSession(ctx);
				if (!change) {
					const userId = stringOf(ctx.body, "userId");
					if (userId) {
						await passwordChange(ctx.context, ctx, { id: userId }, session);
					}
					return;
				}
				const { member } = change;
				const user = { id: member.userId };
				await send(
					ctx.context,
					ctx,
					(circumstances) => {
						const acted = actedBy(circumstances, member.userId);
						if (change.type === "organization.member_added") {
							return [
								{
									type: change.type,
									data: {
										user,
										organizationId: member.organizationId,
										metadata: { ...acted, role: member.role, via: change.via },
									},
								},
							];
						}
						return [
							{
								type: change.type,
								data: {
									user,
									organizationId: member.organizationId,
									metadata: { ...acted, role: member.role },
								},
							},
						];
					},
					session,
				);
			}),
		},
	];

	return {
		databaseHooks,
		afterHooks,
		/** Every reset endpoint ends here, whichever plugin serves it. */
		onPasswordReset: async (
			data: { userId: string },
			ctx: GenericEndpointContext,
		) => {
			await passwordChange(ctx.context, ctx, { id: data.userId });
		},
	};
}
