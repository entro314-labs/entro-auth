import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";

export const schema = {
	userEmail: {
		fields: {
			userId: {
				type: "string",
				required: true,
				references: { model: "user", field: "id", onDelete: "cascade" },
				index: true,
			},
			// Lower case. Unique: an address is one account's extra at most.
			email: { type: "string", required: true, unique: true },
			// When its code came back. Only proven addresses are stored.
			createdAt: { type: "date", required: true },
		},
	},
} satisfies EntroAuthPluginDBSchema;

export type UserEmail = {
	id: string;
	userId: string;
	email: string;
	createdAt: Date;
};
