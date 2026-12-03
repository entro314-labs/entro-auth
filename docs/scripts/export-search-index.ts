/**
 * Writes the docs search index into the Cloudflare static assets after `vite build`.
 *
 * The index (every page's structured text) takes seconds of CPU to build, so the Worker must not build it per
 * request. This starts the built Worker locally with `vite preview`, fetches /search-index.json once, and saves
 * the response as /_next/static/search-index.json, a path Cloudflare serves as a plain file.
 */
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const port = 4329;
// Under /_next/static/, which Cloudflare serves from the assets without running the Worker.
const target = join(
	import.meta.dirname,
	"..",
	".cloudflare/output/v1/workers/default/assets/_next/static/search-index.json",
);

const preview = spawn(
	"pnpm",
	["exec", "vite", "preview", "--port", String(port), "--strictPort"],
	{
		cwd: join(import.meta.dirname, ".."),
		stdio: "ignore",
	},
);

async function fetchIndex(): Promise<string> {
	const deadline = Date.now() + 120_000;
	let lastError: unknown;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(
				`http://localhost:${port}/search-index.json`,
			);
			if (response.ok) return await response.text();
			lastError = new Error(`/search-index.json answered ${response.status}`);
		} catch (error) {
			lastError = error;
		}
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}
	throw new Error(
		"The preview server did not serve /search-index.json within 2 minutes",
		{ cause: lastError },
	);
}

try {
	const body = await fetchIndex();
	JSON.parse(body);
	await mkdir(dirname(target), { recursive: true });
	await writeFile(target, body);
	console.log(`Wrote ${target} (${(body.length / 1024 / 1024).toFixed(1)} MB)`);
} finally {
	preview.kill();
}
