import { defineConfig } from "tsdown";

export default defineConfig({
	dts: { tsc: { build: true, incremental: true } },
	format: ["esm"],
	entry: ["./src/index.ts", "./src/client.ts", "./src/plugins/index.ts"],
	deps: {
		neverBundle: ["@entro-auth/call", "@entro-auth/fetch", "react-native"],
	},
	platform: "neutral",
	treeshake: true,
});
