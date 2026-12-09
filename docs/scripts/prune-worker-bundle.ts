/**
 * Removes the docs page modules from the Worker bundle once the build no longer needs them. The last step of
 * `build:vinext`.
 *
 * The docs collection imports each page's compiled MDX lazily, so each page is its own module: 600-odd modules, most
 * of the Worker's size, more than Cloudflare's limit once the docs were in three languages. The build needs them to
 * prerender every docs page and for scripts/export-build-output.ts. After that the Worker serves docs pages from
 * their prerendered copies and their Markdown from the build output (lib/build-output.ts), so nothing it runs
 * imports a page module. Each one is replaced with a module that throws, so a route that still imports one fails
 * with this explanation instead of a missing-module error.
 *
 * Nothing may prerender after this step: `deploy:vinext` uploads the output with `cf deploy --prebuilt`, because
 * `vinext-cloudflare deploy --skip-build` prerenders again.
 */
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

const docsRoot = join(import.meta.dirname, "..");
const chunkDirectory = join(
	docsRoot,
	".cloudflare/output/v1/workers/default/bundle/_next/static",
);
const contentDirectory = join(docsRoot, "content/docs");

/** An entry of the docs collection's import map as the bundler writes it: "./plugins/jwt.mdx":()=>import(`./jwt-B5hIw2Ja.js`) */
const importEntryPattern =
	/"\.\/([^"]+\.mdx)":\(\)=>import\(`\.\/([^`]+\.js)`\)/g;

const stub = `throw new Error(${JSON.stringify(
	"This docs page module is not in the deployed Worker (docs/scripts/prune-worker-bundle.ts). Docs pages are served from their prerendered copies and their Markdown from the build output (docs/lib/build-output.ts).",
)});\n`;

const mib = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;

const pageFiles = (await readdir(contentDirectory, { recursive: true })).filter(
	(file) => file.endsWith(".mdx"),
);

const chunkFiles = (await readdir(chunkDirectory)).filter((file) =>
	file.endsWith(".js"),
);
const sources = new Map<string, string>();
for (const file of chunkFiles) {
	sources.set(file, await readFile(join(chunkDirectory, file), "utf-8"));
}

/** Page module file name to the content file it was compiled from. */
const pageModules = new Map<string, string>();
const importMapFiles = new Set<string>();
for (const [file, source] of sources) {
	for (const [, page, module] of source.matchAll(importEntryPattern)) {
		pageModules.set(module, page);
		importMapFiles.add(file);
	}
}

if (pageModules.size !== pageFiles.length) {
	throw new Error(
		`Found ${pageModules.size} docs page modules in ${chunkDirectory}, but content/docs has ${pageFiles.length} pages. The bundle layout changed; update the import map pattern in this script.`,
	);
}

// A page module is only safe to remove if the import map is the one place that loads it.
for (const [file, source] of sources) {
	if (importMapFiles.has(file)) continue;
	for (const module of pageModules.keys()) {
		if (module !== file && source.includes(module)) {
			throw new Error(
				`${file} refers to the docs page module ${module}, so it cannot be removed`,
			);
		}
	}
}

let removedBytes = 0;
for (const module of pageModules.keys()) {
	const path = join(chunkDirectory, module);
	removedBytes += (await stat(path)).size - stub.length;
	await writeFile(path, stub);
}
console.log(
	`Removed ${pageModules.size} docs page modules (${mib(removedBytes)}) from the Worker bundle`,
);
