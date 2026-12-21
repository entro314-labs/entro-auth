#!/usr/bin/env node
/**
 * Re-syncs the Iris UI components the directory's front end uses from the
 * published registry (https://irisui.dev/r/<item>.json): each item in
 * ITEMS and everything it depends on (`registryDependencies`, followed to
 * the end) is written to src/components/iris/ at the path its `target`
 * names, replacing what is there. The files are Iris's own; edit them in
 * Iris, not here.
 *
 * It also writes src/components/iris/registry-sync.json: when and from
 * where the set was synced (with the registry index's Last-Modified), the
 * items, and the npm packages they need, which package.json must provide.
 *
 *   node web/scripts/sync-iris.mjs            (from directory/)
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REGISTRY = "https://irisui.dev/r";

/** The items the front end imports; their dependencies come with them. */
const ITEMS = [
	"alert",
	"badge",
	"button",
	"code-block",
	"command-palette",
	"copy-button",
	"copy-field",
	"dialog",
	"empty-state",
	"input",
	"search-field",
	"section-header",
	"site-footer",
	"site-header",
	"skeleton",
	"spinner",
	"status-pill",
	"stepper",
	"tabs",
	"theme-switch",
	"timeline",
];

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "../src/components/iris");
const TARGET_PREFIX = "@components/iris/";

async function getJson(url) {
	const response = await fetch(url, {
		headers: { accept: "application/json" },
	});
	if (!response.ok) {
		throw new Error(
			`${url} answered ${response.status} ${response.statusText}`,
		);
	}
	return {
		json: await response.json(),
		lastModified: response.headers.get("last-modified"),
	};
}

const items = new Map();
async function collect(name) {
	if (items.has(name)) return;
	items.set(name, null);
	const { json } = await getJson(`${REGISTRY}/${name}.json`);
	items.set(name, json);
	for (const dependency of json.registryDependencies ?? []) {
		const match = /\/r\/([^/]+)\.json$/.exec(dependency);
		await collect(match ? match[1] : dependency);
	}
}

const index = await getJson(`${REGISTRY}/registry.json`);
for (const name of ITEMS) await collect(name);

await rm(out, { recursive: true, force: true });
const npm = new Set();
const files = [];
for (const [name, item] of [...items].sort(([a], [b]) => a.localeCompare(b))) {
	for (const dependency of item.dependencies ?? []) npm.add(dependency);
	for (const file of item.files ?? []) {
		if (
			!file.target?.startsWith(TARGET_PREFIX) ||
			typeof file.content !== "string"
		) {
			throw new Error(`${name}: unexpected file entry ${file.path}`);
		}
		const path = join(out, file.target.slice(TARGET_PREFIX.length));
		if (relative(out, path).startsWith("..")) {
			throw new Error(
				`${name}: ${file.target} points outside the output folder`,
			);
		}
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, file.content);
		files.push(relative(out, path));
	}
}

await writeFile(
	join(out, "registry-sync.json"),
	`${JSON.stringify(
		{
			registry: REGISTRY,
			registryLastModified: index.lastModified,
			syncedAt: new Date().toISOString(),
			items: ITEMS,
			resolved: [...items.keys()].sort(),
			npmDependencies: [...npm].sort(),
			files: files.sort(),
		},
		null,
		2,
	)}\n`,
);
console.log(
	`Synced ${items.size} Iris items (${files.length} files) into ${relative(process.cwd(), out)}.`,
);
console.log(`npm packages they need: ${[...npm].sort().join(", ")}`);
