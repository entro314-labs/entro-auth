import type {
	AuthContext,
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError, EntroAuthError } from "@entro-auth/core/error";
import { base64Url } from "@entro-auth/core/utils/base64";
import { isRecord } from "@entro-auth/core/utils/is-record";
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
import { AUDIT_LOG_ERROR_CODES } from "./error-codes";
import type { AuditLogEntryType, AuditLogRow } from "./schema";
import { schema } from "./schema";

export * from "./client";
export * from "./error-codes";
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
	 * schedule, deletes older ones. Without it nothing is deleted.
	 */
	retentionDays?: number | undefined;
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
				 * and user agent of the organization's entries, except those made
				 * while an administrator impersonated someone.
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
	type: AuditLogEntryType;
	occurredAt: Date;
	/**
	 * Who acted, relative to the user the entry is about: themselves, someone
	 * else (another user, or an administrator impersonating them), or nobody
	 * signed in on a request that was not their own (provisioning, server
	 * code).
	 */
	actor: "self" | "other" | null;
	actorId: string | null;
	impersonatorId: string | null;
	agentId: string | null;
	userId: string | null;
	organizationId: string | null;
	ipAddress: string | null;
	userAgent: string | null;
	payload: Record<string, string | number | boolean | null>;
}

const LIST_DEFAULT = 50;
const LIST_MAX = 200;
/**
 * How many reads one listing makes at most. A read that the exact filter
 * leaves nothing of is followed by another, and under a case-insensitive
 * collation a filter written in another case than the entries matches them
 * all in the database and none here: without a bound, one request would read
 * the whole of somebody's history, a page at a time.
 */
const LIST_READS_MAX = 20;
/**
 * The most characters a stored payload has. Every free-text value in it is
 * already capped; this bounds the rest, so a row fits a `varchar(8000)`
 * column (MSSQL) and MySQL's `text`.
 */
const PAYLOAD_MAX = 4000;
/** How many characters of each value a payload over `PAYLOAD_MAX` keeps. */
const PAYLOAD_VALUE_MAX = 256;

/**
 * How long a request waits for its audit row, in milliseconds. An insert of
 * one row takes milliseconds: on PostgreSQL, 300 concurrent sign-ins took
 * 136 ms each at the median, each writing its row. A second is several times
 * that, so a healthy database never reaches it, and it is the most a locked
 * table or a stuck connection pool can add to a request for each event.
 * Past it the request goes on and the insert keeps running in the
 * background; its failure, if it fails, is still logged.
 *
 * @internal
 */
export const AUDIT_WRITE_WAIT_MS = 1000;

const ORDER_KEY = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z~[0-9a-f]{36}$/;

const MODEL = "auditLog";

/**
 * Order keys of one plugin instance: the ISO time, `~`, a counter of the
 * entries this instance wrote in that same millisecond (4 hex digits), and a
 * random part. Entries one process writes in one millisecond so keep the
 * order they were written in; entries from different processes in one
 * millisecond are ordered by the random part. The counter starts again at
 * every new millisecond, so it only orders, and tells a reader nothing beyond
 * how many entries one process wrote in that millisecond.
 */
function orderKeys() {
	let lastTime = "";
	let count = 0;
	return (at: Date) => {
		const time = at.toISOString();
		count = time === lastTime ? Math.min(count + 1, 0xffff) : 0;
		lastTime = time;
		const random = Array.from(
			crypto.getRandomValues(new Uint8Array(16)),
			(byte) => byte.toString(16).padStart(2, "0"),
		).join("");
		return `${time}~${count.toString(16).padStart(4, "0")}${random}`;
	};
}

/** The order key a cursor names, or `null` when it names none. */
function keyOfCursor(cursor: string) {
	try {
		const key = new TextDecoder().decode(base64Url.decode(cursor));
		return ORDER_KEY.test(key) ? key : null;
	} catch {
		return null;
	}
}

function cursorOf(key: string) {
	return base64Url.encode(key, { padding: false });
}

/**
 * The payload as stored, as JSON within `PAYLOAD_MAX` characters. One that is
 * longer keeps each string value cut to `PAYLOAD_VALUE_MAX` characters, and
 * says so with `truncated: true`; if that is still too long, it is only
 * `{"truncated":true}`.
 *
 * @internal
 */
export function storedPayload(payload: Record<string, unknown>) {
	const whole = JSON.stringify(payload);
	if (whole.length <= PAYLOAD_MAX) return whole;
	const cut = Object.fromEntries(
		Object.entries(payload).map(([key, value]) => [
			key,
			typeof value === "string"
				? Array.from(value).slice(0, PAYLOAD_VALUE_MAX).join("")
				: value,
		]),
	);
	const shorter = JSON.stringify({ ...cut, truncated: true });
	return shorter.length <= PAYLOAD_MAX
		? shorter
		: JSON.stringify({ truncated: true });
}

