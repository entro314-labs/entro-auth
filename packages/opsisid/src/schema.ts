import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";

export const schema = {
	opsisidVerification: {
		fields: {
			userId: {
				type: "string",
				required: true,
				references: { model: "user", field: "id", onDelete: "cascade" },
				index: true,
			},
			// OpsisID's session ID: one row per verification.
			sessionId: {
				type: "string",
				required: true,
				unique: true,
			},
			purpose: {
				type: "string",
				required: true,
			},
			country: {
				type: "string",
				required: true,
			},
			// "open", "review", "decided" or "closed", as OpsisID reports it.
			status: {
				type: "string",
				required: true,
			},
			// "approved" or "rejected" once decided.
			outcome: {
				type: "string",
				required: false,
			},
			// For graded purposes: the level reached, its name and when it lapses.
			level: {
				type: "number",
				required: false,
			},
			levelName: {
				type: "string",
				required: false,
			},
			validUntil: {
				type: "date",
				required: false,
			},
			createdAt: {
				type: "date",
				required: true,
			},
			updatedAt: {
				type: "date",
				required: true,
			},
		},
	},
} satisfies EntroAuthPluginDBSchema;

export type OpsisIDStatus = "open" | "review" | "decided" | "closed";

export interface OpsisIDVerification {
	id: string;
	userId: string;
	sessionId: string;
	purpose: string;
	country: string;
	status: OpsisIDStatus;
	outcome?: string | null | undefined;
	level?: number | null | undefined;
	levelName?: string | null | undefined;
	validUntil?: Date | null | undefined;
	createdAt: Date;
	updatedAt: Date;
}
