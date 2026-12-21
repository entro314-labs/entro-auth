import type {
	AuthContext,
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError, EntroAuthError } from "@entro-auth/core/error";
import * as z from "zod";
import { getSessionFromCtx } from "../../api";
import { mergeSchema } from "../../db/schema";
import type { InferOptionSchema } from "../../types/plugins";
import { PACKAGE_VERSION } from "../../version";
import {
	ACCOUNT_EVENT_TYPES,
	observeAccountEvents,
	subjectOf,
} from "../account-events/catalogue";
import { hasPermission as adminHasPermission } from "../admin/has-permission";
import type { AdminOptions } from "../admin/types";
import { hasPermission as organizationHasPermission } from "../organization/has-permission";
import type { OrganizationOptions } from "../organization/types";
import type { AuditLogEntryInput, VerifyResult } from "./chain";
import { MODEL, asciiText, createChain } from "./chain";
import { AUDIT_LOG_ERROR_CODES } from "./error-codes";
import type { AuditLogEntryType, AuditLogRow } from "./schema";
import { PRUNED_TYPE, schema } from "./schema";

export * from "./client";
export * from "./error-codes";
export type {
	AcceptedRemoval,
	BrokenLinkReason,
	ChainMode,
	VerifyResult,
} from "./chain";
export type { AuditLogEntryType, AuditLogRow } from "./schema";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"audit-log": {
			creator: typeof auditLog;
		};
	}
}

export interface AuditLogOptions {
	/**
	 * How many days an entry is kept. `auth.api.pruneAuditLog`, run on a
	 * schedule, removes older ones. Without it nothing is removed.
	 */
	retentionDays?: number | undefined;
	/**
	 * Turns on keyed hashes: each entry's hash is an HMAC under a key derived
	 * from this secret, so someone who can write the table but does not have
	 * the secret cannot add or change entries, removal records included,
	 * without `verifyAuditLog` noticing. At least 32 characters. Keep it apart
	 * from the database. Changing it makes earlier keyed entries uncheckable.
	 */
	secret?: string | undefined;
	/**
	 * What readers who are not administrators see. Server code and
	 * administrators always see every field.
	 */
	privacy?:
		| {
				/**
				 * Show a user the id of the other person who acted on their
				 * account (an administrator, an organization owner, one
				 * impersonating them). Without it such an entry says
				 * `actor: "other"` and names nobody. Their address and user agent
				 * are never shown to the user.
				 * @default false
				 */
				revealActorToUser?: boolean | undefined;
				/**
				 * Show an organization's owners and administrators the address
				 * and user agent of the organization's entries.
				 * @default false
				 */
				revealNetworkToOrganization?: boolean | undefined;
		  }
		| undefined;
	/**
	 * Custom schema for the plugin
	 */
	schema?: InferOptionSchema<typeof schema> | undefined;
}

/** One entry as `listAuditLog` answers it. */
export interface AuditLogEntry {
	id: string;
	sequence: number;
	type: AuditLogEntryType;
	occurredAt: Date;
	/**
	 * Who acted, relative to the user the entry is about: themselves, someone
	 * else, or nobody signed in (a sign-up, a sign-in, a link from an email,
	 * server code).
	 */
	actor: "self" | "other" | null;
	actorId: string | null;
	impersonatorId: string | null;
	agentId: string | null;
	userId: string | null;
	organizationId: string | null;
	sessionId: string | null;
	ipAddress: string | null;
	userAgent: string | null;
	payload: Record<string, string | number | boolean | null>;
	/** Absent for users and organizations: it would let them test guesses of the hidden fields. */
	hash: string | null;
}

const PRUNE_DEFAULT = 500;
const PRUNE_MAX = 5000;
const LIST_DEFAULT = 50;
const LIST_MAX = 200;

const ENTRY_TYPES: readonly string[] = [...ACCOUNT_EVENT_TYPES, PRUNED_TYPE];

const listQuerySchema = z
	.object({
		type: z
			.string()
			.refine((type) => ENTRY_TYPES.includes(type), "Unknown entry type")
			.optional()
			.meta({ description: "Only entries of this type" }),
		userId: z
			.string()
			.optional()
			.meta({ description: "Only entries about this user" }),
		organizationId: z
			.string()
			.optional()
			.meta({ description: "Only entries about this organization" }),
		from: z.iso
			.datetime({ offset: true })
			.optional()
			.meta({ description: "Entries from this time on (ISO 8601)" }),
		to: z.iso
			.datetime({ offset: true })
			.optional()
			.meta({ description: "Entries up to this time (ISO 8601)" }),
		limit: z.coerce.number().int().min(1).max(LIST_MAX).optional(),
		cursor: z
			.string()
			.regex(/^\d+$/)
			.optional()
			.meta({ description: "The `nextCursor` of the page before" }),
	})
	.optional();

