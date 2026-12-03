import { cloudflare } from "@cloudflare/vite-plugin";
import { staticAssetsAdapter } from "@vinext/cloudflare/cache/static-assets-adapter";
import { fumadocsMdx } from "fumadocs-mdx/vite";
import vinext from "vinext";
import { defineConfig } from "vite";

/**
 * The site runs on Cloudflare Workers through vinext. Every static route is prerendered and served as a
 * static asset, so the Worker only runs for API routes (search index, share images, llms.txt, chat).
 */
export default defineConfig({
	plugins: [
		// Compiles the content collections before vinext's React Server Components pass sees them.
		fumadocsMdx({ outDir: ".source" }),
		vinext({
			cache: { cdn: staticAssetsAdapter() },
			prerender: { routes: "*" },
		}),
		cloudflare({
			viteEnvironment: {
				name: "rsc",
				childEnvironments: ["ssr"],
			},
		}),
	],
	resolve: { dedupe: ["react", "react-dom"] },
});
