import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";

export const schema = {
	waitlist: {
		fields: {
			// One entry an address: someone who asked twice, or was invited
			// after asking, is still one entry.
			email: {
				type: "string",
				required: true,
				unique: true,
			},
			// "waiting", "invited" or "accepted"
			status: {
				type: "string",
				required: true,
				defaultValue: "waiting",
			},
			// The hash of the invitation's token while the entry is invited.
			token: {
				type: "string",
				required: false,
				returned: false,
				index: true,
			},
			// When the invitation stops being good.
			expiresAt: {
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

export type WaitlistStatus = "waiting" | "invited" | "accepted";

export type WaitlistEntry = {
	id: string;
	email: string;
	status: WaitlistStatus;
	token?: string | null | undefined;
	expiresAt?: Date | null | undefined;
	createdAt: Date;
	updatedAt: Date;
};
