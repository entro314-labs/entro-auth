// The suite inside workerd, the Cloudflare Workers runtime (`pnpm test:workers`). The default
// `vitest run` is Node's and does not read this file.
import { builtinModules } from "node:module";
import { fileURLToPath } from "node:url";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
	plugins: [
		cloudflareTest({
			miniflare: {
				compatibilityDate: "2026-12-17",
				compatibilityFlags: ["nodejs_compat"],
				// As wrangler does by default: a .wasm import is a compiled module.
				modulesRules: [{ type: "CompiledWasm", include: ["**/*.wasm"] }],
				// Every host a test makes opens a database of its own; each file starts with all of them empty.
				d1Databases: Object.fromEntries(
					Array.from({ length: 100 }, (_, i) => [`DB${i}`, `db-${i}`]),
				),
			},
		}),
	],
	resolve: {
		alias: {
			// The loader package.json "imports" gives workerd.
			"#xsd-wasm": at("src/saml/wasm/load.workerd.ts"),
			"node:sqlite": at("test/support/workers/sqlite.ts"),
		},
	},
	test: {
		clearMocks: true,
		restoreMocks: true,
		testTimeout: 60_000,
		globalSetup: ["./test/support/global-setup.ts"],
		deps: {
			optimizer: {
				ssr: {
					// The service providers the interoperability tests use are CommonJS, and samlify's
					// `xml` import breaks unless they are bundled first.
					enabled: true,
					include: ["samlify", "samlify/build/src/api", "@node-saml/node-saml"],
					rolldownOptions: {
						platform: "node",
						external: [/^node:/, ...builtinModules],
					},
				},
			},
		},
	},
});
