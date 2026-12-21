import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = decodeURIComponent(new URL(".", import.meta.url).pathname);

/**
 * The directory's web front end. Built to web/dist, which the Worker serves
 * as static assets (wrangler.jsonc `assets`). In development, /api and
 * /healthz go to a local `wrangler dev` on port 8787.
 */
export default defineConfig({
	root,
	plugins: [react()],
	build: {
		outDir: "dist",
		emptyOutDir: true,
		assetsInlineLimit: 0,
	},
	server: {
		proxy: {
			"/api": "http://localhost:8787",
			"/healthz": "http://localhost:8787",
		},
	},
});
