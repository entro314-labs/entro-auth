import type { EntroAuthOptions } from "@entro-auth/core";
import { passkey } from "@entro-auth/passkey";
import {
	admin,
	jwt,
	organization,
	twoFactor,
	username,
} from "entro-auth/plugins";

/** The options the committed schemas in `./generated` were generated from. */
export const typedOptions = {
	user: {
		modelName: "members" as const,
		fields: { email: "emailAddress" as const },
		additionalFields: {
			plan: { type: ["free", "paid"], defaultValue: "free" },
			tags: { type: "string[]", required: false, defaultValue: ["a"] },
			scores: { type: "number[]", required: false },
			settings: { type: "json", required: false },
			visits: { type: "number", bigint: true, required: false },
			company: { type: "string" },
			joinedAt: { type: "date", defaultValue: () => new Date(0) },
		},
	},
	session: {
		additionalFields: { device: { type: "string", required: false } },
	},
	rateLimit: { storage: "database" },
	plugins: [
		twoFactor(),
		username(),
		admin(),
		jwt(),
		organization({
			teams: { enabled: true },
			dynamicAccessControl: { enabled: true },
		}),
		passkey(),
	],
} satisfies EntroAuthOptions;

export const serialOptions = {
	...typedOptions,
	plugins: [],
	advanced: { database: { generateId: "serial" } },
} satisfies EntroAuthOptions;