function payloadOf(row: AuditLogRow): AuditLogEntry["payload"] {
	try {
		const value: unknown = JSON.parse(row.payload);
		if (value && typeof value === "object" && !Array.isArray(value)) {
			return value as AuditLogEntry["payload"];
		}
	} catch {
		// A payload that is not JSON was not written here; `verify` says so.
	}
	return {};
}

/** Who reads: everything, a user their own entries, or an organization's. */
type Reader = "all" | "user" | "organization";

/**
 * Entries no signed-in user caused that are, by their nature, the subject's
 * own request: signing up, signing in, following an email link, resetting a
 * password with a code or link sent to them. Any other entry with no actor
 * (server code, a request whose session could not be read) may have come
 * from someone else, so a user is not shown its address.
 */
function ownRequest(entry: AuditLogEntry) {
	switch (entry.type) {
		case "user.signed_up":
		case "session.created":
		case "user.email_verified":
			return true;
		case "user.password_changed":
			return (
				entry.payload.method === "reset" ||
				entry.payload.method === "email-code" ||
				entry.payload.method === "sms-code"
			);
		default:
			return false;
	}
}

/** Keys of a payload that name the person who acted. */
const ACTOR_KEYS = new Set(["actorId", "impersonatedBy"]);

/**
 * An entry as one reader may see it. This is the one place that decides it.
 *
 * - `all` (server code, administrators): every field.
 * - `user`: the id of someone else who acted (and of one impersonating) only
 *   with `revealActorToUser`, and never their address or user agent: those
 *   are shown only where the user acted themselves, or on an entry that is by
 *   its nature their own request (`ownRequest`), and nobody was impersonating
 *   them. No hash.
 * - `organization`: no address or user agent without
 *   `revealNetworkToOrganization`, no impersonating administrator, no hash.
 */
function entryFor(
	reader: Reader,
	row: AuditLogRow,
	privacy: AuditLogOptions["privacy"],
): AuditLogEntry {
	const entry = entryOf(row);
	if (reader === "all") return entry;
	const network =
		reader === "user"
			? !entry.impersonatorId &&
				(entry.actor === "self" || (entry.actor === null && ownRequest(entry)))
			: privacy?.revealNetworkToOrganization === true;
	const showActor =
		reader === "organization" ||
		entry.actor !== "other" ||
		privacy?.revealActorToUser === true;
	const showImpersonator =
		reader === "user" && privacy?.revealActorToUser === true;
	const payload = { ...entry.payload };
	if (reader === "user" && !privacy?.revealActorToUser) {
		for (const key of ACTOR_KEYS) delete payload[key];
	}
	return {
		...entry,
		actorId: showActor ? entry.actorId : null,
		impersonatorId: showImpersonator ? entry.impersonatorId : null,
		agentId:
			showActor && (network || reader === "organization")
				? entry.agentId
				: null,
		ipAddress: network ? entry.ipAddress : null,
		userAgent: network ? entry.userAgent : null,
		payload,
		hash: null,
	};
}

function entryOf(row: AuditLogRow): AuditLogEntry {
	const actorId = row.actorId ?? null;
	const userId = row.userId ?? null;
	return {
		id: row.id,
		sequence: Number(row.sequence),
		type: row.type,
		occurredAt: new Date(row.occurredAt),
		actor: actorId === null ? null : actorId === userId ? "self" : "other",
		actorId,
		impersonatorId: row.impersonatorId ?? null,
		agentId: row.agentId ?? null,
		userId: row.userId ?? null,
		organizationId: row.organizationId ?? null,
		sessionId: row.sessionId ?? null,
		ipAddress: row.ipAddress ?? null,
		userAgent: row.userAgent ?? null,
		payload: payloadOf(row),
		hash: row.hash,
	};
}

const forbidden = () =>
	APIError.from(
		"FORBIDDEN",
		AUDIT_LOG_ERROR_CODES.NOT_ALLOWED_TO_READ_AUDIT_LOG,
	);

/**
 * An administrator by the admin plugin's own rule: a user it lets list users,
 * which is the `admin` role by default, or one of `adminUserIds`.
 */
function isAdministrator(
	ctx: GenericEndpointContext,
	user: { id: string; role?: unknown },
) {
	// As for the organization plugin below: the plugin list holds the
	// options as configured, which `getPlugin` cannot name.
	const admin = ctx.context.options.plugins?.find(
		(plugin) => plugin.id === "admin",
	);
	if (!admin) return false;
	const adminOptions: AdminOptions = admin.options ?? {};
	return adminHasPermission({
		userId: user.id,
		role: typeof user.role === "string" ? user.role : undefined,
		options: adminOptions,
		permissions: { user: ["list"] },
	});
}

