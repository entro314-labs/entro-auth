import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { build: true, incremental: true },
	format: ["esm"],
	entry: { index: "./src/index.ts", kv: "./src/kv.ts" },
	treeshake: true,
});
