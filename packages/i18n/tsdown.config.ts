import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: ["./src/index.ts", "./src/client.ts", "./src/locales/index.ts"],
	treeshake: true,
});
