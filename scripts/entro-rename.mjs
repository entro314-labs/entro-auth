#!/usr/bin/env node
/**
 * Re-applies the Entro Auth strip and rename to a Better Auth tree.
 *
 * Run from the repository root, on a checkout of upstream's tree:
 *
 *   node scripts/entro-rename.mjs
 *
 * It removes the packages this fork does not ship, moves
 * packages/better-auth to packages/entro-auth and rewrites every Better Auth
 * name to its Entro Auth form. Running it a second time changes nothing.
 *
 * Taking a new upstream version. `upstream-base` is upstream's branch plus
 * the upstream commits cherry-picked onto it, in upstream's naming;
 * `upstream-renamed` holds this script's output for it, so a merge only meets
 * the lines this fork changed by hand:
 *
 *   cp scripts/entro-rename.mjs /tmp/entro-rename.mjs
 *   git fetch upstream && git switch upstream-renamed
 *   git rm -rq . && git checkout upstream-base -- .
 *   node /tmp/entro-rename.mjs && pnpm install --lockfile-only
 *   git add -A && git commit -m "chore: rename upstream <sha>"
 *   git switch main && git merge upstream-renamed
 *
 * Left as upstream wrote them, on purpose:
 * - packages published outside this monorepo (EXTERNAL_PACKAGES) and
 *   community packages such as @scope/better-auth or better-auth-harmony
 * - links to upstream's site, repository, npm page and social accounts
 * - history (UNTOUCHED_FILES); the CI workflows keep their
 *   `better-auth/better-auth` repository guards, so they do not run here
 */
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

/** Paths this fork does not ship. */
const STRIPPED_PATHS = [
	"packages/stripe",
	"packages/scim",
	"packages/electron",
	"packages/telemetry",
	"packages/redis-storage",
	"packages/prisma-adapter",
	"packages/mongo-adapter",
	"demo",
	"e2e",
	// Files that exist only for a stripped package.
	"packages/better-auth/src/adapters/prisma-adapter",
	"packages/better-auth/src/adapters/mongodb-adapter",
	"packages/better-auth/src/test-utils/test-instance-mongodb.test.ts",
	"packages/cli/src/generators/prisma.ts",
	"packages/cli/test/__snapshots__/schema-mongodb.prisma",
	"packages/cli/test/__snapshots__/schema-mysql-custom.prisma",
	"packages/cli/test/__snapshots__/schema-mysql.prisma",
	"packages/cli/test/__snapshots__/schema-numberid.prisma",
	"packages/cli/test/__snapshots__/schema-prisma-use-plural.prisma",
	"packages/cli/test/__snapshots__/schema-uuid.prisma",
	"packages/cli/test/__snapshots__/schema.prisma",
	"packages/test-utils/src/scim-lifecycle.ts",
	"docs/content/docs/adapters/prisma.mdx",
	"docs/content/docs/adapters/mongo.mdx",
	"docs/content/docs/integrations/electron.mdx",
	"docs/content/docs/plugins/scim",
	"docs/content/docs/plugins/stripe.mdx",
	"docs/content/docs/reference/telemetry.mdx",
	// Upstream's logo.
	"banner-dark.png",
	"banner-light.png",
	// Bots that would open pull requests against this repository.
	".github/dependabot.yml",
	".github/renovate.json5",
];

/**
 * Files that move, replacing what is at the destination. The Drizzle v1
 * adapter becomes the package root, in place of upstream's Drizzle 0.x
 * adapter. Fixes upstream makes only to the 0.x adapter therefore do not
 * arrive here: check that file's history when syncing.
 */
const MOVED_FILES = [
	[
		"packages/drizzle-adapter/src/relations-v2/index.ts",
		"packages/drizzle-adapter/src/drizzle-adapter.ts",
	],
	[
		"packages/drizzle-adapter/src/relations-v2/generate-drizzle-schema.ts",
		"packages/drizzle-adapter/src/generate-drizzle-schema.ts",
	],
	[
		"packages/drizzle-adapter/src/relations-v2/generate-drizzle-schema.test.ts",
		"packages/drizzle-adapter/src/generate-drizzle-schema.test.ts",
	],
];

/** Directories whose tsconfig references go with them. */
const STRIPPED_PROJECTS =
	/[ \t]*\{\s*"path": "(?:\.\.?\/)+(?:packages\/)?(?:stripe|scim|electron|telemetry|redis-storage|prisma-adapter|mongo-adapter|e2e|demo)\/[^"]*"\s*\},?\n/g;

