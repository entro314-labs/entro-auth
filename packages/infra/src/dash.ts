import type {
	AuthContext,
	EntroAuthPlugin,
	HookEndpointContext,
} from "@entro-auth/core";
import { createAuthMiddleware } from "@entro-auth/core/api";
import { defineRequestState, hasRequestState } from "@entro-auth/core/context";
import { isAPIError } from "@entro-auth/core/utils/is-api-error";
import { findResetPasswordVerification } from "@entro-auth/core/utils/reset-password-token";
import { verifyWithSecrets } from "@entro-auth/core/utils/secrets";
import * as z from "zod";
import type { InfraOptions } from "./client";
import { isInfraError, resolveApiKey } from "./client";
import { appIdentity, commandEndpoint, commandKeys } from "./commands";
import type { InfraEvent, InfraEventType } from "./events";
import { postEvents } from "./events";
import type { RequestDetails } from "./request";
import { requestDetails, stringField } from "./request";
import { PACKAGE_VERSION } from "./version";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		dash: {
			creator: typeof dash;
		};
	}
}

/** Options of {@link dash}. */
export interface DashOptions extends InfraOptions {
	/**
	 * Serve `POST /dash/command`, through which the dashboard lists and
	 * manages the app's users. The service signs every command; set it to
	 * `false` to turn the endpoint off (it then answers 404).
	 * @default true
	 */
	commands?: boolean | undefined;
}

/**
 * How long the events of one request wait for the request to end. Events
 * that come later, or a request that never reaches its after hooks (one that
 * answers with its own Response or throws), are sent when this runs out.
 */
const BATCH_DEADLINE = 5000;

type EventUser = NonNullable<InfraEvent["user"]>;

type EventFields = Omit<InfraEvent, "id" | "type" | "occurredAt">;

/** What a database hook or an endpoint hook knows about the request. */
type EventContext = Parameters<typeof requestDetails>[0] & {
	path?: string | undefined;
	params?: unknown;
	body?: unknown;
};

interface Batch {
	events: InfraEvent[];
	/** Where the app's auth handler is served, as this request resolved it. */
	endpoint: string | undefined;
	closed: boolean;
	close(): void;
}

interface UserUpdate {
	/** The update sets `emailVerified` to true. */
	verified: boolean;
	/** The fields it changes, bookkeeping left out. */
	fields: string[];
}

/** Written by the instance itself, not a change the user or an admin made. */
const BOOKKEEPING_FIELDS = new Set([
	"updatedAt",
	"emailVerified",
	"lastLoginMethod",
]);

function userOf(
	user: { id: string; email?: string | null; name?: string | null } | null,
): EventUser | undefined {
	if (!user) return undefined;
	return {
		id: user.id,
		email: user.email ? user.email.toLowerCase() : undefined,
		name: user.name || undefined,
	};
}

/**
 * How a request signs someone in, or `undefined` when it does not. Paths
 * are the endpoints' own patterns (`/callback/:id`), as hooks see them.
 */
function signInMethod(ctx: EventContext | null): string | undefined {
	const path = ctx?.path ?? "";
	switch (path) {
		case "/sign-up/email":
		case "/sign-in/email":
		case "/sign-in/username":
		case "/sign-in/phone-number":
			return "password";
		case "/sign-in/email-otp":
		case "/email-otp/verify-email":
			return "email-code";
		case "/phone-number/verify":
			return "sms-code";
		case "/verify-email":
			return "email-link";
		case "/magic-link/verify":
			return "magic-link";
		case "/passkey/verify-authentication":
			return "passkey";
		case "/sign-in/anonymous":
			return "anonymous";
		case "/siwe/verify":
			return "siwe";
		case "/one-tap/callback":
			return "social:google";
		case "/sign-in/social": {
			const provider = stringField(ctx?.body, "provider");
			return provider ? `social:${provider}` : "social";
		}
		case "/callback/:id":
		case "/callback/:id/oauth-proxy":
			return `social:${stringField(ctx?.params, "id") ?? "unknown"}`;
		case "/sso/callback":
			return "sso";
		case "/sso/callback/:providerId":
		case "/sso/saml2/sp/acs/:providerId":
			return `sso:${stringField(ctx?.params, "providerId") ?? "unknown"}`;
	}
	if (path.startsWith("/two-factor/verify")) return "two-factor";
	return undefined;
}