/**
 * An owner or administrator of the organization, read from the member table
 * and the organization plugin's roles: one whose role may update it.
 */
async function administersOrganization(
	ctx: GenericEndpointContext,
	userId: string,
	organizationId: string,
) {
	// `getPlugin` cannot name the options of a plugin whose creator is
	// generic; the plugin list holds them as configured.
	const organization = ctx.context.options.plugins?.find(
		(plugin) => plugin.id === "organization",
	);
	if (!organization) return false;
	const organizationOptions: OrganizationOptions = organization.options ?? {};
	const member = await ctx.context.adapter.findOne<{
		userId: string;
		organizationId: string;
		role: string;
	}>({
		model: "member",
		where: [
			{ field: "organizationId", value: organizationId },
			{ field: "userId", value: userId },
		],
	});
	// Exact matches only: a case-insensitive collation must not widen them.
	if (
		!member ||
		member.userId !== userId ||
		member.organizationId !== organizationId
	) {
		return false;
	}
	return organizationHasPermission(
		{
			role: member.role,
			options: organizationOptions,
			permissions: { organization: ["update"] },
			organizationId,
		},
		ctx,
	);
}

/**
 * Which entries the caller may read, decided from the session and the
 * database. A filter in the query can only narrow it: one that reaches past it
 * is refused, not quietly replaced.
 */
async function readableScope(
	ctx: GenericEndpointContext,
	query: { userId?: string | undefined; organizationId?: string | undefined },
): Promise<{ reader: Reader; userId?: string; organizationId?: string }> {
	const carriesRequest = !!ctx.request || !!ctx.headers;
	const session = carriesRequest
		? await getSessionFromCtx(ctx, { disableCookieCache: true })
		: null;
	if (!session) {
		// A call from server code that hands on no request is the
		// application's own, and reads everything. One that hands on a
		// request without a session reads nothing.
		if (carriesRequest) {
			throw APIError.from("UNAUTHORIZED", {
				message: "Unauthorized",
				code: "UNAUTHORIZED",
			});
		}
		return { reader: "all" };
	}
	const user = session.user;
	if (isAdministrator(ctx, user)) return { reader: "all" };
	if (query.organizationId !== undefined) {
		if (!(await administersOrganization(ctx, user.id, query.organizationId))) {
			throw forbidden();
		}
		return { reader: "organization", organizationId: query.organizationId };
	}
	if (query.userId !== undefined && query.userId !== user.id) {
		throw forbidden();
	}
	return { reader: "user", userId: user.id };
}

/**
 * Keeps an append-only trail of what happens to accounts in the app's own
 * database: the events of `accountEvents`, each with who did it, from where,
 * and a hash that chains it to the entry before.
 *
 * Users read their own entries, owners and administrators of an organization
 * read the organization's, administrators (admin plugin) and server code read
 * everything (`listAuditLog`). `verifyAuditLog` walks the chain and reports the
 * first broken link; `pruneAuditLog` removes entries past `retentionDays`.
 *
 * An entry that cannot be written is logged and does not fail the request that
 * caused it, which has already happened.
 */
