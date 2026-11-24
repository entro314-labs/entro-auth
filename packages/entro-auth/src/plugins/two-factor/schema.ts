import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";

export const schema = {
	user: {
		fields: {
			twoFactorEnabled: {
				type: "boolean",
				required: false,
				defaultValue: false,
				input: false,
			},
			// Held by the request that is changing the account's two-factor,
			// and empty otherwise: see `withTwoFactorClaim`.
			twoFactorClaim: {
				type: "string",
				required: false,
				input: false,
				returned: false,
			},
		},
	},
	twoFactor: {
		fields: {
			secret: {
				type: "string",
				required: true,
				returned: false,
				index: true,
			},
			backupCodes: {
				type: "string",
				required: true,
				returned: false,
			},
			userId: {
				type: "string",
				required: true,
				returned: false,
				references: {
					model: "user",
					field: "id",
				},
			},
			verified: {
				type: "boolean",
				required: false,
				// defaults to true so existing rows are treated as verified during migration.
				// new rows from enableTwoFactor explicitly set this to false.
				defaultValue: true,
				input: false,
			},
			failedVerificationCount: {
				type: "number",
				required: false,
				defaultValue: 0,
				input: false,
				returned: false,
			},
			lockedUntil: {
				type: "date",
				required: false,
				input: false,
				returned: false,
			},
		},
		// One row an account: of two calls that start a setup at the same moment
		// the database refuses the second. Declared on the table, with a name of
		// its own, so that a migration adds it to a database created before it,
		// beside the plain index on `userId` such a database has.
		indexes: [
			{ name: "twoFactor_userId_unique", fields: ["userId"], unique: true },
		],
	},
} satisfies EntroAuthPluginDBSchema;