/** A request whose failure is a failed sign-in. */
function isSignInAttempt(path: string) {
	return (
		path.startsWith("/sign-in/") ||
		path === "/passkey/verify-authentication" ||
		path.startsWith("/two-factor/verify")
	);
}

const REVOKE_SCOPES: Record<string, "one" | "all" | "others"> = {
	"/revoke-session": "one",
	"/revoke-sessions": "all",
	"/revoke-other-sessions": "others",
	"/multi-session/revoke": "one",
	"/admin/revoke-user-session": "one",
	"/admin/revoke-user-sessions": "all",
};

const RESET_REQUEST_PATHS = new Set([
	"/request-password-reset",
	"/forget-password/email-otp",
	"/email-otp/request-password-reset",
	"/phone-number/request-password-reset",
]);

const memberSchema = z.object({
	userId: z.string(),
	organizationId: z.string(),
	role: z.string(),
});
const organizationSchema = z.object({
	id: z.string(),
	slug: z.string().nullish(),
	/** The creator, as the organization's first member. */
	members: z.array(memberSchema).optional(),
});
const withMemberSchema = z.object({ member: memberSchema });

/**
 * The user a password reset token belongs to. The stored value is the user
 * id, or a JSON record that also holds a digest of the current password: only
 * the id is kept.
 */
function resetTokenOwner(value: string): string | undefined {
	if (!value.startsWith("{")) return value;
	try {
		return stringField(JSON.parse(value), "userId");
	} catch {
		return undefined;
	}
}

/**
 * The app's auth handler address (base URL and base path, no trailing
 * slash), when the service may call it: https, or http on localhost.
 */
function endpointOf(baseURL: string): string | undefined {
	let url: URL;
	try {
		url = new URL(baseURL);
	} catch {
		return undefined;
	}
	// The service takes http only on localhost.
	const local = url.hostname === "localhost";
	if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
		return undefined;
	}
	return baseURL.replace(/\/+$/, "");
}

function event(
	type: InfraEventType,
	details: RequestDetails,
	fields: EventFields,
): InfraEvent {
	return {
		id: crypto.randomUUID(),
		type,
		occurredAt: new Date().toISOString(),
		...details,
		...fields,
	};
}

/**
 * Reports what happens in the instance to Entro Auth Infrastructure, where
 * the dashboard shows it as audit logs and Sentinel reads it.
 *
 * It sends sign-ups, sign-ins (with how they were made), failed sign-ins,
 * sign-outs, changes to and deletion of users, e-mail verification,
 * password resets and changes, revoked sessions and, with the organization
 * plugin, new organizations and members joining and leaving. Each event
 * carries the user, the session, the address (as `advanced.ipAddress`
 * resolves it), the user agent and the country a hosting platform's header
 * names. Passwords, tokens and codes are never sent.
 *
 * The events of one request go in one call, after the request, through
 * `advanced.backgroundTasks.handler` when the app sets one (set it to the
 * platform's `waitUntil` on serverless hosts). A service that is slow or
 * down never delays or fails a request: the failure is logged and the events
 * are dropped.
 *
 * It also serves `POST /dash/command`, through which the dashboard lists,
 * bans, lifts bans on and deletes users and ends their sessions. Each command is
 * signed by the service (Ed25519, checked against its published keys, a
 * 300-second window, the app's own address and the app's own id at the
 * service, which it reads with its key); nothing else authenticates it. `commands: false` turns the endpoint off.
 *
 * Without a key (`apiKey` or `ENTRO_AUTH_API_KEY`) it logs one warning when
 * the instance starts and does nothing; the command endpoint answers 404.
 *
 * @example
 * ```ts
 * import { entroAuth } from "entro-auth";
 * import { dash } from "@entro-auth/infra";
 *
 * export const auth = entroAuth({
 *   plugins: [dash()],
 * });
 * ```
 */
