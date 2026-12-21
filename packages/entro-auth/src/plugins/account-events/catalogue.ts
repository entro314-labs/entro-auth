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
import {
	defineRequestState,
	hasRequestState,
	queueAfterTransactionHook,
} from "@entro-auth/core/context";
import { createHash } from "@entro-auth/core/utils/hash";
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
	/**
	 * Nobody was signed in and the request came to a route a person uses for
	 * themselves (signing up or in, an email link, a reset by code or link):
	 * the request was the subject's own. A request to any other route with no
	 * session (provisioning, server code) may have been someone else's.
	 */
	selfService: boolean;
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

/** The most characters a free-text value keeps, by what it is. */
const TEXT_LIMITS = {
	userAgent: 512,
	name: 256,
	email: 320,
	reason: 512,
	role: 128,
} as const;

/**
 * Control characters (C0, DEL, C1), the line and paragraph separators and the
 * bidirectional controls: ALM, LRM, RLM, the embeddings and overrides and the
 * isolates. Text that names a person or comes from a request is kept without
 * them, so a log or a terminal that shows it cannot be steered by it.
 */
const UNSAFE_TEXT =
	// oxlint-disable-next-line no-control-regex -- matching control characters is the point
	/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;

/**
 * Free text as it may be stored or sent: without the characters above, and
 * cut to `max` characters (code points, so none is split in two).
 */
function cleanText(text: string, max: number): string {
	let out = "";
	let count = 0;
	for (const character of text.replace(UNSAFE_TEXT, "")) {
		if (count++ >= max) break;
		out += character;
	}
	return out;
}

/**
 * A write to a user or a credential account, read by the before hook. The
 * after hook is handed the written row but not the change: see `claimsOf`
 * for how the two are paired.
 */
type Change = Record<string, unknown>;

/**
 * Hands a write's change from its before hook to its after hook.
 *
 * The before hook queues the change with `queueAfterTransactionHook`. That
 * runs it right away outside a transaction, before the write and its after
 * hooks; inside one it runs at commit, in queue order, and the write's after
 * hooks were queued after it, so each write's change is handed over just
 * before that write's after hooks. A transaction the adapter runs again
 * discards what its first attempt queued.
 *
 * So an after hook takes its change when exactly one is waiting. A write
 * refused by another plugin's before hook, or that matched no row, hands
 * its change over and never runs an after hook; then two are waiting at the
 * next after hook, and from then on, for the rest of the request, no change
 * is paired (the write is reported without it), since writes running at the
 * same moment would look the same. Outside a request nothing is paired.
 */
function claimsOf<T>() {
	const state = defineRequestState<{ waiting: T[]; uncertain: boolean }>(
		() => ({ waiting: [], uncertain: false }),
	);
	return {
		async offer(change: T) {
			if (!(await hasRequestState())) return;
			await queueAfterTransactionHook(
				async () => {
					(await state.get()).waiting.push(change);
				},
				// Queued as handled, so another plugin's failing hook ahead
				// of it neither skips it nor is blamed on it.
				{ onError: () => {} },
			);
		},
		async claim(): Promise<T | undefined> {
			if (!(await hasRequestState())) return undefined;
			const claims = await state.get();
			const waiting = claims.waiting.splice(0);
			if (waiting.length > 1) claims.uncertain = true;
			return claims.uncertain || waiting.length !== 1 ? undefined : waiting[0];
		},
	};
}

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
	if (email) user.email = cleanText(email.toLowerCase(), TEXT_LIMITS.email);
	if (name) user.name = cleanText(name, TEXT_LIMITS.name);
	return user;
}

function operationOf(ctx: unknown) {
	return stringOf(ctx, "operationId");
}

type SessionLike = { session: object; user: { id: string } } | null;

/** Routes a person calls for themselves, as hooks see their paths. */
const SELF_SERVICE_PATHS = new Set([
	"/sign-up/email",
	"/callback/:id",
	"/callback/:id/oauth-proxy",
	"/one-tap/callback",
	"/siwe/verify",
	"/magic-link/verify",
	"/verify-email",
	"/email-otp/verify-email",
	"/phone-number/verify",
	"/passkey/verify-authentication",
	"/reset-password",
	"/email-otp/reset-password",
	"/phone-number/reset-password",
	"/sso/callback",
	"/sso/callback/:providerId",
	"/sso/saml2/sp/acs/:providerId",
]);

function isSelfService(path: string | undefined) {
	if (!path) return false;
	return (
		SELF_SERVICE_PATHS.has(path) ||
		path.startsWith("/sign-in/") ||
		path.startsWith("/oauth2/callback/") ||
		path.startsWith("/two-factor/verify")
	);
}

