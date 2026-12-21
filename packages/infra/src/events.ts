import * as z from "zod";
import type { InfraOptions } from "./client";
import { infraRequest } from "./client";

/** The event types `dash()` sends. */
export type InfraEventType =
	| "user.signed_up"
	| "user.signed_in"
	| "user.sign_in_failed"
	| "user.signed_out"
	| "user.updated"
	| "user.deleted"
	| "user.email_verified"
	| "user.password_reset_requested"
	| "user.password_changed"
	| "session.revoked"
	| "organization.created"
	| "organization.member_added"
	| "organization.member_removed";

/** A flat object of at most 20 keys, as the service stores it. */
export type InfraEventMetadata = Record<
	string,
	string | number | boolean | null
>;

/** One event as `dash()` sends it to `POST /infra/v1/events`. */
export interface InfraEvent {
	/** Random, so that sending the same event again is ignored. */
	id: string;
	type: InfraEventType;
	/** ISO 8601. */
	occurredAt: string;
	user?: { id?: string; email?: string; name?: string } | undefined;
	sessionId?: string | undefined;
	organizationId?: string | undefined;
	ip?: string | undefined;
	userAgent?: string | undefined;
	/** ISO 3166-1 alpha-2. */
	country?: string | undefined;
	/** The service reads a missing value as `true`. */
	success?: boolean | undefined;
	metadata?: InfraEventMetadata | undefined;
}

/** One event as `getAuditLogs` returns it. */
export interface AuditLogEvent {
	id: string;
	/** One of {@link InfraEventType}, or a type another client recorded. */
	type: string;
	occurredAt: string;
	/** When the service stored it. */
	receivedAt: string;
	user: {
		id: string | null;
		email: string | null;
		name: string | null;
	} | null;
	sessionId: string | null;
	organizationId: string | null;
	ip: string | null;
	userAgent: string | null;
	country: string | null;
	success: boolean;
	metadata: InfraEventMetadata;
}

/** The filters of `GET /infra/v1/events`. */
export interface AuditLogQuery {
	type?: InfraEventType | (string & {}) | undefined;
	userId?: string | undefined;
	from?: Date | string | undefined;
	to?: Date | string | undefined;
	/**
	 * 1 to 200.
	 * @default 50
	 */
	limit?: number | undefined;
	/** The `nextCursor` of the page before. */
	cursor?: string | undefined;
}

/** One page of events, newest first. */
export interface AuditLogPage {
	data: AuditLogEvent[];
	/** Pass it as `cursor` for the next page; `null` on the last one. */
	nextCursor: string | null;
}

const optionalString = z
	.string()
	.nullish()
	.transform((value) => value ?? null);

const auditLogEventSchema: z.ZodType<AuditLogEvent> = z.object({
	id: z.string(),
	type: z.string(),
	occurredAt: z.string(),
	receivedAt: z.string(),
	user: z
		.object({ id: optionalString, email: optionalString, name: optionalString })
		.nullish()
		.transform((value) => value ?? null),
	sessionId: optionalString,
	organizationId: optionalString,
	ip: optionalString,
	userAgent: optionalString,
	country: optionalString,
	success: z
		.boolean()
		.nullish()
		.transform((value) => value ?? true),
	metadata: z
		.record(
			z.string(),
			z.union([z.string(), z.number(), z.boolean(), z.null()]),
		)
		.nullish()
		.transform((value) => value ?? {}),
});

const auditLogPageSchema: z.ZodType<AuditLogPage> = z.object({
	data: z.array(auditLogEventSchema),
	nextCursor: z.string().nullable(),
});

const acceptedSchema = z.object({ accepted: z.number() });

/** The most events one request may carry. */
const MAX_EVENTS_PER_REQUEST = 100;

/**
 * Records events, 100 to a request. Resolves how many were new. `endpoint`
 * is where the app's auth handler is served, which the service sends
 * commands to.
 */
export async function postEvents(
	events: InfraEvent[],
	options: InfraOptions | undefined,
	endpoint?: string | undefined,
): Promise<number> {
	let accepted = 0;
	for (let start = 0; start < events.length; start += MAX_EVENTS_PER_REQUEST) {
		const answer = await infraRequest(options, {
			method: "POST",
			path: "/infra/v1/events",
			body: {
				events: events.slice(start, start + MAX_EVENTS_PER_REQUEST),
				endpoint,
			},
			schema: acceptedSchema,
		});
		accepted += answer.accepted;
	}
	return accepted;
}

/**
 * Reads the events `dash()` recorded, newest first, one page at a time.
 *
 * It runs on the server: it sends the connected app's key, which must never
 * reach a browser. Rejects with an {@link InfraError} when the service
 * refuses or cannot be reached.
 *
 * @example
 * ```ts
 * import { getAuditLogs } from "@entro-auth/infra";
 *
 * const page = await getAuditLogs({ userId: session.user.id, limit: 20 });
 * for (const event of page.data) {
 *   console.log(event.occurredAt, event.type, event.ip);
 * }
 * if (page.nextCursor) {
 *   const next = await getAuditLogs({ userId: session.user.id, cursor: page.nextCursor });
 * }
 * ```
 */
export function getAuditLogs(
	query: AuditLogQuery = {},
	options?: InfraOptions | undefined,
): Promise<AuditLogPage> {
	const search = new URLSearchParams();
	const date = (value: Date | string) =>
		typeof value === "string" ? value : value.toISOString();
	if (query.type) search.set("type", query.type);
	if (query.userId) search.set("userId", query.userId);
	if (query.from) search.set("from", date(query.from));
	if (query.to) search.set("to", date(query.to));
	if (query.limit !== undefined) search.set("limit", String(query.limit));
	if (query.cursor) search.set("cursor", query.cursor);
	return infraRequest(options, {
		method: "GET",
		path: "/infra/v1/events",
		query: search,
		schema: auditLogPageSchema,
	});
}
