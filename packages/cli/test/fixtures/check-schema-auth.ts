import { DatabaseSync } from "node:sqlite";
import { entroAuth } from "@entro314labs/entro-auth";

export const auth = entroAuth({
	baseURL: "https://auth.example.com",
	database: new DatabaseSync(":memory:"),
	secret: "check-schema-test-secret-at-least-32-characters",
	logger: { disabled: true },
	advanced: {
		database: {
			validateSchema: false,
		},
	},
});
