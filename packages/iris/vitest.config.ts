import { configDefaults, defineProject } from "vitest/config";

export default defineProject({
	test: {
		clearMocks: true,
		restoreMocks: true,
		// The seam checks need an Iris UI checkout: `pnpm check:seam`.
		exclude: [...configDefaults.exclude, "seam/**"],
	},
});
