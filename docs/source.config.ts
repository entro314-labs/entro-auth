import { createShikiHighlighter } from "fumadocs-core/highlight/shiki";
import {
	rehypeCodeFromHighlighter,
	transformerTab,
} from "fumadocs-core/mdx-plugins/rehype-code.core";
import { defineConfig } from "fumadocs-mdx/config";
import {
	createFileSystemGeneratorCache,
	createGenerator,
	remarkAutoTypeTable,
} from "fumadocs-typescript";
import type { HighlighterCore, ShikiTransformer } from "shiki";
import {
	bundledLanguages,
	createHighlighter,
	createJavaScriptRegexEngine,
	isSpecialLang,
} from "shiki";
import { irisCodeTheme } from "./lib/shiki-theme";

const generator = createGenerator({
	cache: createFileSystemGeneratorCache(".next/fumadocs-typescript"),
});

let shiki: Promise<HighlighterCore> | undefined;

/** One Shiki instance for every page; it loads the languages and themes the code blocks use. */
function getShiki(): Promise<HighlighterCore> {
	shiki ??= createHighlighter({
		langs: [],
		themes: [],
		engine: createJavaScriptRegexEngine(),
	});
	return shiki;
}

/**
 * Fumadocs highlights code blocks with Highlights by default. The site keeps Shiki, so MDX code blocks share the
 * CSS-variables theme (`--shiki-token-*` in app/globals.css) with `<Code>` (components/docs/highlight.tsx). The
 * options are those of Fumadocs' default `rehypeCode`: both themes with no default colour, its transformers
 * (`transformers`: notations and icons) and `tab="..."` meta.
 */
function highlighter({ transformers }: { transformers: ShikiTransformer[] }) {
	const shiki = createShikiHighlighter(getShiki, {
		themes: { light: irisCodeTheme, dark: irisCodeTheme },
		defaultColor: false,
		transformers: [...transformers, transformerTab()],
	});
	return {
		...shiki,
		// Shiki's highlighter shows code in an unknown language as plain text; a typo in a code fence fails the build.
		async loadLanguage(...langs: string[]) {
			const unknown = langs.filter(
				(lang) => !isSpecialLang(lang) && !(lang in bundledLanguages),
			);
			if (unknown.length > 0)
				throw new Error(
					`Unknown language ${unknown.map((lang) => `"${lang}"`).join(", ")} in a code block.`,
				);
			await shiki.loadLanguage(...langs);
		},
	};
}

/** MDX options of every collection; the collections themselves are defined in `lib/source.ts`. */
export default defineConfig({
	mdxOptions: {
		remarkNpmOptions: {
			persist: {
				id: "persist-install",
			},
		},
		remarkPlugins: [[remarkAutoTypeTable, { generator }]],
		rehypeCodeOptions: false,
		// Code is compiled to HTML, as Fumadocs MDX does with its own highlighter.
		rehypePlugins: [
			[rehypeCodeFromHighlighter, highlighter, { tokens: "html" }],
		],
	},
});
