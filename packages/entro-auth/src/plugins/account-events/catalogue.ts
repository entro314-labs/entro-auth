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
	DatabaseHookWrite,
	EntroAuthOptions,
	GenericEndpointContext,
	HookEndpointContext,
} from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { getIP } from "@entro-auth/core/utils/ip";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { isRecord } from "@entro-auth/core/utils/is-record";
import * as z from "zod";
import { getSignedCookie } from "../../cookies";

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
	"identity.verification_decided",
	"sso.provider_registered",
	"sso.provider_updated",
	"sso.provider_deleted",
	"sso.domain_verified",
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

/**
 * A change to a single sign-on connection (`@entro-auth/sso`). It is about
 * the organization the connection belongs to, or, for a connection of
 * nobody's organization, about the user who registered it: never both, so
 * that somebody who has left an organization reads nothing more of it.
 */
interface SSOProviderChange {
	/** The user who registered a connection that belongs to no organization. */
	user?: AccountEventUser | undefined;
	/** The organization the connection belongs to. */
	organizationId?: string | undefined;
	metadata: Acted & {
		providerId: string;
		/** `oidc+saml` for a connection that holds both configurations. */
		protocol: "oidc" | "saml" | "oidc+saml";
	};
}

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
	"identity.verification_decided": {
		user: AccountEventUser;
		metadata: {
			/** Who verified the person, such as `opsisid`. */
			provider: string;
			/** The provider's id of the verification. */
			verificationId: string;
			/** Why the person was verified, in the provider's words. */
			purpose: string;
			/** The decision, in the provider's words, such as `approved`. */
			outcome: string;
			/** The level reached, where the provider grades. */
			level?: number | undefined;
		};
	};
	"sso.provider_registered": SSOProviderChange;
	"sso.provider_updated": SSOProviderChange & {
		metadata: {
			/**
			 * The members of the connection the request set, comma separated
			 * and sorted, such as `domain,samlConfig`. Never their values.
			 */
			fields: string;
		};
	};
	"sso.provider_deleted": SSOProviderChange;
	"sso.domain_verified": SSOProviderChange & {
		metadata: { domain: string };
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

/**
 * The events only the plugin that writes them can see: it hands them to
 * `reportAccountEvent`. The library observes every other event itself.
 */
export type ReportedAccountEvent = AccountEvent<
	"identity.verification_decided" | SSOProviderEventType
>;

type SSOProviderEventType =
	| "sso.provider_registered"
	| "sso.provider_updated"
	| "sso.provider_deleted"
	| "sso.domain_verified";

type Report = (
	ctx: GenericEndpointContext,
	event: ReportedAccountEvent,
) => Promise<void>;

/** Each observer's way in for a reported event, by its plugin's options object. */
const reports = new WeakMap<object, Report>();

/**
 * Reports an event a plugin wrote itself to every `accountEvents` and
 * `auditLog` plugin of the instance, and to nobody where there is none. Call
 * it once the change is stored. It never throws: a failure is logged.
 */
export async function reportAccountEvent(
	ctx: GenericEndpointContext,
	event: ReportedAccountEvent,
): Promise<void> {
	await Promise.all(
		(ctx.context.options.plugins ?? []).map((plugin) =>
			plugin.options ? reports.get(plugin.options)?.(ctx, event) : undefined,
		),
	);
}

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
	/** Absent for an event about an organization alone. */
	userId?: string | undefined;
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
		case "sso.provider_registered":
		case "sso.provider_updated":
		case "sso.provider_deleted":
		case "sso.domain_verified":
			return {
				userId: event.data.user?.id,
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

/** The fields a write set, as the hook runner hands them to an after hook. */
type Written = Record<string, unknown>;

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

function withActor<Event extends AccountEvent<SSOProviderEventType>>(
	event: Event,
	acted: Acted,
): Event {
	return {
		...event,
		data: { ...event.data, metadata: { ...event.data.metadata, ...acted } },
	};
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
	const { context, getSignedCookie: read } = ctx;
	if (context.session) return context.session;
	if (!read) return null;
	try {
		const token = await getSignedCookie(
			{ context, getSignedCookie: read },
			context.authCookies.sessionToken.name,
		);
		return token ? await context.internalAdapter.findSession(token) : null;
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
 * Every event comes from one after hook, from what that hook is handed: the
 * row and, for an update, what the update wrote (`DatabaseHookWrite`). No
 * state is kept between hooks, within a request or across requests.
 *
 * Observed at:
 * - user rows (`databaseHooks.user`): `user.signed_up`, `user.updated`,
 *   `user.email_verified`, `user.banned`, `user.unbanned`,
 *   `two_factor.enabled`, `two_factor.disabled`, `user.deleted`;
 * - session rows (`databaseHooks.session`): `session.created`,
 *   `session.ended`;
 * - credential accounts (`databaseHooks.account`): `user.password_changed`;
 * - after hooks of the organization plugin's member endpoints:
 *   `organization.member_*`. Member rows are not written through database
 *   hooks;
 * - `reportAccountEvent`: `identity.verification_decided`, from the plugin
 *   that stores the verification, and `sso.*`, from the plugin that stores
 *   the connections.
 *
 * The derived events say what a write set, not what it changed: the hooks are
 * handed the change, not the row as it was. `user.unbanned` follows a write of
 * `banned: false`, also to a user who was not banned.
 */
export function observeAccountEvents(
	/** The observing plugin's options object, by which a report finds it. */
	owner: object,
	emit: (auth: AuthContext, observed: ObservedEvent) => Promise<void>,
	wants: (type: AccountEventType) => boolean,
) {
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
		context: HookContext,
		userId: string,
	) {
		const method = passwordMethodOf(context);
		await send(auth, context, (circumstances) => [
			{
				type: "user.password_changed",
				data: {
					user: { id: userId },
					metadata: {
						...actedBy(circumstances, userId),
						...(method ? { method } : {}),
					},
				},
			},
		]);
	}

	function userUpdateEvents(
		row: Record<string, unknown> & { id: string },
		written: Written,
		circumstances: EventCircumstances,
	): AnyEvent[] {
		const user = userOf(row);
		const metadata = actedBy(circumstances, user.id);
		const events: AnyEvent[] = [];
		if (written.emailVerified === true && row.emailVerified === true) {
			events.push({ type: "user.email_verified", data: { user, metadata } });
		}
		// What was handed to the adapter counts only where the row it returned
		// holds it: a field the schema lacks (no admin or two-factor plugin)
		// is not stored.
		if (written.twoFactorEnabled === true && row.twoFactorEnabled === true) {
			events.push({ type: "two_factor.enabled", data: { user, metadata } });
		} else if (
			written.twoFactorEnabled === false &&
			row.twoFactorEnabled === false
		) {
			events.push({ type: "two_factor.disabled", data: { user, metadata } });
		}
		if (written.banned === true && row.banned === true) {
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
		} else if (written.banned === false && row.banned === false) {
			events.push({ type: "user.unbanned", data: { user, metadata } });
		}
		const fields = Object.keys(written)
			.filter(
				(field) =>
					written[field] !== undefined &&
					!BOOKKEEPING_FIELDS.has(field) &&
					Object.hasOwn(row, field),
			)
			.sort();
		if (fields.length) {
			events.push({
				type: "user.updated",
				data: { user, metadata: { ...metadata, fields: fields.join(",") } },
			});
		}
		return events;
	}

	/**
	 * The user whose password a credential account write set. `updateAccount`
	 * hands the row, which must hold the password written. `updatePassword`
	 * writes every credential account of one user and hands the number of
	 * rows: none means nothing was set; otherwise every row written matched
	 * its exact `userId` condition, so that is the accounts' user. The
	 * `account` table always has `password`, so it was stored.
	 */
	function accountOwner(row: unknown, written: DatabaseHookWrite<Written>) {
		if (isRecord(row)) {
			return typeof row.userId === "string" &&
				row.password === written.data.password
				? row.userId
				: undefined;
		}
		if (typeof row !== "number" || row < 1) return undefined;
		const condition = written.where.find(
			(item) =>
				item.field === "userId" &&
				(item.operator === undefined || item.operator === "eq"),
		);
		return typeof condition?.value === "string" ? condition.value : undefined;
	}

	// Typed as the option it is passed as. The inferred type marks each
	// conditional hook `| undefined`, which an application compiled with
	// `exactOptionalPropertyTypes` cannot assign to the plugin type.
	function databaseHooks(
		auth: AuthContext,
	): NonNullable<EntroAuthOptions["databaseHooks"]> {
		const passwords = wants("user.password_changed");
		return {
			user: {
				...(wants("user.signed_up")
					? {
							create: {
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
								after: async (
									row: Record<string, unknown> & { id: string },
									context: HookContext,
								) => {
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
				...(USER_UPDATE_EVENTS.some(wants)
					? {
							update: {
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
								after: async (
									row: Record<string, unknown> & { id: string },
									context: HookContext,
									written: DatabaseHookWrite<Record<string, unknown>>,
								) => {
									// An update of several users at once hands a count.
									if (!isRecord(row) || typeof row.id !== "string") return;
									await send(auth, context, (circumstances) =>
										userUpdateEvents(row, written.data, circumstances),
									);
								},
							},
						}
					: {}),
				...(wants("user.deleted")
					? {
							delete: {
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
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
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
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
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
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
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
								/**
								 * A credential account made with a password on a route that
								 * sets one for an existing user: a first password
								 * (set-password), a reset, or an administrator's, for an
								 * account that had none. The one a sign-up makes is part of
								 * the sign-up, so a route that is none of these (or no
								 * request) sends nothing.
								 */
								after: async (
									row: Record<string, unknown> & { userId: string },
									context: HookContext,
								) => {
									if (
										row.providerId !== "credential" ||
										typeof row.password !== "string" ||
										!passwordMethodOf(context)
									) {
										return;
									}
									await passwordChange(auth, context, row.userId);
								},
							},
							update: {
								// Recorded for every committed write, whatever another
								// plugin's after hook does; a failure here is caught below.
								independentAfter: true,
								/**
								 * Any write of a password: one account (`updateAccount`), or
								 * every credential account of one user at once
								 * (`updatePassword`), whose user is in the condition.
								 */
								after: async (
									row: unknown,
									context: HookContext,
									written: DatabaseHookWrite<Record<string, unknown>>,
								) => {
									if (typeof written.data.password !== "string") return;
									const userId = accountOwner(row, written);
									if (userId) await passwordChange(auth, context, userId);
								},
							},
						},
					}
				: {}),
		};
	}

	const memberships = MEMBERSHIP_EVENTS.some(wants);
	const afterHooks = [
		{
			matcher: (ctx: HookEndpointContext) =>
				memberships &&
				(!!ctx.path?.startsWith("/organization/") ||
					operationOf(ctx) === "addOrganizationMember"),
			handler: createAuthMiddleware(async (ctx) => {
				await guarded(ctx.context, "an endpoint was not observed", async () => {
					if (isAPIError(ctx.context.returned)) return;
					const change = membershipChange(ctx);
					if (!change) return;
					const session = await requestSession(ctx);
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

	reports.set(owner, (ctx, event) =>
		send(ctx.context, ctx, (circumstances) => {
			if (event.type === "identity.verification_decided") return [event];
			// The plugin that reports a connection's change does not know who
			// the request was. Whoever acted is named, unless the event is
			// about that very person.
			return [
				withActor(event, actedBy(circumstances, event.data.user?.id ?? "")),
			];
		}),
	);

	return { databaseHooks, afterHooks };
}
