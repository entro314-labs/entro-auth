import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { build: true, incremental: true },
	format: ["esm"],
	entry: { server: "./src/server.ts", client: "./src/client.ts" },
	treeshake: true,
});
