import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";

export const schema = {
	user: {
		fields: {
			isAnonymous: {
				type: "boolean",
				required: false,
				input: false,
				defaultValue: false,
			},
		},
	},
} satisfies EntroAuthPluginDBSchema;