const listQuerySchema = z
	.object({
		type: z
			.enum(ACCOUNT_EVENT_TYPES)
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
			.refine((cursor) => keyOfCursor(cursor) !== null, "Not a cursor")
			.optional()
			.meta({ description: "The `nextCursor` of the page before" }),
	})
	.optional();

function payloadOf(row: AuditLogRow): AuditLogEntry["payload"] {
	// A string where the column is text; parsed already where a driver does it.
	let value: unknown = row.payload;
	if (typeof value === "string") {
		try {
			value = JSON.parse(value);
		} catch {
			return {};
		}
	}
	if (!isRecord(value)) return {};
	const payload: AuditLogEntry["payload"] = {};
	for (const [key, item] of Object.entries(value)) {
		if (
			item === null ||
			typeof item === "string" ||
			typeof item === "number" ||
			typeof item === "boolean"
		) {
			payload[key] = item;
		}
	}
	return payload;
}

/** Who reads: everything, a user their own entries, or an organization's. */
type Reader = "all" | "user" | "organization";

/** Keys of a payload that name the person who acted. */
const ACTOR_KEYS = ["actorId", "impersonatedBy"];

function entryOf(row: AuditLogRow): AuditLogEntry {
	const actorId = row.actorId ?? null;
	const userId = row.userId ?? null;
	const impersonatorId = row.impersonatorId ?? null;
	return {
		id: row.id,
		type: row.type,
		occurredAt: new Date(row.occurredAt),
		// Acting while impersonating someone is the administrator's act.
		actor:
			impersonatorId !== null
				? "other"
				: actorId === null
					? null
					: actorId === userId
						? "self"
						: "other",
		actorId,
		impersonatorId,
		agentId: row.agentId ?? null,
		userId,
		organizationId: row.organizationId ?? null,
		ipAddress: row.ipAddress ?? null,
		userAgent: row.userAgent ?? null,
		payload: payloadOf(row),
	};
}

/**
 * An entry as one reader may see it. This is the one place that decides it.
 *
 * - `all` (server code, administrators): every field.
 * - `user`: who acted, when it was someone else (another user, or an
 *   administrator impersonating them), only with `revealActorToUser`; the
 *   address, user agent and agent only where they acted themselves.
 * - `organization`: who acted (in `actorId` and the payload), except while
 *   impersonating, when the impersonator is a platform administrator and
 *   neither is named; never the
 *   impersonator; the address and user agent only with
 *   `revealNetworkToOrganization`, and never for an impersonated act.
 */
