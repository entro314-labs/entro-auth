#!/usr/bin/env node
/**
 * Publishes every package whose version is not on npm yet, one at a time,
 * with this terminal attached, and leaves both dist-tags pointing at it.
 *
 * `changeset publish` runs all the publishes at once and without a terminal.
 * npm asks for a second factor when a package is published, in the browser,
 * and with nothing to ask through every one of them fails. One at a time and
 * attached, the first publish opens the browser, and npm can be told there
 * not to ask again for five minutes, which covers the rest.
 *
 * Every release goes out as `latest`, prereleases included: `latest` is
 * what a plain install resolves, and nothing stable exists to protect. In
 * prerelease mode the prerelease's own tag (`beta`, `rc`) is then pointed
 * at the same version, which npm only does one package at a time.
 *
 * Run it again after a failure: versions that are already on npm are
 * skipped, and so are tags that already point at them. `--tags-only` skips
 * the publish and only moves the tags.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const args = process.argv.slice(2).filter((arg) => arg !== "--tags-only");
const tagsOnly = args.length !== process.argv.length - 2;
const dryRun = args.includes("--dry-run");

function run(command, commandArgs) {
	const { status } = spawnSync(command, commandArgs, { stdio: "inherit" });
	if (status !== 0) process.exit(status ?? 1);
}

/** The published packages of this workspace, as `{ name, version }`. */
function publishedPackages() {
	return readdirSync("packages")
		.map((dir) => `packages/${dir}/package.json`)
		.filter((file) => existsSync(file))
		.map((file) => JSON.parse(readFileSync(file, "utf8")))
		.filter((pkg) => !pkg.private);
}

/** The version a tag points at on the registry, or null when npm cannot say. */
function taggedVersion(name, tag) {
	const { status, stdout } = spawnSync("npm", ["dist-tag", "ls", name], {
		encoding: "utf8",
	});
	if (status !== 0) return null;
	// One line per tag: `beta: 1.8.0-beta.15`.
	const line = stdout.split("\n").find((l) => l.startsWith(`${tag}: `));
	return line ? line.slice(tag.length + 2).trim() : null;
}

// In prerelease mode the versions are also reachable under the prerelease's tag.
const pre = existsSync(".changeset/pre.json")
	? JSON.parse(readFileSync(".changeset/pre.json", "utf8"))
	: null;
const tags = pre?.mode === "pre" ? ["latest", pre.tag] : ["latest"];

// pnpm publishes and npm moves the tags, and each keeps its own login
// (`pnpm login` and `npm login`). Both fail here, with their own message,
// when theirs has expired, before anything is published.
if (!tagsOnly) run("pnpm", ["whoami"]);
run("npm", ["whoami"]);
if (!tagsOnly) {
	run("pnpm", [
		"--recursive",
		"--workspace-concurrency=1",
		"--filter",
		"./packages/*",
		"publish",
		"--tag",
		"latest",
		"--access",
		"public",
		...args,
	]);
}

// A tag that fails does not stop the others: every one is tried, and the
// ones that failed are named at the end so the run can be repeated for them.
const failed = [];
for (const { name, version } of publishedPackages()) {
	for (const tag of tags) {
		if (taggedVersion(name, tag) === version) continue;
		const target = `${name}@${version}`;
		if (dryRun) {
			console.log(`would tag ${target} as ${tag}`);
			continue;
		}
		const { status } = spawnSync("npm", ["dist-tag", "add", target, tag], {
			stdio: "inherit",
		});
		if (status !== 0) failed.push(`${target} as ${tag}`);
	}
}
if (failed.length > 0) {
	console.error(
		`\nNot tagged:\n${failed.map((line) => `  ${line}`).join("\n")}\n` +
			"Run `node scripts/entro-publish.mjs --tags-only` to try these again.",
	);
	process.exit(1);
}
