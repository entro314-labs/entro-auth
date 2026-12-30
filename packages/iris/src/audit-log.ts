import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need } from "./sign-in";

/** A flat value of an entry's payload. */
type AuditLogValue = string | number | boolean | null;

/** One entry as the Iris UI `AuditLog` block draws it. */
export interface AuditLogBlockEntry {
	id: string;
	occurredAt: Date | string;
	type: string;
	actor: "self" | "other" | null;
	actorId?: string;
	actorName?: string;
	impersonatorId?: string;
	agentId?: string;
	user?: { id: string; name?: string };
	organization?: { id: string; name?: string };
	ipAddress?: string;
	userAgent?: string;
	payload?: Record<string, AuditLogValue>;
	truncated?: boolean;
}

/** What the block asks a page for. */
export interface AuditLogBlockQuery {
	type?: string;
	from?: Date;
	to?: Date;
	cursor?: string;
}

/** A kind of event, and how it reads. */
export interface AuditLogEventType {
	value: string;
	label: string;
}

/** The props the block takes from these handlers. */
export interface AuditLogHandlers {
	onLoad: (query: AuditLogBlockQuery) => Promise<{
		entries: AuditLogBlockEntry[];
		nextCursor?: string | null;
	}>;
	eventTypes: AuditLogEventType[];
}

/** One entry as `auditLog.list` answers it. */
interface ListedEntry {
	id: string;
	type: string;
	occurredAt: Date | string;
	actor: "self" | "other" | null;
	actorId: string | null;
	impersonatorId: string | null;
	agentId: string | null;
	userId: string | null;
	organizationId: string | null;
	ipAddress: string | null;
	userAgent: string | null;
	payload: Record<string, AuditLogValue>;
}

/**
 * The part of an Entro Auth client the block needs: `auditLogClient`, and
 * `organizationClient` to name the people of an organization's entries.
 */
export interface AuditLogClient {
	getSession(): Promise<
		ClientResponse<{ user: { id: string; name: string; email: string } }>
	>;
	auditLog?: {
		list(input: {
			query: {
				type?: EventTypeName;
				userId?: string;
				organizationId?: string;
				from?: string;
				to?: string;
				limit?: number;
				cursor?: string;
			};
		}): Promise<
			ClientResponse<{ entries: ListedEntry[]; nextCursor: string | null }>
		>;
	};
	organization?: {
		getFullOrganization(input: { query: { organizationId: string } }): Promise<
			ClientResponse<{
				id: string;
				name: string;
				members: { userId: string; user: { name: string; email: string } }[];
			} | null>
		>;
	};
}

export interface AuditLogOptions {
	/**
	 * Read this organization's entries, as one of its owners or
	 * administrators. Without it, the entries of the person signed in, or
	 * every entry for an administrator of the admin plugin.
	 */
	organizationId?: string;
	/** Read only the entries about this user (an administrator's reading). */
	userId?: string;
	/** Entries a page, 1 to 200. 50 by default. */
	limit?: number;
	/**
	 * Name the people of the entries, where the reader may know them: the
	 * person signed in, and with `organizationId` the organization's members
	 * and its name. Anyone else stays an id. On by default.
	 */
	names?: boolean;
	/** How each event reads. `auditLogEventTypes` by default. */
	eventTypes?: AuditLogEventType[];
}

/** The events the audit log records: its `type` filter takes no other. */
const EVENT_TYPES = [
	"session.created",
	"session.ended",
	"user.signed_up",
	"user.updated",
	"user.email_verified",
	"user.password_changed",
	"two_factor.enabled",
	"two_factor.disabled",
	"user.banned",
	"user.unbanned",
	"user.deleted",
	"organization.member_added",
	"organization.member_removed",
	"organization.member_role_changed",
	"identity.verification_decided",
	"sso.provider_registered",
	"sso.provider_updated",
	"sso.provider_deleted",
	"sso.domain_verified",
] as const;

type EventTypeName = (typeof EVENT_TYPES)[number];

const isEventType = (type: string): type is EventTypeName =>
	(EVENT_TYPES as readonly unknown[]).includes(type);

/** The events the audit log records, as the block's filter offers them. */
export const auditLogEventTypes: AuditLogEventType[] = [
	{ value: "session.created", label: "Signed in" },
	{ value: "session.ended", label: "Signed out" },
	{ value: "user.signed_up", label: "Signed up" },
	{ value: "user.updated", label: "Account changed" },
	{ value: "user.email_verified", label: "Email verified" },
	{ value: "user.password_changed", label: "Password changed" },
	{ value: "two_factor.enabled", label: "Two-factor turned on" },
	{ value: "two_factor.disabled", label: "Two-factor turned off" },
	{ value: "user.banned", label: "Banned" },
	{ value: "user.unbanned", label: "Unbanned" },
	{ value: "user.deleted", label: "Account deleted" },
	{ value: "organization.member_added", label: "Member added" },
	{ value: "organization.member_removed", label: "Member removed" },
	{ value: "organization.member_role_changed", label: "Member role changed" },
	{ value: "identity.verification_decided", label: "Identity check decided" },
	{ value: "sso.provider_registered", label: "SSO connection added" },
	{ value: "sso.provider_updated", label: "SSO connection changed" },
	{ value: "sso.provider_deleted", label: "SSO connection removed" },
	{ value: "sso.domain_verified", label: "SSO domain verified" },
];

