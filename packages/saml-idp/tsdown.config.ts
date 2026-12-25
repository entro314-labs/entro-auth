import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: {
		index: "./src/index.ts",
		client: "./src/client.ts",
		tools: "./src/tools.ts",
		// The two loaders of the schema validator's WebAssembly module. They keep
		// their depth under dist/ so that "../../../wasm/xsd.wasm" names the
		// package's wasm/ directory from the build as it does from the source.
		"saml/wasm/load.node": "./src/saml/wasm/load.node.ts",
		"saml/wasm/load.workerd": "./src/saml/wasm/load.workerd.ts",
	},
	deps: {
		neverBundle: ["#xsd-wasm", /\.wasm$/],
	},
	treeshake: true,
});
