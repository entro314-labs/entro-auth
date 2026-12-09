import { cloudflare } from "@cloudflare/vite-plugin";
import { staticAssetsAdapter } from "@vinext/cloudflare/cache/static-assets-adapter";
import { fumadocsMdx } from "fumadocs-mdx/vite";
import vinext from "vinext";
import { defineConfig } from "vite";

/**
 * The site runs on Cloudflare Workers through vinext. Every static route is prerendered and served as a
 * static asset, so the Worker only runs for API routes (search index, share images, llms.txt, contact form).
 * `build:vinext` then saves the responses that need docs page content (scripts/export-build-output.ts) and
 * removes the docs page modules, which only prerendering uses, from the Worker (scripts/prune-worker-bundle.ts).
 * `deploy:vinext` uploads that output with `cf deploy --prebuilt`: `vinext-cloudflare deploy --skip-build` would
 * prerender again, against the Worker without the docs page modules.
 */
export default defineConfig({
	plugins: [
		// Compiles the content collections before vinext's React Server Components pass sees them.
		fumadocsMdx(),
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
