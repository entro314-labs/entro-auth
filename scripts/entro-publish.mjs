#!/usr/bin/env node
/**
 * Releases every package whose version is not on npm yet, under the
 * `latest` tag, with no approval a package.
 *
 * With a login that is let past the second factor (a granular access token
 * with "bypass two-factor authentication", as `_authToken` in `~/.npmrc`),
 * each version is published directly and nothing is asked.
 *
 * With any other login npm asks for a second factor on every publish, in
 * the browser: one approval a package. The first publish that is asked for
 * one switches the run to `npm stage publish`, which uploads a version
 * without asking and holds it until a maintainer approves it. On npmjs.com
 * the staged versions can be selected and approved together, with one
 * confirmation and one second factor.
 *
 * pnpm packs each package, because it is what writes the versions of the
 * `workspace:` dependencies into the tarball; npm sends the tarball.
 *
 * Every release goes out as `latest`, prereleases included: `latest` is
 * what a plain install resolves, and nothing stable exists to protect. No
 * other tag is set, since `npm dist-tag add` is one approval a package too.
 * `--tag <name>` names the tag explicitly; release-kit passes the one its
 * preflight printed (`pnpm release` asks it for `latest`).
 *
 * Packages npm has never seen go first. When npm refuses a new name (a token
 * limited to existing packages, say), the run switches to staging before any
 * package that depends on it is out, so `latest` never names a version that
 * cannot be installed.
 *
 * In GitHub Actions with an OpenID Connect token (`permissions: id-token:
 * write`, the release workflow in .github/workflows/publish.yml), npm
 * publishes through each package's trusted publisher: no npm login, no
 * second factor, provenance attached. There nothing is staged, and a refused
 * publish fails the run.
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
const tagAt = process.argv.indexOf("--tag");
const distTag = tagAt === -1 ? "latest" : process.argv[tagAt + 1];
if (!distTag || distTag.startsWith("-")) {
	console.error("--tag needs a dist-tag name, as in --tag latest");
	process.exit(1);
}

function run(command, args, options = {}) {
	const { status } = spawnSync(command, args, { stdio: "inherit", ...options });
	if (status !== 0) process.exit(status ?? 1);
}

function read(command, args) {
	const { status, stdout } = spawnSync(command, args, { encoding: "utf8" });
	return status === 0 ? stdout : null;
}

/** Publishing from GitHub Actions through npm's trusted publishers. */
const trusted =
	process.env.GITHUB_ACTIONS === "true" &&
	Boolean(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);

// Fails here, with npm's own message, when nobody is logged in. A trusted
// publisher has no login: npm exchanges the workflow's token per publish.
if (!trusted) run("npm", ["whoami"]);

const listed = trusted ? null : read("npm", ["stage", "list", "--json"]);
const staged = new Set(
	(listed ? JSON.parse(listed) : []).map(
		(stage) => `${stage.packageName}@${stage.version}`,
	),
);

const tarballs = mkdtempSync(join(tmpdir(), "entro-release-"));
let direct = true;
const published = [];
const sent = [];
const packageDirs = readdirSync("packages").filter((dir) =>
	existsSync(`packages/${dir}/package.json`),
);
const isNewOnNpm = new Map(
	packageDirs.map((dir) => {
		const { name } = JSON.parse(
			readFileSync(`packages/${dir}/package.json`, "utf8"),
		);
		return [dir, read("npm", ["view", name, "name"]) === null];
	}),
);
packageDirs.sort(
	(a, b) => Number(isNewOnNpm.get(b)) - Number(isNewOnNpm.get(a)),
);
for (const dir of packageDirs) {
	const manifest = `packages/${dir}/package.json`;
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
	const upload = [
		"publish",
		join(destination, tarball),
		"--tag",
		distTag,
		"--access",
		"public",
		...(dryRun ? ["--dry-run"] : []),
	];
	if (direct) {
		// With nothing of this terminal attached, npm fails at once where it
		// would have opened the browser. What it wrote is shown afterwards.
		const { status, stdout, stderr } = spawnSync("npm", upload, {
			stdio: ["ignore", "pipe", "pipe"],
			encoding: "utf8",
		});
		process.stdout.write(stdout);
		process.stderr.write(stderr);
		if (status === 0) {
			published.push(target);
			continue;
		}
		if (trusted) {
			console.error(
				`\n${target} was not published. Check its trusted publisher on npmjs.com ` +
					"(the repository and .github/workflows/publish.yml).",
			);
			process.exit(status ?? 1);
		}
		console.log(
			`\n${target} was not published directly (npm's reason is above). ` +
				"Staging it and the rest for one approval.\n",
		);
		direct = false;
	}
	run("npm", ["stage", ...upload]);
	sent.push(target);
}
rmSync(tarballs, { recursive: true, force: true });

if (published.length > 0 && !dryRun) {
	console.log(`\n${published.length} versions are published.`);
}
if (sent.length === 0 && published.length === 0) {
	console.log("\nNothing to release: every version is on npm.");
} else if (sent.length > 0 && !dryRun) {
	console.log(
		`\n${sent.length} versions are staged. Approve them together on npmjs.com: ` +
			"account settings, Staged Packages, Add to batch on each, then " +
			`Approve (${sent.length}).\n` +
			"`npm stage list` shows what is still waiting.",
	);
}
