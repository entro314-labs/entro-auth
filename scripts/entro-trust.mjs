#!/usr/bin/env node
/**
 * Makes .github/workflows/publish.yml the trusted publisher of every public
 * package, so a pushed release tag publishes from GitHub Actions with no npm
 * token. Packages that already trust the workflow are skipped.
 *
 * npm asks for a second factor on each change, in the browser: run this in a
 * terminal of your own (`node scripts/entro-trust.mjs`), not through a tool
 * without one. A package npm has never seen cannot be trusted yet: publish it
 * once first (`node scripts/entro-publish.mjs`), then run this again.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const REPOSITORY = "entro314-labs/entro-auth";
const WORKFLOW = "publish.yml";

const packages = readdirSync("packages")
	.filter((dir) => existsSync(`packages/${dir}/package.json`))
	.map((dir) =>
		JSON.parse(readFileSync(`packages/${dir}/package.json`, "utf8")),
	)
	.filter((manifest) => !manifest.private)
	.map((manifest) => manifest.name);

const failed = [];
for (const name of packages) {
	const listed = spawnSync("npm", ["trust", "list", name, "--json"], {
		encoding: "utf8",
	});
	if (listed.status === 0 && listed.stdout.includes(REPOSITORY)) {
		console.log(`${name} already trusts ${REPOSITORY}`);
		continue;
	}
	console.log(`\n${name}: trusting ${REPOSITORY} (${WORKFLOW})`);
	const { status } = spawnSync(
		"npm",
		[
			"trust",
			"github",
			name,
			"--file",
			WORKFLOW,
			"--repo",
			REPOSITORY,
			"--allow-publish",
			"--yes",
		],
		{ stdio: "inherit" },
	);
	if (status !== 0) failed.push(name);
}

if (failed.length > 0) {
	console.error(
		`\nNot trusted yet: ${failed.join(", ")}. Run this again for them.`,
	);
	process.exit(1);
}
console.log(
	`\nAll ${packages.length} packages publish from ${REPOSITORY}'s ${WORKFLOW}.`,
);
