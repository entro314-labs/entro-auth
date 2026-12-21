import { fileURLToPath } from "node:url";
import { defineProject } from "vitest/config";

export default defineProject({
	resolve: {
		// package.json "imports" maps #xsd-wasm to the built loaders; tests run
		// from source.
		alias: {
			"#xsd-wasm": fileURLToPath(
				new URL("src/saml/wasm/load.node.ts", import.meta.url),
			),
		},
	},
	test: {
		clearMocks: true,
		restoreMocks: true,
		// The first schema compile per worker takes tens of milliseconds, more
		// under load.
		testTimeout: 60_000,
		globalSetup: ["./test/support/global-setup.ts"],
	},
});
