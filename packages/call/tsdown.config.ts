import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: {
		index: "./src/index.ts",
		client: "./src/client.ts",
		error: "./src/error.ts",
		node: "./src/adapters/node/index.ts",
	},
	unbundle: true,
	treeshake: true,
});