export const dash = (options?: DashOptions | undefined) => {
	let enabled = false;
	const pending = defineRequestState<Batch | null>(() => null);
	const signingOut = defineRequestState<{
		sessionId: string;
		user: EventUser | undefined;
	} | null>(() => null);
	const resettingUserId = defineRequestState<string | null>(() => null);
	const userUpdates = defineRequestState<UserUpdate[]>(() => []);
	/** Sessions created in this request: a refreshed cookie is not a sign-in. */
	const createdSessions = defineRequestState<Set<string>>(() => new Set());
	/** The request is a command from the dashboard. */
	const commanding = defineRequestState<boolean>(() => false);
	const keys = commandKeys(options);
	const app = appIdentity(options);

	async function deliver(
		context: AuthContext,
		events: InfraEvent[],
		endpoint: string | undefined,
	) {
		if (!events.length) return;
		try {
			await postEvents(events, options, endpoint);
		} catch (error) {
			// An audit trail must not break sign-in: say so and go on.
			context.logger.error(
				`dash: ${events.length} event(s) were not recorded: ${
					isInfraError(error) ? error.message : String(error)
				}`,
			);
		}
	}

	function openBatch(context: AuthContext): Batch {
		let release = () => {};
		const done = new Promise<void>((resolve) => {
			release = resolve;
		});
		const batch: Batch = {
			events: [],
			endpoint: endpointOf(context.baseURL),
			closed: false,
			close() {
				if (batch.closed) return;
				batch.closed = true;
				clearTimeout(timer);
				release();
			},
		};
		const timer = setTimeout(() => batch.close(), BATCH_DEADLINE);
		context.runInBackground(
			done.then(() => deliver(context, batch.events, batch.endpoint)),
		);
		return batch;
	}

	/** Adds events to the request's batch, or sends them when there is no request. */
	async function enqueue(context: AuthContext, events: InfraEvent[]) {
		if (!events.length) return;
		if (!(await hasRequestState())) {
			context.runInBackground(
				deliver(context, events, endpointOf(context.baseURL)),
			);
			return;
		}
		if (await commanding.get()) {
			for (const item of events) {
				item.metadata = { ...item.metadata, actor: "dashboard" };
			}
		}
		let batch = await pending.get();
		if (!batch || batch.closed) {
			batch = openBatch(context);
			await pending.set(batch);
		}
		batch.events.push(...events);
	}

	async function guarded(
		context: AuthContext,
		what: string,
		work: () => Promise<void>,
	) {
		try {
			await work();
		} catch (error) {
			context.logger.error(`dash: ${what}`, error);
		}
	}

	async function eventsAfter(ctx: HookEndpointContext): Promise<InfraEvent[]> {
		const path = ctx.path ?? "";
		const returned = ctx.context.returned;
		const error =
			isAPIError(returned) && returned.statusCode >= 400 ? returned : null;
		const details = requestDetails(ctx);
		const actor = ctx.context.session?.user ?? null;
		const who = (id: string | undefined): EventUser | undefined =>
			!id ? undefined : actor?.id === id ? userOf(actor) : { id };

		const method = signInMethod(ctx);
		if (method) {
			const created = ctx.context.newSession;
			if (
				!error &&
				created &&
				(await createdSessions.get()).has(created.session.id)
			) {
				return [
					event("user.signed_in", details, {
						user: userOf(created.user),
						sessionId: created.session.id,
						metadata: { method },
					}),
				];
			}
			if (error && isSignInAttempt(path)) {
				// The attempted address names the account when one has it; else it
				// goes in the metadata, where the service counts it all the same.
				const email = stringField(ctx.body, "email")?.trim().toLowerCase();
				const account = email
					? await ctx.context.internalAdapter.findUserByEmail(email)
					: null;
				return [
					event("user.sign_in_failed", details, {
						success: false,
						user: account
							? { id: account.user.id, email: account.user.email.toLowerCase() }
							: undefined,
						metadata: {
							method,
							code: stringField(error.body, "code") ?? null,
							...(email && !account ? { email } : {}),
						},
					}),
				];
			}
			return [];
		}
		if (error) return [];

		const scope = REVOKE_SCOPES[path];
		if (scope) {
			const admin = path.startsWith("/admin/");
			return [
				event("session.revoked", details, {
					user: admin ? who(stringField(ctx.body, "userId")) : userOf(actor),
					metadata: admin ? { scope, actorId: actor?.id ?? null } : { scope },
				}),
			];
		}
		if (RESET_REQUEST_PATHS.has(path)) {
			const email = stringField(ctx.body, "email")?.trim().toLowerCase();
			return [
				event("user.password_reset_requested", details, {
					metadata: email ? { email } : undefined,
				}),
			];
		}
		switch (path) {
			case "/sign-out": {
				let ended = await signingOut.get();
				// A bearer token may have come beside the cookie of another
				// session, and only the token's was signed out.
				const bearer = ctx.context.sessionCookieRecord?.bearer;
				if (bearer?.sessionId && bearer.sessionId !== ended?.sessionId) {
					ended = {
						sessionId: bearer.sessionId,
						user: bearer.userId
							? userOf(
									await ctx.context.internalAdapter.findUserById(bearer.userId),
								)
							: undefined,
					};
				}
				return [
					event("user.signed_out", details, {
						user: ended?.user,
						sessionId: ended?.sessionId,
					}),
				];
			}
			case "/change-password":
				return [
					event("user.password_changed", details, {
						user: userOf(actor),
						sessionId: ctx.context.session?.session.id,
						metadata: { method: "change" },
					}),
				];
			case "/reset-password":
				return [
					event("user.password_changed", details, {
						user: who((await resettingUserId.get()) ?? undefined),
						metadata: { method: "reset" },
					}),
				];
			case "/email-otp/reset-password":
			case "/phone-number/reset-password": {
				const email = stringField(ctx.body, "email")?.trim().toLowerCase();
				return [
					event("user.password_changed", details, {
						metadata: {
							method: path.startsWith("/email-otp/")
								? "email-code"
								: "sms-code",
							...(email ? { email } : {}),
						},
					}),
				];
			}
			case "/admin/set-user-password":
				return [
					event("user.password_changed", details, {
						user: who(stringField(ctx.body, "userId")),
						metadata: { method: "admin", actorId: actor?.id ?? null },
					}),
				];
			case "/organization/create": {
				const created = organizationSchema.safeParse(returned);
				if (!created.success) return [];
				return [
					event("organization.created", details, {
						user: actor
							? userOf(actor)
							: who(created.data.members?.[0]?.userId),
						organizationId: created.data.id,
						metadata: { slug: created.data.slug ?? null },
					}),
				];
			}
			case "/organization/accept-invitation": {
				const accepted = withMemberSchema.safeParse(returned);
				if (!accepted.success) return [];
				const { member } = accepted.data;
				return [
					event("organization.member_added", details, {
						user: who(member.userId),
						organizationId: member.organizationId,
						metadata: { role: member.role, via: "invitation" },
					}),
				];
			}
			case "/organization/remove-member":
			case "/organization/leave": {
				const member =
					path === "/organization/leave"
						? memberSchema.safeParse(returned).data
						: withMemberSchema.safeParse(returned).data?.member;
				if (!member) return [];
				return [
					event("organization.member_removed", details, {
						user: who(member.userId),
						organizationId: member.organizationId,
						metadata: {
							role: member.role,
							actorId: actor?.id ?? null,
						},
					}),
				];
			}
		}
		return [];
	}

	return {
		id: "dash",
		version: PACKAGE_VERSION,
		endpoints: {
			dashCommand: commandEndpoint({
				options,
				keys,
				app,
				isOn: () => enabled && options?.commands !== false,
				begin: () => commanding.set(true),
				revoked: (ctx, user) =>
					enqueue(ctx.context, [
						event("session.revoked", requestDetails(ctx), {
							user: { id: user.id, email: user.email.toLowerCase() },
							metadata: { scope: "all" },
						}),
					]),
			}),
		},
		init(ctx) {
			if (!resolveApiKey(options)) {
				ctx.logger.warn(
					"dash: no API key for Entro Auth Infrastructure (pass `apiKey` or set ENTRO_AUTH_API_KEY), so no events are sent",
				);
				return;
			}
			enabled = true;
			const record = (
				type: InfraEventType,
				context: EventContext | null,
				fields: EventFields,
			) => enqueue(ctx, [event(type, requestDetails(context), fields)]);
			return {
				options: {
					databaseHooks: {
						session: {
							create: {
								after: (session) =>
									guarded(ctx, "a new session was not noted", async () => {
										if (await hasRequestState()) {
											(await createdSessions.get()).add(session.id);
										}
									}),
							},
						},
						user: {
							create: {
								after: (user, context) =>
									guarded(ctx, "a sign-up was not recorded", async () => {
										const method =
											context?.path === "/admin/create-user"
												? "admin"
												: signInMethod(context);
										await record("user.signed_up", context, {
											user: userOf(user),
											metadata: method ? { method } : undefined,
										});
									}),
							},
							update: {
								before: (data, context) =>
									guarded(ctx, "a user update was not read", async () => {
										if (!context || !(await hasRequestState())) return;
										const fields = Object.entries(data)
											.filter(
												([field, value]) =>
													value !== undefined && !BOOKKEEPING_FIELDS.has(field),
											)
											.map(([field]) => field)
											.sort();
										(await userUpdates.get()).push({
											verified: data.emailVerified === true,
											fields,
										});
									}),
								after: (user, context) =>
									guarded(ctx, "a user update was not recorded", async () => {
										const update =
											context && (await hasRequestState())
												? (await userUpdates.get()).shift()
												: undefined;
										if (update?.verified && user.emailVerified) {
											await record("user.email_verified", context, {
												user: userOf(user),
											});
										}
										if (!update || update.fields.length) {
											await record("user.updated", context, {
												user: userOf(user),
												metadata: update
													? { fields: update.fields.join(",") }
													: undefined,
											});
										}
									}),
							},
							delete: {
								after: (user, context) =>
									guarded(ctx, "a deletion was not recorded", () =>
										record("user.deleted", context, { user: userOf(user) }),
									),
							},
						},
					},
				},
			};
		},
		hooks: {
			before: [
				{
					matcher: (context) =>
						enabled &&
						(context.path === "/sign-out" ||
							context.path === "/reset-password"),
					handler: createAuthMiddleware(async (ctx) => {
						// What the endpoint is about to end or consume, read while it
						// still exists: who is signing out, whose password is reset.
						await guarded(ctx.context, "a request was not read", async () => {
							if (ctx.path === "/sign-out") {
								const cookie = await verifyWithSecrets(
									ctx.context.secretConfig,
									(secret) =>
										ctx.getSignedCookie(
											ctx.context.authCookies.sessionToken.name,
											secret,
										),
								);
								const found = cookie
									? await ctx.context.internalAdapter.findSession(cookie.value)
									: null;
								if (found) {
									await signingOut.set({
										sessionId: found.session.id,
										user: userOf(found.user),
									});
								}
								return;
							}
							const token =
								stringField(ctx.body, "token") ??
								stringField(ctx.query, "token");
							const found = token
								? await findResetPasswordVerification(
										ctx.context.internalAdapter,
										token,
									)
								: null;
							const userId = found
								? resetTokenOwner(found.verification.value)
								: undefined;
							if (userId) await resettingUserId.set(userId);
						});
					}),
				},
			],
			after: [
				{
					matcher: () => enabled,
					handler: createAuthMiddleware(async (ctx) => {
						await guarded(ctx.context, "events were not recorded", async () => {
							try {
								await enqueue(ctx.context, await eventsAfter(ctx));
							} finally {
								// The request is over: what it recorded is sent now, with
								// the address this request resolved (a dynamic baseURL
								// is known only here).
								const batch = await pending.get();
								const endpoint = endpointOf(ctx.context.baseURL);
								if (batch && endpoint) batch.endpoint = endpoint;
								batch?.close();
								await pending.set(null);
							}
						});
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
};
