import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: ["./src/index.ts", "./src/tools-entry.ts"],
	treeshake: true,
});
