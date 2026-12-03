import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: ["./src/index.ts", "./src/node-sqlite-dialect.ts"],
	treeshake: true,
});