/** Who did it, from where, as the request says. */
function circumstancesOf(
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
	const cleanAgent = userAgent
		? cleanText(userAgent, TEXT_LIMITS.userAgent)
		: "";
	return {
		occurredAt: new Date(),
		actorId: session?.user.id,
		impersonatorId: stringOf(session?.session, "impersonatedBy"),
		agentId: stringOf(agent, "agentId"),
		ipAddress: (headers && getIP(headers, options)) || undefined,
		userAgent: cleanAgent || undefined,
		selfService: !session && isSelfService(context?.path),
	};
}

/** `actorId` when the request's user is someone other than the subject. */
function actedBy(circumstances: EventCircumstances, subject: string): Acted {
	return circumstances.actorId && circumstances.actorId !== subject
		? { actorId: circumstances.actorId }
		: {};
}

/** Every value the change set is in the row. */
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

/** Only a digest of a password hash is held while its write is under way. */
function digestOf(passwordHash: string) {
	return createHash("SHA-256", "hex").digest(passwordHash);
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
 * names while it is still stored (a revoked one is not, and the endpoints
 * observed here read their session first, which deletes an expired one).
 * Read only, so the answer's cookies are left as they are.
 */
async function requestSession(
	ctx: GenericEndpointContext | HookEndpointContext,
): Promise<SessionLike> {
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

const USER_UPDATE_EVENTS: readonly AccountEventType[] = [
	"user.updated",
	"user.email_verified",
	"user.banned",
	"user.unbanned",
	"two_factor.enabled",
	"two_factor.disabled",
];
const MEMBERSHIP_EVENTS: readonly AccountEventType[] = [
	"organization.member_added",
	"organization.member_removed",
	"organization.member_role_changed",
];

/**
 * Watches the library for the events of the catalogue that `wants` asks for,
 * and hands each to `emit`. Nothing it does can fail the request that caused
 * the event, which has already happened: every step is caught and logged.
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
 *
 * A database after hook of a plugin listed earlier that throws stops the
 * framework from running the hooks after it, these among them.
 *
 * State: only per request (`defineRequestState`). Nothing is kept between
 * requests, so nothing one request leaves behind reaches another, in one
 * process or in one Workers isolate.
 */
export function observeAccountEvents(
	emit: (auth: AuthContext, observed: ObservedEvent) => Promise<void>,
	wants: (type: AccountEventType) => boolean,
) {
	const userChanges = claimsOf<Change>();
	/** Digests of password hashes, never the hashes. */
	const passwordWrites = claimsOf<string>();
	const signedUp = defineRequestState<Set<string>>(() => new Set());
	const passwordChanged = defineRequestState<Set<string>>(() => new Set());

	async function guarded(
		auth: AuthContext,
		what: string,
		work: () => Promise<void>,
	) {
		try {
			await work();
		} catch (error) {
			try {
				auth.logger.error(`account events: ${what}`, error);
			} catch {
				// A failing logger must not fail the request either.
			}
		}
	}

	/** This write's change, when it is certain and the row holds its values. */
	async function pairedChange(row: Record<string, unknown>) {
		const change = await userChanges.claim();
		// Another plugin's before hook may have rewritten what was asked.
		return change && wrote(change, row) ? change : undefined;
	}

	async function send(
		auth: AuthContext,
		context: HookContext | HookEndpointContext,
		events: (circumstances: EventCircumstances) => AnyEvent[],
		session?: SessionLike,
	) {
		await guarded(auth, "an event was not observed", async () => {
			// A self-service route such as `/sign-up/email` loads no session,
			// but the request may still carry one: server code passing on a
			// signed-in administrator's request. That person acted, not the
			// account the event is about.
			const acting =
				session ??
				context?.context.session ??
				(context && isSelfService(context.path)
					? await requestSession(context)
					: null);
			const circumstances = circumstancesOf(context, auth, acting);
			for (const event of events(circumstances)) {
				if (!wants(event.type)) continue;
				await emit(auth, { event, circumstances });
			}
		});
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
		await send(
			auth,
			context,
			(circumstances) => [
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
			],
			session,
		);
	}

	function userUpdateEvents(
		row: Record<string, unknown> & { id: string },
		change: Change | undefined,
		circumstances: EventCircumstances,
	): AnyEvent[] {
		const user = userOf(row);
		const metadata = actedBy(circumstances, user.id);
		const events: AnyEvent[] = [];
		if (change?.emailVerified === true && row.emailVerified === true) {
			events.push({ type: "user.email_verified", data: { user, metadata } });
		}
		if (change?.twoFactorEnabled === true) {
			events.push({ type: "two_factor.enabled", data: { user, metadata } });
		} else if (change?.twoFactorEnabled === false) {
			events.push({ type: "two_factor.disabled", data: { user, metadata } });
		}
		if (change?.banned === true) {
			const reason = stringOf(row, "banReason");
			const cleanReason = reason ? cleanText(reason, TEXT_LIMITS.reason) : "";
			const expires = row.banExpires;
			events.push({
				type: "user.banned",
				data: {
					user,
					metadata: {
						...metadata,
						...(cleanReason ? { reason: cleanReason } : {}),
						...(expires instanceof Date || typeof expires === "string"
							? { expiresAt: new Date(expires).toISOString() }
							: {}),
					},
				},
			});
		} else if (change?.banned === false) {
			events.push({ type: "user.unbanned", data: { user, metadata } });
		}
		const fields = change
			? Object.keys(change)
					.filter(
						(field) =>
							change[field] !== undefined && !BOOKKEEPING_FIELDS.has(field),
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
	}

	function databaseHooks(auth: AuthContext) {
		const passwords = wants("user.password_changed");
		const userUpdates = USER_UPDATE_EVENTS.some(wants);
		return {
			user: {
				...(wants("user.signed_up") || passwords
					? {
							create: {
								after: async (
									row: Record<string, unknown> & { id: string },
									context: HookContext,
								) => {
									await guarded(
										auth,
										"a sign-up was not observed",
										async () => {
											if (await hasRequestState()) {
												(await signedUp.get()).add(row.id);
											}
										},
									);
									const user = userOf(row);
									await send(auth, context, (circumstances) => [
										{
											type: "user.signed_up",
											data: { user, metadata: actedBy(circumstances, user.id) },
										},
									]);
								},
							},
						}
					: {}),
				...(userUpdates
					? {
							update: {
								before: async (data: Change) => {
									await guarded(auth, "a user write was not read", async () => {
										await userChanges.offer({ ...data });
									});
								},
								after: async (
									row: Record<string, unknown> & { id: string },
									context: HookContext,
								) => {
									let change: Change | undefined;
									await guarded(
										auth,
										"a user write was not paired",
										async () => {
											change = await pairedChange(row);
										},
									);
									await send(auth, context, (circumstances) =>
										userUpdateEvents(row, change, circumstances),
									);
								},
							},
						}
					: {}),
				...(wants("user.deleted")
					? {
							delete: {
								after: async (row: { id: string }, context: HookContext) => {
									await send(auth, context, () => [
										{ type: "user.deleted", data: { id: row.id } },
									]);
								},
							},
						}
					: {}),
			},
			session: {
				...(wants("session.created")
					? {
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
						}
					: {}),
				...(wants("session.ended")
					? {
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
						}
					: {}),
			},
			...(passwords
				? {
						account: {
							create: {
								/**
								 * A credential account made with a password, for a user
								 * that existed before this request: a first password
								 * (set-password, a reset or an administrator's for an
								 * account that had none). The one a sign-up makes is part
								 * of the sign-up. Outside a request that cannot be told,
								 * so nothing is sent.
								 */
								after: async (
									row: Record<string, unknown> & { userId: string },
									context: HookContext,
								) => {
									let first = false;
									await guarded(auth, "an account was not read", async () => {
										first =
											row.providerId === "credential" &&
											typeof row.password === "string" &&
											(await hasRequestState()) &&
											!(await signedUp.get()).has(row.userId);
									});
									if (first) {
										await passwordChange(auth, context, { id: row.userId });
									}
								},
							},
							update: {
								before: async (data: Change) => {
									await guarded(
										auth,
										"an account write was not read",
										async () => {
											if (typeof data.password === "string") {
												await passwordWrites.offer(
													await digestOf(data.password),
												);
											}
										},
									);
								},
								/**
								 * `updateAccount` hands the row. `updatePassword` writes
								 * every credential row of the user at once and hands a
								 * count, which names nobody: the reset hook and the admin
								 * endpoint's after hook name the user for those. Either
								 * way the digest waiting is taken.
								 */
								after: async (row: unknown, context: HookContext) => {
									let changed: string | undefined;
									await guarded(
										auth,
										"an account write was not paired",
										async () => {
											const only = await passwordWrites.claim();
											if (
												!only ||
												!isRecord(row) ||
												typeof row.userId !== "string" ||
												typeof row.password !== "string" ||
												(await digestOf(row.password)) !== only
											) {
												return;
											}
											changed = row.userId;
										},
									);
									if (changed) {
										await passwordChange(auth, context, { id: changed });
									}
								},
							},
						},
					}
				: {}),
		};
	}

	const memberships = MEMBERSHIP_EVENTS.some(wants);
	const passwords = wants("user.password_changed");
	const afterHooks = [
		{
			matcher: (ctx: HookEndpointContext) =>
				(passwords && ctx.path === "/admin/set-user-password") ||
				(memberships &&
					(!!ctx.path?.startsWith("/organization/") ||
						operationOf(ctx) === "addOrganizationMember")),
			handler: createAuthMiddleware(async (ctx) => {
				await guarded(ctx.context, "an endpoint was not observed", async () => {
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
					const role = cleanText(member.role, TEXT_LIMITS.role);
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
											metadata: { ...acted, role, via: change.via },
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
										metadata: { ...acted, role },
									},
								},
							];
						},
						session,
					);
				});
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
			if (!passwords) return;
			await passwordChange(ctx.context, ctx, { id: data.userId });
		},
	};
}