/** Workspace package names that disappear with STRIPPED_PATHS. */
const STRIPPED_PACKAGES = [
	"@better-auth/stripe",
	"@better-auth/scim",
	"@better-auth/electron",
	"@better-auth/telemetry",
	"@better-auth/redis-storage",
	"@better-auth/prisma-adapter",
	"@better-auth/mongo-adapter",
];

/** @better-auth/* names that are not built from this monorepo. */
const EXTERNAL_PACKAGES = ["utils", "infra", "cli", "jwt"];

/** Files whose content stays as upstream wrote it. */
const UNTOUCHED_FILES = [
	/(^|\/)CHANGELOG\.md$/,
	/^pnpm-lock\.yaml$/,
	/(^|\/)LICENSE(\.md)?$/,
	/^docs\/content\/(blogs|changelogs)\//,
	/^docs\/public\//,
	/^scripts\/entro-rename\.mjs$/,
];

/** Cookie and key names in the docs that belong to this library, not to a community package. */
const OWN_COMPOUNDS = "passkey|session|account|token";

const PROTECTED = [
	/\[Better Auth\]\(https:\/\/github\.com\/better-auth\/better-auth\)/g,
	/github\.com\/better-auth(?:\/[A-Za-z0-9._-]+)?/g,
	/better-auth\/better-auth/g,
	/(?:[a-z0-9-]+\.)*better-auth\.com/g,
	/better-auth\.git/g,
	/npmjs\.com\/package\/better-auth/g,
	// The logo files under docs/public are upstream's artwork and keep its names.
	/branding\/(?:(?:svg|png)\/)?better-auth-[a-z-]+\.(?:svg|png|zip)/g,
	/discord\.gg\/better-auth/g,
	/(?:x|twitter)\.com\/better_auth/g,
	/reddit\.com\/r\/better_auth/g,
	/@better_auth\b/g,
	/@(?!better-auth(?:-test)?\/)[a-z0-9-]+\/better-auth[a-z0-9-]*/g,
	new RegExp(
		"@better-auth/(?:" + EXTERNAL_PACKAGES.join("|") + ")(?![a-z0-9-])",
		"g",
	),
];

/** In the docs, hyphenated compounds name community packages. */
const PROTECTED_IN_DOCS = [
	/(?<![\w-])(?!__Secure-|x-)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*-better-auth(?:-[A-Za-z0-9-]+)?/g,
	new RegExp(
		"(?<![\\w@/.-])better-auth-(?!(?:" +
			OWN_COMPOUNDS +
			")(?![a-z0-9-]))[a-z0-9-]+",
		"g",
	),
];

