import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// The Iris UI checkout next to this repository, as in tsconfig.json, or the
// one `IRIS_UI` names: a worktree of it, to check a change before it is merged.
const iris = process.env.IRIS_UI
	? resolve(process.env.IRIS_UI)
	: resolve(import.meta.dirname, "../../../../irisui");

export default defineConfig({
	root: import.meta.dirname,
	resolve: {
		alias: [
			{ find: /^@\//, replacement: `${iris}/src/` },
			// One copy of React and Motion: the one the blocks themselves load.
			{
				find: /^(react|react-dom|motion)(\/.*)?$/,
				replacement: `${iris}/node_modules/$1$2`,
			},
		],
	},
	ssr: { resolve: { conditions: ["dev-source"] } },
	test: {
		environment: "./environment.ts",
		include: ["*.test.tsx"],
	},
});
