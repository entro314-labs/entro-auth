import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const iris = resolve(
	process.env.IRIS_UI_DIR ?? resolve(import.meta.dirname, "../../../../irisui"),
);
if (!existsSync(resolve(iris, "src/registry/blocks/sign-in/sign-in.tsx"))) {
	throw new Error(
		`No Iris UI checkout at ${iris}. Set IRIS_UI_DIR to one with its dependencies installed.`,
	);
}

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
		environment: "happy-dom",
		include: ["*.test.tsx"],
	},
});
