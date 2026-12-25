// The suite under Bun (`pnpm test:bun`): the default configuration, and a check in every test
// process that it is Bun's. The default `vitest run` is Node's and does not read this file.
import { defineConfig, mergeConfig } from "vitest/config";
import config from "./vitest.config";

export default mergeConfig(
	config,
	defineConfig({ test: { setupFiles: ["./test/support/require-bun.ts"] } }),
);
