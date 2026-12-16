#!/usr/bin/env node
/**
 * Fails when a built declaration file types a plugin as the bare
 * `EntroAuthPlugin` instead of its full shape.
 *
 * tsdown's declaration build resolves the types of referenced packages from
 * their `tsc --build` output. In a fresh tree that output is missing on the
 * first build, and every plugin declared with `satisfies EntroAuthPlugin`
 * comes out as `(...) => EntroAuthPlugin`: `auth.api` then loses the
 * plugins' endpoints in applications. 1.10.1 was published that way. The
 * release runs `pnpm typecheck` before `pnpm build` so the output exists, and
 * this check proves it did.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const COLLAPSED = /^export declare const (\w+):.*\) => EntroAuthPlugin;$/;

async function* declarationFiles(dir) {
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) yield* declarationFiles(full);
		else if (/\.d\.(m|c)?ts$/.test(entry.name)) yield full;
	}
}

const found = [];
for (const pkg of await readdir(path.join(root, "packages"), {
	withFileTypes: true,
})) {
	// Files such as macOS's .DS_Store sit beside the package folders.
	if (!pkg.isDirectory()) continue;
	const dist = path.join(root, "packages", pkg.name, "dist");
	try {
		for await (const file of declarationFiles(dist)) {
			const lines = (await readFile(file, "utf8")).split("\n");
			lines.forEach((line, index) => {
				const match = COLLAPSED.exec(line.trim());
				if (match) {
					found.push(`${path.relative(root, file)}:${index + 1} ${match[1]}`);
				}
			});
		}
	} catch (error) {
		if (error?.code !== "ENOENT") throw error;
	}
}

if (found.length) {
	console.error(
		`check-plugin-declarations: ${found.length} plugin declarations lost their type (built before \`pnpm typecheck\`?):`,
	);
	for (const line of found) console.error(`  ${line}`);
	process.exit(1);
}
console.log("check-plugin-declarations: every plugin keeps its declared type");
