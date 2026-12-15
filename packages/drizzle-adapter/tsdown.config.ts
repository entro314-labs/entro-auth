import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: [
		"./src/index.ts",
		"./src/generate-drizzle-schema.ts",
		"./src/build-drizzle-schema.ts",
	],
	treeshake: true,
});