/** The upstream CLI is published as `auth`; this fork's is `@entro-auth/cli`. */
const CLI_COMMAND = /\b(npx|bunx|pnpx|pnpm dlx|yarn dlx) auth(?=@|[ `"]|$)/gm;

const RENAMES = [
	[/Better%20Auth/g, "Entro%20Auth"],
	[/Better\+Auth/g, "Entro+Auth"],
	// A test builds the name "Better Auth" from its two halves.
	[/firstName: "Better"/g, 'firstName: "Entro"'],
	[/better-auth/g, "entro-auth"],
	[/Better-Auth/g, "Entro-Auth"],
	[/Better-auth/g, "Entro-auth"],
	[/betterAuth/g, "entroAuth"],
	[/BetterAuth/g, "EntroAuth"],
	[/BETTER_AUTH/g, "ENTRO_AUTH"],
	[/better_auth/g, "entro_auth"],
	[/Better Auth/g, "Entro Auth"],
	[/Better auth/g, "Entro auth"],
	[/better auth/g, "entro auth"],
	[/BETTER AUTH/g, "ENTRO AUTH"],
];

function git(...args) {
	return execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
}

function trackedFiles() {
	return git("ls-files", "-z").split("\0").filter(Boolean);
}

function rename(text, inDocs) {
	const kept = [];
	const patterns = inDocs ? [...PROTECTED, ...PROTECTED_IN_DOCS] : PROTECTED;
	let out = text;
	for (const pattern of patterns) {
		out = out.replace(pattern, (match) => {
			kept.push(match);
			return "\u0000" + (kept.length - 1) + "\u0000";
		});
	}
	out = out.replace(CLI_COMMAND, (_, runner, offset) => {
		// Inside a regex literal the slash of the scoped name has to be escaped.
		const line = out.slice(out.lastIndexOf("\n", offset) + 1, offset);
		return (
			runner +
			(/\(\/[^/]*$/.test(line) ? " @entro-auth\\/cli" : " @entro-auth/cli")
		);
	});
	for (const [pattern, replacement] of RENAMES) {
		out = out.replace(pattern, replacement);
	}
	return out.replace(/\u0000(\d+)\u0000/g, (_, index) => kept[Number(index)]);
}

/** Removes the dependency entries of stripped packages from a package.json. */
function dropStrippedDependencies(text) {
	let out = text;
	for (const name of STRIPPED_PACKAGES) {
		out = out.replace(
			new RegExp('^[ \\t]*"' + name + '": "[^"]*",?\\n', "gm"),
			"",
		);
	}
	// An entry that was last in its object leaves a trailing comma behind.
	return out.replace(/,(\n[ \t]*\})/g, "$1");
}

/** Drops stripped packages from a changeset; returns null when none are left. */
function renameChangeset(text) {
	const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
	if (!match) return text;
	const lines = match[1]
		.split("\n")
		.filter(
			(line) =>
				!STRIPPED_PACKAGES.some((name) => line.startsWith('"' + name + '"')),
		)
		.map((line) => line.replace(/^"auth":/, '"@entro-auth/cli":'));
	if (lines.every((line) => line.trim() === "")) return null;
	return "---\n" + lines.join("\n") + "\n---\n" + text.slice(match[0].length);
}

// cspell:ignore unmatch
for (const path of STRIPPED_PATHS) {
	git("rm", "-r", "-q", "--ignore-unmatch", "--", path);
}
for (const [from, to] of MOVED_FILES) {
	if (!trackedFiles().includes(from)) continue;
	git("rm", "-q", "--ignore-unmatch", "--", to);
	git("mv", from, to);
}
const mainPackageFiles = trackedFiles().filter((file) =>
	file.startsWith("packages/better-auth/"),
);
if (mainPackageFiles.length > 0) {
	// The target can already hold untracked build output, where moving the
	// whole directory would nest it. Move its entries one by one instead.
	mkdirSync("packages/entro-auth", { recursive: true });
	for (const entry of new Set(
		mainPackageFiles.map((file) => file.split("/")[2]),
	)) {
		git("mv", "packages/better-auth/" + entry, "packages/entro-auth/" + entry);
	}
}

let changed = 0;
for (const file of trackedFiles()) {
	if (UNTOUCHED_FILES.some((pattern) => pattern.test(file))) continue;
	if (lstatSync(file).isSymbolicLink()) continue;
	const buffer = readFileSync(file);
	if (buffer.includes(0)) continue;
	const before = buffer.toString("utf8");
	let after = before;
	if (/^\.changeset\/.+\.md$/.test(file)) {
		after = renameChangeset(after);
		if (after === null) {
			git("rm", "-q", "--", file);
			changed++;
			continue;
		}
	}
	if (/(^|\/)package\.json$/.test(file)) {
		after = dropStrippedDependencies(after);
	}
	if (/(^|\/)tsconfig[^/]*\.json$/.test(file)) {
		after = after.replace(STRIPPED_PROJECTS, "");
	}
	if (file === ".cspell/custom-words.txt" && !/^entro$/m.test(after)) {
		after = after.replace(/\n*$/, "\nentro\n");
	}
	if (file === "packages/drizzle-adapter/src/drizzle-adapter.ts") {
		// Moved up one directory by MOVED_FILES.
		after = after.replaceAll(' from "../', ' from "./');
	}
	if (file === ".changeset/pre.json") {
		// Prerelease mode lists every package's starting version.
		after = dropStrippedDependencies(after).replace(
			/^(\s*)"auth":/m,
			'$1"@entro-auth/cli":',
		);
	}
	if (file === "packages/cli/test/get-config.test.ts") {
		// These fixtures only need some adapter to load a config through.
		after = after
			.replaceAll(
				'import {prismaAdapter} from "better-auth/adapters/prisma";',
				'import {drizzleAdapter} from "better-auth/adapters/drizzle";',
			)
			.replaceAll("prismaAdapter(", "drizzleAdapter(")
			.replaceAll("PrismaClient", "DbClient")
			.replaceAll("prismaDbClient", "dbClient");
	}
	if (file === "packages/cli/package.json") {
		after = after.replace('"name": "auth"', '"name": "@entro-auth/cli"');
	}
	if (file === ".changeset/config.json") {
		after = after.replace(/^\s*"auth",\n/m, (line) =>
			line.replace('"auth"', '"@entro-auth/cli"'),
		);
		for (const name of STRIPPED_PACKAGES) {
			after = after.replace(new RegExp('^\\s*"' + name + '",?\\n', "m"), "");
		}
	}
	after = rename(after, file.startsWith("docs/"));
	if (after !== before) {
		writeFileSync(file, after);
		changed++;
	}
}
console.log("entro-rename: " + changed + " files changed");
