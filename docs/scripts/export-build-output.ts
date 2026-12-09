/**
 * Saves into the Cloudflare static assets, after `vite build`, the responses the deployed Worker serves without
 * computing them:
 *
 * - The docs search indexes. They take seconds of CPU to build, so the Worker must not build them per request.
 *   /search-index.json (one index per language) is saved as /_next/static/search-index.<lang>.json, a path Cloudflare
 *   serves as a plain file. The search dialog fetches the file of the page's language.
 * - The Markdown of every prerendered docs page (`/docs/<page>.md`, `/<lang>/docs/<page>.md`) and, when Ask AI is on,
 *   its search entries (/api/docs/chat/search-index.json). They need the docs page modules, which
 *   scripts/prune-worker-bundle.ts then removes from the Worker. Each is saved under /_build-output/<its path>, where
 *   lib/build-output.ts reads it through the ASSETS binding.
 *
 * It starts the built Worker locally with `vite preview` and fetches each response once.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import * as z from "zod";
import { buildOutputPrefix } from "../lib/build-output.ts";
import { i18n, splitLangPath } from "../lib/i18n.ts";

const port = 4329;
const origin = `http://localhost:${port}`;
const docsRoot = join(import.meta.dirname, "..");
const assetsDirectory = join(
	docsRoot,
	".cloudflare/output/v1/workers/default/assets",
);
// Under /_next/static/, which Cloudflare serves from the assets without running the Worker.
const searchIndexDirectory = join(assetsDirectory, "_next/static");
/** Parallel Markdown requests to the preview server. */
const concurrency = 8;

/** The export of an i18n search server: each language's own index under its code. */
const exportSchema = z.object({
	type: z.literal("i18n"),
	data: z.record(z.string(), z.unknown()),
});

/** The part of vinext's prerender manifest (dist/server/vinext-prerender.json) that lists the rendered pages. */
const prerenderManifestSchema = z.object({
	routes: z.array(
		z.object({ status: z.string(), path: z.string().optional() }),
	),
});

const preview = spawn(
	"pnpm",
	["exec", "vite", "preview", "--port", String(port), "--strictPort"],
	{ cwd: docsRoot, stdio: "ignore" },
);

async function waitForPreview(): Promise<void> {
	const deadline = Date.now() + 120_000;
	let lastError: unknown;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(`${origin}/llms.txt`);
			await response.body?.cancel();
			if (response.ok) return;
			lastError = new Error(`/llms.txt answered ${response.status}`);
		} catch (error) {
			lastError = error;
		}
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}
	throw new Error("The preview server did not start within 2 minutes", {
		cause: lastError,
	});
}

async function fetchText(path: string): Promise<string> {
	const response = await fetch(`${origin}${path}`);
	if (!response.ok) {
		throw new Error(`${path} answered ${response.status}`);
	}
	return response.text();
}

async function saveBuildOutput(path: string, body: string): Promise<void> {
	const target = join(assetsDirectory, buildOutputPrefix, path);
	await mkdir(dirname(target), { recursive: true });
	await writeFile(target, body);
}

async function exportSearchIndexes(): Promise<void> {
	const exported = exportSchema.parse(
		JSON.parse(await fetchText("/search-index.json")),
	);
	await mkdir(searchIndexDirectory, { recursive: true });
	for (const lang of i18n.languages) {
		const index = exported.data[lang];
		if (index === undefined)
			throw new Error(`The search export has no index for "${lang}"`);
		const body = JSON.stringify(index);
		const target = join(searchIndexDirectory, `search-index.${lang}.json`);
		await writeFile(target, body);
		console.log(
			`Wrote ${target} (${(body.length / 1024 / 1024).toFixed(1)} MB)`,
		);
	}
}

/** The Markdown twin of every docs page the build prerendered, in every language. */
async function exportDocsMarkdown(): Promise<void> {
	const manifest = prerenderManifestSchema.parse(
		JSON.parse(
			await readFile(
				join(docsRoot, "dist/server/vinext-prerender.json"),
				"utf-8",
			),
		),
	);
	const markdownPaths = manifest.routes.flatMap(({ status, path }) =>
		status === "rendered" &&
		path !== undefined &&
		splitLangPath(path).path.startsWith("/docs/")
			? [`${path}.md`]
			: [],
	);
	if (markdownPaths.length === 0) {
		throw new Error("The prerender manifest lists no docs pages");
	}

	let bytes = 0;
	const pending = [...markdownPaths];
	await Promise.all(
		Array.from({ length: concurrency }, async () => {
			for (let path = pending.pop(); path; path = pending.pop()) {
				const body = await fetchText(path);
				bytes += body.length;
				await saveBuildOutput(path, body);
			}
		}),
	);
	console.log(
		`Wrote the Markdown of ${markdownPaths.length} docs pages to ${join(assetsDirectory, buildOutputPrefix)} (${(bytes / 1024 / 1024).toFixed(1)} MB)`,
	);
}

/** Ask AI's search entries; the route does not exist (404) while Ask AI is off. */
async function exportChatSearchIndex(): Promise<void> {
	const path = "/api/docs/chat/search-index.json";
	const response = await fetch(`${origin}${path}`);
	if (response.status === 404) {
		await response.body?.cancel();
		console.log(`Ask AI is off: no ${path} to save`);
		return;
	}
	if (!response.ok) throw new Error(`${path} answered ${response.status}`);
	const body = await response.text();
	await saveBuildOutput(path, body);
	console.log(`Wrote ${path} (${(body.length / 1024 / 1024).toFixed(1)} MB)`);
}

try {
	await waitForPreview();
	await exportSearchIndexes();
	await exportDocsMarkdown();
	await exportChatSearchIndex();
} finally {
	preview.kill();
}
