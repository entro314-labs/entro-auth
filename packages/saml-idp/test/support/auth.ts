import { entroAuth } from "entro-auth";
import { memoryAdapter } from "entro-auth/adapters/memory";
import { samlIdp } from "../../src/index";
import { baseOptions } from "./config";
import type { TestSamlOptions } from "./config";

export const BASE_URL = "https://auth.test";
export const AUTH_BASE = `${BASE_URL}/api/auth`;

/** A Entro Auth instance with the plugin, backed by the in-memory adapter. */
export function createTestAuth(overrides: TestSamlOptions = {}) {
	const db = { user: [], session: [], account: [], verification: [] };
	const auth = entroAuth({
		baseURL: BASE_URL,
		secret: "test-secret-that-is-at-least-32-characters-long",
		database: memoryAdapter(db),
		emailAndPassword: { enabled: true },
		plugins: [samlIdp(baseOptions(overrides))],
	});
	return { auth, db };
}
