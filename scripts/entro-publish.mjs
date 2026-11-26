#!/usr/bin/env node
/**
 * Publishes every package whose version is not on npm yet, one at a time,
 * with this terminal attached, under the `latest` tag.
 *
 * `changeset publish` runs all the publishes at once and without a terminal.
 * npm asks for a second factor when a package is published, in the browser,
 * and with nothing to ask through every one of them fails. One at a time and
 * attached, the first publish opens the browser, and npm can be told there
 * not to ask again for five minutes, which covers the rest.
 *
 * Every release goes out as `latest`, prereleases included: `latest` is
 * what a plain install resolves, and nothing stable exists to protect. No
 * other tag is set. A publish carries one tag, and a second one is a
 * separate `npm dist-tag add` for each package, each with its own approval
 * in the browser: the five minutes do not cover those. So `beta` and `rc`
 * are not kept up; a prerelease is installed by its version.
 *
 * Run it again after a failure: versions that are already on npm are skipped.
 */
import { spawnSync } from "node:child_process";

function run(command, args) {
	const { status } = spawnSync(command, args, { stdio: "inherit" });
	if (status !== 0) process.exit(status ?? 1);
}

// pnpm publishes with its own login (`pnpm login`), apart from npm's. This
// fails here, with pnpm's message, when it has expired, before anything is
// published.
run("pnpm", ["whoami"]);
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
	...process.argv.slice(2),
]);
