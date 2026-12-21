import type { EntroAuthPluginDBSchema } from "@entro-auth/core/db";
import type { AccountEventType } from "../account-events/catalogue";

export const schema = {
	auditLog: {
		fields: {
			// The place in the chain, from 1. Unique: two writers that read the
			// same last entry cannot both take the next place, so one tries again.
			sequence: { type: "number", required: true, unique: true },
			type: { type: "string", required: true, index: true },
			occurredAt: { type: "date", required: true, index: true },
			// The signed-in user of the request that caused it.
			actorId: { type: "string", required: false, index: true },
			// The administrator impersonating the actor (admin plugin).
			impersonatorId: { type: "string", required: false },
			// The agent the request was authenticated as (agent-auth plugin).
			agentId: { type: "string", required: false },
			// What the entry is about.
			userId: { type: "string", required: false, index: true },
			organizationId: { type: "string", required: false, index: true },
			sessionId: { type: "string", required: false },
			ipAddress: { type: "string", required: false },
			userAgent: { type: "string", required: false },
			// JSON: the event's flat metadata. Never a secret.
			payload: { type: "string", required: true },
			// The hash of the entry before this one; none for the first entry.
			previousHash: { type: "string", required: false },
			// SHA-256, hex, of this entry and `previousHash`.
			hash: { type: "string", required: true },
		},
	},
} satisfies EntroAuthPluginDBSchema;

/** Written when old entries are removed, so the chain can still be checked. */
export const PRUNED_TYPE = "audit_log.pruned";

export type AuditLogEntryType = AccountEventType | typeof PRUNED_TYPE;

/** One row as the table holds it. */
export type AuditLogRow = {
	id: string;
	sequence: number;
	type: AuditLogEntryType;
	occurredAt: Date;
	actorId?: string | null | undefined;
	impersonatorId?: string | null | undefined;
	agentId?: string | null | undefined;
	userId?: string | null | undefined;
	organizationId?: string | null | undefined;
	sessionId?: string | null | undefined;
	ipAddress?: string | null | undefined;
	userAgent?: string | null | undefined;
	payload: string;
	previousHash?: string | null | undefined;
	hash: string;
};
