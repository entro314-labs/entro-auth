import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Until 1.8 the packages were published as `@entro314labs/entro-auth` and
 * `@entro314labs/entro-auth-<name>`. Since 1.9 they are `entro-auth` and
 * `@entro-auth/<name>`. These helpers move a project from the old names.
 */
const LEGACY_SCOPE = "@entro314labs/entro-auth";

/** The old name of a current package name: `entro-auth` → `@entro314labs/entro-auth`. */
export function legacyPackageName(name: string): string | null {
	if (name === "entro-auth") return LEGACY_SCOPE;
	if (name.startsWith("@entro-auth/")) {
		return `${LEGACY_SCOPE}-${name.slice("@entro-auth/".length)}`;
	}
	return null;
}

const LEGACY_SPECIFIERS: [RegExp, string][] = [
	[
		/(["'`])@entro314labs\/entro-auth-([a-z0-9][a-z0-9-]*)/g,
		"$1@entro-auth/$2",
	],
	[/(["'`])@entro314labs\/entro-auth(?![\w-])/g, "$1entro-auth"],
];

const SOURCE_EXTENSIONS = new Set([
	".ts",
	".tsx",
	".mts",
	".cts",
	".js",
	".jsx",
	".mjs",
	".cjs",
	".vue",
	".svelte",
	".astro",
]);

/** Build output, dependencies and tool caches: never the project's own source. */
const SKIPPED_DIRECTORIES = new Set([
	"node_modules",
	"dist",
	"build",
	"out",
	"coverage",
]);

/** Files larger than this are generated or bundled, not hand-written source. */
const MAX_SOURCE_BYTES = 1024 * 1024;

/** Replaces old package names in quoted import and require specifiers. */
export function rewriteLegacySpecifiers(source: string): string {
	let result = source;
	for (const [pattern, replacement] of LEGACY_SPECIFIERS) {
		result = result.replace(pattern, replacement);
	}
	return result;
}

function sourceFiles(directory: string): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		if (entry.name.startsWith(".")) continue;
		const fullPath = path.join(directory, entry.name);
		if (entry.isDirectory()) {
			if (!SKIPPED_DIRECTORIES.has(entry.name)) {
				files.push(...sourceFiles(fullPath));
			}
		} else if (
			entry.isFile() &&
			SOURCE_EXTENSIONS.has(path.extname(entry.name)) &&
			statSync(fullPath).size <= MAX_SOURCE_BYTES
		) {
			files.push(fullPath);
		}
	}
	return files;
}

/**
 * Rewrites old package names in the project's source files under `cwd`.
 *
 * @returns the files that changed, relative to `cwd`
 */
export function rewriteLegacyImports(cwd: string): string[] {
	const changed: string[] = [];
	for (const file of sourceFiles(cwd)) {
		const source = readFileSync(file, "utf8");
		if (!source.includes(LEGACY_SCOPE)) continue;
		const rewritten = rewriteLegacySpecifiers(source);
		if (rewritten !== source) {
			writeFileSync(file, rewritten);
			changed.push(path.relative(cwd, file));
		}
	}
	return changed;
}

/**
 * Removes the old package names from `package.json`, keeping its indentation.
 *
 * @returns the file's previous text, to restore it if the install fails
 */
export function removeLegacyDependencies(
	cwd: string,
	legacyNames: string[],
): string {
	const file = path.join(cwd, "package.json");
	const original = readFileSync(file, "utf8");
	const manifest = JSON.parse(original) as Record<string, unknown>;
	for (const field of [
		"dependencies",
		"devDependencies",
		"peerDependencies",
		"optionalDependencies",
	]) {
		const deps = manifest[field];
		if (deps && typeof deps === "object") {
			for (const name of legacyNames) {
				delete (deps as Record<string, unknown>)[name];
			}
		}
	}
	const indent = /^[ \t]+/m.exec(original)?.[0] ?? "\t";
	writeFileSync(
		file,
		`${JSON.stringify(manifest, null, indent)}${original.endsWith("\n") ? "\n" : ""}`,
	);
	return original;
}
