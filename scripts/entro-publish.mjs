#!/usr/bin/env node
/**
 * Publishes every package whose version is not on npm yet, one at a time,
 * with this terminal attached.
 *
 * `changeset publish` runs all the publishes at once and without a terminal.
 * npm asks for a second factor when a package is published, in the browser,
 * and with nothing to ask through every one of them fails. One at a time and
 * attached, the first publish opens the browser, and npm can be told there
 * not to ask again for five minutes, which covers the rest.
 *
 * Run it again after a failure: versions that are already on npm are skipped.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

function run(command, args) {
	const { status } = spawnSync(command, args, { stdio: "inherit" });
	if (status !== 0) process.exit(status ?? 1);
}

// In prerelease mode the versions go out under the prerelease's tag.
const pre = existsSync(".changeset/pre.json")
	? JSON.parse(readFileSync(".changeset/pre.json", "utf8"))
	: null;
const tag = pre?.mode === "pre" ? pre.tag : "latest";

// Fails here, with npm's own message, when nobody is logged in.
run("npm", ["whoami"]);
run("pnpm", [
	"--recursive",
	"--workspace-concurrency=1",
	"--filter",
	"./packages/*",
	"publish",
	"--tag",
	tag,
	"--access",
	"public",
	...process.argv.slice(2),
]);
