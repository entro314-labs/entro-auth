import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";

export const schema = {
	outboxEvent: {
		fields: {
			// Which handler the event is for.
			topic: { type: "string", required: true },
			// What a handler deduplicates by; unique, so the same event recorded
			// twice is one row.
			key: { type: "string", required: true, unique: true },
			// JSON. Ids, not copies of rows: a handler reads the current state.
			payload: { type: "string", required: true },
			// "pending", "delivered", or "failed" once the attempts ran out.
			status: {
				type: "string",
				required: true,
				defaultValue: "pending",
				index: true,
			},
			// Raised by each claim, which is what makes a claim exclusive.
			attempts: { type: "number", required: true, defaultValue: 0 },
			// Not before this time: now for a new event, later after a claim.
			nextAttemptAt: { type: "date", required: true, index: true },
			lastError: { type: "string", required: false },
			deliveredAt: { type: "date", required: false },
			createdAt: { type: "date", required: true },
		},
	},
} satisfies EntroAuthPluginDBSchema;

export type OutboxStatus = "pending" | "delivered" | "failed";

export type OutboxRow = {
	id: string;
	topic: string;
	key: string;
	payload: string;
	status: OutboxStatus;
	attempts: number;
	nextAttemptAt: Date;
	lastError?: string | null | undefined;
	deliveredAt?: Date | null | undefined;
	createdAt: Date;
};