/** What the server adds to a payload it had to shorten. */
const TRUNCATED = "truncated";

interface Names {
	people: Map<string, string>;
	organization?: { id: string; name: string };
}

/**
 * An entry as the block draws it. A field the server left out (null) for
 * this reader stays out, and a name is only one the reader may read.
 */
function toBlockEntry(entry: ListedEntry, names: Names): AuditLogBlockEntry {
	const { [TRUNCATED]: truncated, ...payload } = entry.payload;
	const actorName = entry.actorId ? names.people.get(entry.actorId) : undefined;
	const userName = entry.userId ? names.people.get(entry.userId) : undefined;
	const organizationName =
		entry.organizationId && names.organization?.id === entry.organizationId
			? names.organization.name
			: undefined;
	return {
		id: entry.id,
		occurredAt: entry.occurredAt,
		type: entry.type,
		actor: entry.actor,
		...(entry.actorId ? { actorId: entry.actorId } : {}),
		...(actorName ? { actorName } : {}),
		...(entry.impersonatorId ? { impersonatorId: entry.impersonatorId } : {}),
		...(entry.agentId ? { agentId: entry.agentId } : {}),
		...(entry.userId
			? { user: { id: entry.userId, ...(userName ? { name: userName } : {}) } }
			: {}),
		...(entry.organizationId
			? {
					organization: {
						id: entry.organizationId,
						...(organizationName ? { name: organizationName } : {}),
					},
				}
			: {}),
		...(entry.ipAddress ? { ipAddress: entry.ipAddress } : {}),
		...(entry.userAgent ? { userAgent: entry.userAgent } : {}),
		...(Object.keys(payload).length > 0 ? { payload } : {}),
		...(truncated === true ? { truncated: true } : {}),
	};
}

/**
 * The handler and the event names that connect an Iris UI `AuditLog` block
 * to an Entro Auth client with `auditLogClient`. The block reads the log
 * through `onLoad` itself, a page at a time, so there is nothing to load
 * first.
 *
 * Who reads what is decided by the server: the person signed in reads their
 * own entries, an owner or administrator of an organization reads its entries
 * with `organizationId`, and an administrator of the admin plugin reads every
 * entry. What the server leaves out for a reader (an address, who acted) is
 * left out of the entry, never filled in.
 *
 * @example
 * ```tsx
 * <AuditLog {...auditLogHandlers(authClient, { organizationId })} />
 * ```
 */
export function auditLogHandlers(
	client: AuditLogClient,
	options: AuditLogOptions = {},
): AuditLogHandlers {
	const auditLog = need(client.auditLog, "auditLogClient");
	const organization =
		options.organizationId && options.names !== false
			? need(client.organization, "organizationClient")
			: undefined;
	let names: Promise<Names> | undefined;
	/** The names the reader may know, read once and kept for the handlers. */
	async function readNames(): Promise<Names> {
		const people = new Map<string, string>();
		if (options.names === false) return { people };
		const session = unwrap(await client.getSession());
		if (session) people.set(session.user.id, session.user.name);
		if (!organization || !options.organizationId) return { people };
		const full = unwrap(
			await organization.getFullOrganization({
				query: { organizationId: options.organizationId },
			}),
		);
		if (!full) return { people };
		for (const member of full.members) {
			people.set(member.userId, member.user.name);
		}
		return { people, organization: { id: full.id, name: full.name } };
	}
	return {
		eventTypes: options.eventTypes ?? auditLogEventTypes,
		onLoad: async ({ type, from, to, cursor }) => {
			let eventType: EventTypeName | undefined;
			if (type) {
				if (!isEventType(type)) {
					throw new Error(`The audit log records no event of type ${type}`);
				}
				eventType = type;
			}
			const page = unwrap(
				await auditLog.list({
					query: {
						...(eventType ? { type: eventType } : {}),
						...(from ? { from: from.toISOString() } : {}),
						...(to ? { to: to.toISOString() } : {}),
						...(cursor ? { cursor } : {}),
						...(options.organizationId
							? { organizationId: options.organizationId }
							: {}),
						...(options.userId ? { userId: options.userId } : {}),
						...(options.limit ? { limit: options.limit } : {}),
					},
				}),
			);
			// A failed reading of the names is thrown, and read again next time.
			names ??= readNames().catch((error: unknown) => {
				names = undefined;
				throw error;
			});
			const known = await names;
			return {
				entries: (page?.entries ?? []).map((entry) =>
					toBlockEntry(entry, known),
				),
				nextCursor: page?.nextCursor ?? null,
			};
		},
	};
}
