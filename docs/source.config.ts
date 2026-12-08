import { defineConfig } from "fumadocs-mdx/config";
import {
	createFileSystemGeneratorCache,
	createGenerator,
	remarkAutoTypeTable,
} from "fumadocs-typescript";
import { irisCodeTheme } from "./lib/shiki-theme";

const generator = createGenerator({
	cache: createFileSystemGeneratorCache(".next/fumadocs-typescript"),
});

/** MDX options of every collection; the collections themselves are defined in `lib/source.ts`. */
export default defineConfig({
	mdxOptions: {
		remarkNpmOptions: {
			persist: {
				id: "persist-install",
			},
		},
		remarkPlugins: [[remarkAutoTypeTable, { generator }]],
		rehypeCodeOptions: {
			themes: { light: irisCodeTheme, dark: irisCodeTheme },
		},
	},
});
