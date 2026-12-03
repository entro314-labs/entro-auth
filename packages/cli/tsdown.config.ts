import { defineConfig } from "tsdown";

export default defineConfig([
	{
		dts: { tsc: { build: true } },
		format: ["esm"],
		entry: ["./src/api.ts"],
	},
	{
		format: ["esm"],
		entry: ["./src/index.ts"],
	},
]);
