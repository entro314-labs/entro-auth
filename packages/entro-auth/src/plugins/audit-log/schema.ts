import type { EntroAuthPluginDBSchema } from "@entro-auth/core/db";
import type { AccountEventType } from "../account-events/catalogue";

export const schema = {
	auditLog: {
		fields: {
			type: { type: "string", required: true, index: true },
			occurredAt: { type: "date", required: true, index: true },
			// The order entries are listed in: the time, then a random part, in
			// one fixed shape (`2026-12-21T10:00:00.000Z~` and 32 hex digits) that
			// sorts the same under any collation. Entries that share a millisecond
			// still have one order, and a cursor names a place in it.
			orderKey: { type: "string", required: true, index: true },
			// What the entry is about.
			userId: { type: "string", required: false, index: true },
			organizationId: { type: "string", required: false, index: true },
			// Who acted: the signed-in user, or the subject on their own
			// sign-up, sign-in, email link or reset.
			actorId: { type: "string", required: false },
			// The administrator impersonating the actor (admin plugin).
			impersonatorId: { type: "string", required: false },
			// The agent the request was authenticated as (agent-auth plugin).
			agentId: { type: "string", required: false },
			ipAddress: { type: "string", required: false },
			userAgent: { type: "string", required: false },
			// JSON: the event's flat metadata. Never a secret.
			payload: { type: "string", required: true },
		},
	},
} satisfies EntroAuthPluginDBSchema;

export type AuditLogEntryType = AccountEventType;

/** One row as the table holds it. */
export type AuditLogRow = {
	id: string;
	type: AuditLogEntryType;
	occurredAt: Date;
	orderKey: string;
	userId?: string | null | undefined;
	organizationId?: string | null | undefined;
	actorId?: string | null | undefined;
	impersonatorId?: string | null | undefined;
	agentId?: string | null | undefined;
	ipAddress?: string | null | undefined;
	userAgent?: string | null | undefined;
	payload: string;
};
