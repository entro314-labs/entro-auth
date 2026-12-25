// The suite inside workerd, the Cloudflare Workers runtime (`pnpm test:workers`). The default
// `vitest run` is Node's and does not read this file.
import { fileURLToPath } from "node:url";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [
		cloudflareTest({
			miniflare: {
				compatibilityDate: "2026-12-17",
				compatibilityFlags: ["nodejs_compat"],
				// Every host a test makes opens a database of its own; each file starts with all of them empty.
				d1Databases: Object.fromEntries(
					Array.from({ length: 100 }, (_, i) => [`DB${i}`, `db-${i}`]),
				),
			},
		}),
	],
	resolve: {
		alias: {
			"node:sqlite": fileURLToPath(
				new URL("test/support/workers/sqlite.ts", import.meta.url),
			),
		},
	},
	test: {
		clearMocks: true,
		restoreMocks: true,
		// Twice Node's: D1 answers more slowly, and some tests make thousands of queries.
		testTimeout: 60_000,
		exclude: [
			...configDefaults.exclude,
			// The receiver is a node:http server on a local port, which a Worker can't open.
			"test/webhook-http.test.ts",
			// The receiver is @entro-auth/scim, which needs a database with transactions: D1 has none,
			// so it answers 501 to every request.
			"test/interop/entro-auth-scim.test.ts",
		],
	},
});
