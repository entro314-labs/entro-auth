/**
 * Writes the docs search indexes into the Cloudflare static assets after `vite build`.
 *
 * The indexes (every page's structured text) take seconds of CPU to build, so the Worker must not build them per
 * request. This starts the built Worker locally with `vite preview`, fetches /search-index.json once (an export of
 * one index per language), and saves each language's index as /_next/static/search-index.<lang>.json, a path
 * Cloudflare serves as a plain file. The search dialog fetches the file of the page's language.
 */
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as z from "zod";
import { i18n } from "../lib/i18n.ts";

const port = 4329;
// Under /_next/static/, which Cloudflare serves from the assets without running the Worker.
const targetDirectory = join(
	import.meta.dirname,
	"..",
	".cloudflare/output/v1/workers/default/assets/_next/static",
);

/** The export of an i18n search server: each language's own index under its code. */
const exportSchema = z.object({
	type: z.literal("i18n"),
	data: z.record(z.string(), z.unknown()),
});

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
	const exported = exportSchema.parse(JSON.parse(await fetchIndex()));
	await mkdir(targetDirectory, { recursive: true });
	for (const lang of i18n.languages) {
		const index = exported.data[lang];
		if (index === undefined)
			throw new Error(`The search export has no index for "${lang}"`);
		const body = JSON.stringify(index);
		const target = join(targetDirectory, `search-index.${lang}.json`);
		await writeFile(target, body);
		console.log(
			`Wrote ${target} (${(body.length / 1024 / 1024).toFixed(1)} MB)`,
		);
	}
} finally {
	preview.kill();
}