function entryFor(
	reader: Reader,
	row: AuditLogRow,
	privacy: AuditLogOptions["privacy"],
): AuditLogEntry {
	const entry = entryOf(row);
	if (reader === "all") return entry;
	const impersonated = entry.impersonatorId !== null;
	const reveal = reader === "user" && privacy?.revealActorToUser === true;
	const network =
		reader === "user"
			? entry.actor === "self"
			: !impersonated && privacy?.revealNetworkToOrganization === true;
	const showActor =
		reader === "user" ? entry.actor !== "other" || reveal : !impersonated;
	const payload = { ...entry.payload };
	if (!showActor || (reader === "user" && !reveal)) {
		for (const key of ACTOR_KEYS) delete payload[key];
	}
	return {
		...entry,
		actorId: showActor ? entry.actorId : null,
		impersonatorId: reveal ? entry.impersonatorId : null,
		agentId: network ? entry.agentId : null,
		ipAddress: network ? entry.ipAddress : null,
		userAgent: network ? entry.userAgent : null,
		payload,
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
 * Keeps a record of what happens to accounts in the app's own database: the
 * events of `accountEvents`, each with who did it and from where.
 *
 * Users read their own entries, owners and administrators of an organization
 * read the organization's, administrators (admin plugin) and server code read
 * everything (`listAuditLog`). `pruneAuditLog` deletes entries past
 * `retentionDays`; nothing else is ever deleted or changed by the plugin.
 *
 * Each entry is one insert, awaited after the change it records has been
 * committed. One the database refuses is logged with its event type and the
 * cause, and does not fail the request that caused it, which has already
 * happened.
 */
export const auditLog = (options: AuditLogOptions = {}) => {
	const retentionDays = options.retentionDays;
	if (
		retentionDays !== undefined &&
		!(Number.isInteger(retentionDays) && retentionDays >= 1)
	) {
		throw new EntroAuthError(
			"auditLog: `retentionDays` must be a whole number of days, 1 or more",
		);
	}
	const orderKeyAt = orderKeys();

	const observer = observeAccountEvents(
		options,
		async (ctx: AuthContext, { event, circumstances }) => {
			const subject = subjectOf(event);
			const metadata = "metadata" in event.data ? event.data.metadata : {};
			const occurredAt = circumstances.occurredAt;
			const row: Omit<AuditLogRow, "id"> = {
				type: event.type,
				occurredAt,
				orderKey: orderKeyAt(occurredAt),
				userId: subject.userId ?? null,
				organizationId: subject.organizationId ?? null,
				// On their own sign-up, sign-in, email link or reset, the person
				// acted though nobody was signed in yet.
				actorId:
					circumstances.actorId ??
					(circumstances.selfService ? (subject.userId ?? null) : null),
				impersonatorId: circumstances.impersonatorId ?? null,
				agentId: circumstances.agentId ?? null,
				ipAddress: circumstances.ipAddress ?? null,
				userAgent: circumstances.userAgent ?? null,
				payload: storedPayload({
					...metadata,
					...(subject.sessionId ? { sessionId: subject.sessionId } : {}),
				}),
			};
			// What the entry records has already happened: a failure is said
			// and leaves the request alone.
			const insert = ctx.adapter
				.create<Omit<AuditLogRow, "id">, AuditLogRow>({
					model: MODEL,
					data: row,
				})
				.then(
					() => "written" as const,
					(error: unknown) => {
						ctx.logger.error(`auditLog: ${event.type} was not recorded`, error);
						return "failed" as const;
					},
				);
			let timer: ReturnType<typeof setTimeout> | undefined;
			const waited = await Promise.race([
				insert,
				new Promise<"waiting">((resolve) => {
					timer = setTimeout(() => resolve("waiting"), AUDIT_WRITE_WAIT_MS);
				}),
			]);
			clearTimeout(timer);
			if (waited === "waiting") {
				ctx.logger.warn(
					`auditLog: ${event.type} is taking more than ${AUDIT_WRITE_WAIT_MS} ms to record; the request goes on and the row is still being written`,
				);
				// Kept alive where the platform would end the work with the
				// response (`waitUntil`).
				ctx.runInBackground(insert);
			}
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
						value: string | Date;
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
					// Exact matches only: a case-insensitive collation must not
					// widen a filter, least of all the one the scope set.
					const exact = (row: AuditLogRow) =>
						(!filter.type || row.type === filter.type) &&
						(!filter.userId || row.userId === filter.userId) &&
						(!filter.organizationId ||
							row.organizationId === filter.organizationId);
					const limit = query.limit ?? LIST_DEFAULT;
					const visible: AuditLogRow[] = [];
					let before = query.cursor ? keyOfCursor(query.cursor) : null;
					for (let reads = 1; ; reads++) {
						const rows: AuditLogRow[] =
							await ctx.context.adapter.findMany<AuditLogRow>({
								model: MODEL,
								where: before
									? [
											...where,
											{ field: "orderKey", operator: "lt", value: before },
										]
									: where,
								sortBy: { field: "orderKey", direction: "desc" },
								limit: limit + 1,
							});
						visible.push(...rows.filter(exact));
						const last = rows.at(-1);
						if (visible.length > limit || rows.length <= limit || !last) break;
						// Out of reads: what was found is the answer. No cursor is
						// given for where the reading stopped, since that names an
						// entry this reader was not shown.
						if (reads >= LIST_READS_MAX) break;
						before = last.orderKey;
					}
					const page = visible.slice(0, limit);
					// The cursor names the last entry this reader was given, and
					// nothing they were not.
					const last = page.at(-1);
					return ctx.json({
						entries: page.map((row) =>
							entryFor(scope.reader, row, options.privacy),
						),
						nextCursor:
							visible.length > limit && last ? cursorOf(last.orderKey) : null,
					});
				},
			),
			/**
			 * Deletes the entries older than `retentionDays` and answers how
			 * many. The only deletion the plugin makes. Server code only, for a
			 * schedule: `auth.api.pruneAuditLog`.
			 */
			pruneAuditLog: createAuthEndpoint.serverOnly(
				{ method: "POST" },
				async (ctx) => {
					if (retentionDays === undefined) return ctx.json({ deleted: 0 });
					const deleted = await ctx.context.adapter.deleteMany({
						model: MODEL,
						where: [
							{
								field: "occurredAt",
								operator: "lt",
								value: new Date(Date.now() - retentionDays * 86_400_000),
							},
						],
					});
					return ctx.json({ deleted });
				},
			),
		},
		schema: mergeSchema(schema, options.schema),
		options,
		$ERROR_CODES: AUDIT_LOG_ERROR_CODES,
	} satisfies EntroAuthPlugin;
};
