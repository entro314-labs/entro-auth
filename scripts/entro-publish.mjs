#!/usr/bin/env node
/**
 * Stages every package whose version is not on npm yet, under the `latest`
 * tag, for one approval on npmjs.com.
 *
 * npm asks for a second factor on every publish, in the browser, so a
 * direct publish of this workspace is one approval a package.
 * `npm stage publish` uploads a version without asking, and holds it until
 * a maintainer approves it. On npmjs.com the staged versions can be selected
 * and approved together, with one confirmation and one second factor.
 *
 * pnpm packs each package, because it is what writes the versions of the
 * `workspace:` dependencies into the tarball; npm stages the tarball, with
 * npm's own login (`npm login`).
 *
 * Every release goes out as `latest`, prereleases included: `latest` is
 * what a plain install resolves, and nothing stable exists to protect. No
 * other tag is set, since `npm dist-tag add` is one approval a package too.
 *
 * Run it again after a failure: versions already on npm or already staged
 * are skipped. `--dry-run` packs and shows what would be staged.
 */
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const dryRun = process.argv.includes("--dry-run");

function run(command, args, options = {}) {
	const { status } = spawnSync(command, args, { stdio: "inherit", ...options });
	if (status !== 0) process.exit(status ?? 1);
}

function read(command, args) {
	const { status, stdout } = spawnSync(command, args, { encoding: "utf8" });
	return status === 0 ? stdout : null;
}

// Fails here, with npm's own message, when nobody is logged in.
run("npm", ["whoami"]);

const listed = read("npm", ["stage", "list", "--json"]);
const staged = new Set(
	(listed ? JSON.parse(listed) : []).map(
		(stage) => `${stage.packageName}@${stage.version}`,
	),
);

const tarballs = mkdtempSync(join(tmpdir(), "entro-release-"));
const sent = [];
for (const dir of readdirSync("packages")) {
	const manifest = `packages/${dir}/package.json`;
	if (!existsSync(manifest)) continue;
	const {
		name,
		version,
		private: isPrivate,
	} = JSON.parse(readFileSync(manifest, "utf8"));
	if (isPrivate) continue;
	const target = `${name}@${version}`;
	if (staged.has(target)) {
		console.log(`${target} is already staged`);
		sent.push(target);
		continue;
	}
	if (read("npm", ["view", target, "version"])?.trim() === version) {
		console.log(`${target} is already on npm`);
		continue;
	}
	const destination = join(tarballs, dir);
	run("pnpm", ["pack", "--pack-destination", destination], {
		cwd: resolve("packages", dir),
		stdio: ["ignore", "ignore", "inherit"],
	});
	const [tarball] = readdirSync(destination);
	run("npm", [
		"stage",
		"publish",
		join(destination, tarball),
		"--tag",
		"latest",
		"--access",
		"public",
		...(dryRun ? ["--dry-run"] : []),
	]);
	sent.push(target);
}
rmSync(tarballs, { recursive: true, force: true });

if (sent.length === 0) {
	console.log("\nNothing to release: every version is on npm.");
} else if (!dryRun) {
	console.log(
		`\n${sent.length} versions are staged. Approve them together on npmjs.com: ` +
			"account settings, Staged Packages, Add to batch on each, then " +
			`Approve (${sent.length}).\n` +
			"`npm stage list` shows what is still waiting.",
	);
}