export const auditLog = (options: AuditLogOptions = {}) => {
	const retentionDays = options.retentionDays;
	if (
		retentionDays !== undefined &&
		!(Number.isFinite(retentionDays) && retentionDays > 0)
	) {
		throw new EntroAuthError(
			"auditLog: `retentionDays` must be a positive number",
		);
	}

	if (options.secret !== undefined && options.secret.length < 32) {
		throw new EntroAuthError(
			"auditLog: `secret` must be at least 32 characters",
		);
	}
	const chain = createChain({
		secret: options.secret,
		retentionDays,
	});

	const observer = observeAccountEvents(
		async (ctx: AuthContext, { event, circumstances }) => {
			const subject = subjectOf(event);
			const entry: AuditLogEntryInput = {
				type: event.type,
				occurredAt: circumstances.occurredAt,
				actorId: circumstances.actorId ?? null,
				impersonatorId: circumstances.impersonatorId ?? null,
				agentId: circumstances.agentId ?? null,
				userId: subject.userId,
				organizationId: subject.organizationId ?? null,
				sessionId: subject.sessionId ?? null,
				ipAddress: circumstances.ipAddress ?? null,
				userAgent: circumstances.userAgent
					? asciiText(circumstances.userAgent)
					: null,
				payload: asciiText(
					JSON.stringify("metadata" in event.data ? event.data.metadata : {}),
				),
			};
			await ctx.runInBackgroundOrAwait(
				(async () => {
					try {
						await chain.append(ctx, entry);
					} catch (error) {
						// What the entry records has already happened: say so and
						// leave the request alone.
						ctx.logger.error(`auditLog: ${event.type} was not recorded`, error);
					}
				})(),
			);
		},
		// Every event of the catalogue.
		() => true,
	);

	return {
		id: "audit-log",
		version: PACKAGE_VERSION,
		init(ctx) {
			return {
				options: { databaseHooks: observer.databaseHooks(ctx) },
			};
		},
		hooks: { after: observer.afterHooks },
		onPasswordReset: observer.onPasswordReset,
		endpoints: {
			/**
			 * ### Endpoint
			 *
			 * GET `/audit-log/list`
			 *
			 * Entries, newest first. A signed-in user reads their own; with
			 * `organizationId`, an owner or administrator of that organization
			 * reads its entries; an administrator (admin plugin) and server code
			 * that passes no headers read every entry.
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.listAuditLog`
			 *
			 * **client:**
			 * `authClient.auditLog.list`
			 */
			listAuditLog: createAuthEndpoint(
				"/audit-log/list",
				{
					method: "GET",
					query: listQuerySchema,
					metadata: {
						openapi: {
							operationId: "listAuditLog",
							description: "List audit log entries, newest first",
						},
					},
				},
				async (ctx) => {
					const query = ctx.query ?? {};
					const scope = await readableScope(ctx, query);
					const filter = {
						type: query.type,
						userId: scope.userId ?? query.userId,
						organizationId: scope.organizationId ?? query.organizationId,
					};
					const where: {
						field: string;
						value: string | number | Date;
						operator?: "lt" | "gte" | "lte";
					}[] = [];
					if (filter.type) where.push({ field: "type", value: filter.type });
					if (filter.userId) {
						where.push({ field: "userId", value: filter.userId });
					}
					if (filter.organizationId) {
						where.push({
							field: "organizationId",
							value: filter.organizationId,
						});
					}
					if (query.from) {
						where.push({
							field: "occurredAt",
							operator: "gte",
							value: new Date(query.from),
						});
					}
					if (query.to) {
						where.push({
							field: "occurredAt",
							operator: "lte",
							value: new Date(query.to),
						});
					}
					if (query.cursor) {
						where.push({
							field: "sequence",
							operator: "lt",
							value: Number(query.cursor),
						});
					}
					const limit = query.limit ?? LIST_DEFAULT;
					const rows = await ctx.context.adapter.findMany<AuditLogRow>({
						model: MODEL,
						where,
						sortBy: { field: "sequence", direction: "desc" },
						limit: limit + 1,
					});
					const page = rows.slice(0, limit);
					// Exact matches only: a case-insensitive collation must not
					// widen a filter, least of all the one the scope set.
					const entries = page
						.filter(
							(row) =>
								(!filter.type || row.type === filter.type) &&
								(!filter.userId || row.userId === filter.userId) &&
								(!filter.organizationId ||
									row.organizationId === filter.organizationId),
						)
						.map((row) => entryFor(scope.reader, row, options.privacy));
					const last = page.at(-1);
					return ctx.json({
						entries,
						nextCursor:
							rows.length > limit && last
								? String(Number(last.sequence))
								: null,
					});
				},
			),
			/**
			 * Walks the chain from its first entry and reports the first broken
			 * link, or the last entry when there is none. Server code only:
			 * `auth.api.verifyAuditLog`.
			 */
			verifyAuditLog: createAuthEndpoint.serverOnly(
				{ method: "POST" },
				async (ctx) => ctx.json<VerifyResult>(await chain.verify(ctx.context)),
			),
			/**
			 * Removes entries older than `retentionDays`, at most `limit` of them
			 * (500 by default), oldest first, and records the removal in the
			 * chain. Server code only, for a schedule: `auth.api.pruneAuditLog`.
			 */
			pruneAuditLog: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: z
						.object({
							limit: z.number().int().positive().max(PRUNE_MAX).optional(),
						})
						.optional(),
				},
				async (ctx) => {
					const deleted = await chain.prune(
						ctx.context,
						ctx.body?.limit ?? PRUNE_DEFAULT,
					);
					return ctx.json({ deleted });
				},
			),
		},
		schema: mergeSchema(schema, options.schema),
		options,
		$ERROR_CODES: AUDIT_LOG_ERROR_CODES,
	} satisfies EntroAuthPlugin;
};
