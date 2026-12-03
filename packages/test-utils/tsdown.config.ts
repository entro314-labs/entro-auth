import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: {
		adapter: "./src/adapter/index.ts",
	},
	unbundle: true,
	outDir: "./dist",
	clean: true,
});
