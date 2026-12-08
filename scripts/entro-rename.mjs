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
 *   cp scripts/entro-rename.mjs <scratch>/entro-rename.mjs
 *   git fetch upstream && git switch upstream-renamed
 *   git rm -rq . && git checkout upstream-base -- .
 *   node <scratch>/entro-rename.mjs && pnpm install --lockfile-only
 *   git add -A && git commit -m "chore: rename upstream <sha>"
 *
 * `main` takes no merge of that branch: its imports are sorted differently.
 * What is new reaches it commit by commit, each as the difference between
 * this script's output for the tree before it and the tree after it. The
 * steps are in BACKLOG.md under "Upstream sync".
 *
 * Made this fork's own by `own` (see OWNED_PACKAGES and OWN_SITE):
 * - better-call, @better-fetch/fetch and @better-auth/utils, which upstream
 *   publishes from other repositories, are vendored here as
 *   @entro314labs/entro-auth-call, @entro314labs/entro-auth-fetch and
 *   @entro314labs/entro-auth-core/utils/*; imports and dependencies follow
 * - addresses on better-auth.com and its service hosts point at this fork's
 *   site, auth.entro314.com, and its hosts under it
 *
 * Left as upstream wrote them, on purpose:
 * - packages published outside this monorepo (EXTERNAL_PACKAGES) and
 *   community packages such as @scope/better-auth or better-auth-harmony
 * - upstream's repository, npm page and social accounts
 * - history (UNTOUCHED_FILES)
 *
 * Imported by another script, it runs nothing and exports its steps.
 */
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { posix } from "node:path";
import { pathToFileURL } from "node:url";

/** Paths this fork does not ship. */
const STRIPPED_PATHS = [
	// Upstream's company news and its GitHub automation, which is guarded to
	// run in upstream's repository only.
	"docs/content/blogs",
	".github/workflows",
	".github/actions",
	".github/CODEOWNERS",
	".github/labeler.yml",
	".github/actionlint.yaml",
	".github/zizmor.yml",
	// Upstream's release-notes tooling, which only those workflows ran.
	"packages/release-tooling",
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
	// A sponsor button for an account named after the project, which is not ours.
	".github/FUNDING.yml",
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
	/[ \t]*\{\s*"path": "(?:\.\.?\/)+(?:packages\/)?(?:stripe|scim|electron|telemetry|redis-storage|prisma-adapter|mongo-adapter|release-tooling|e2e|demo)\/[^"]*"\s*\},?\n/g;

/** Workspace package names that disappear with STRIPPED_PATHS. */
const STRIPPED_PACKAGES = [
	"@better-auth/stripe",
	"@better-auth/scim",
	"@better-auth/electron",
	"@better-auth/telemetry",
	"@better-auth/redis-storage",
	"@better-auth/prisma-adapter",
	"@better-auth/mongo-adapter",
	"@better-auth/release-tooling",
];

/** @better-auth/* names that are not built from this monorepo. */
const EXTERNAL_PACKAGES = ["utils", "cli", "jwt"];

/** Files whose content stays as upstream wrote it. */
export const UNTOUCHED_FILES = [
	/(^|\/)CHANGELOG\.md$/,
	/^pnpm-lock\.yaml$/,
	/(^|\/)LICENSE(\.md)?$/,
	/^docs\/content\/(blogs|changelogs)\//,
	/^docs\/public\//,
	/^scripts\/entro-rename\.mjs$/,
	// Other people's videos and articles about Better Auth, under the titles
	// their authors gave them; the page's introduction is written by hand.
	/^docs\/content\/docs\/reference\/resources\.mdx$/,
];

/** Cookie and key names in the docs that belong to this library, not to a community package. */
const OWN_COMPOUNDS = "passkey|session|account|token";

const PROTECTED = [
	/\[Better Auth\]\(https:\/\/github\.com\/better-auth\/better-auth\)/g,
	/github\.com\/better-auth(?:\/[A-Za-z0-9._-]+)?/g,
	/better-auth\/better-auth/g,
	// Upstream's other repositories, named as owner/repository: for
	// `npx skills add`, reusable workflows and the docs' example links. There
	// is no `entro-auth` account on GitHub, so a renamed address would be
	// anyone's to register, and the CLI fetches agent instructions from one.
	/(?<![\w@/.-])better-auth\/(?:agent-auth|shared-workflows|better-call|better-fetch|utils|skills|examples)(?![\w-])/g,
	/(?:[a-z0-9-]+\.)*better-auth\.com/g,
	/better-auth\.git/g,
	/npmjs\.com\/package\/better-auth/g,
	// The logo files under docs/public are upstream's artwork and keep its names.
	/branding\/(?:(?:svg|png)\/)?better-auth-[a-z-]+\.(?:svg|png|zip)/g,
	/discord\.gg\/better-auth/g,
	/(?:x|twitter)\.com\/better_auth/g,
	/reddit\.com\/r\/better_auth/g,
	/@better_auth\b/g,
	// A community package under its author's scope; npm scopes may hold `.`, `_` and `~` (`@creem_io/better-auth`).
	/@(?!better-auth(?:-test)?\/)[a-z0-9._~-]+\/better-auth[a-z0-9-]*/g,
	new RegExp(
		"@better-auth/(?:" + EXTERNAL_PACKAGES.join("|") + ")(?![a-z0-9-])",
		"g",
	),
];

/**
 * An address on somebody else's host is left as upstream wrote it, up to its
 * query: a community package's repository or guide carries the name its
 * author gave it, and a renamed one leads nowhere, or to whoever registers
 * the new name. A host that stands for the reader's own application
 * (localhost, an example domain, a made-up `better-auth.*`) is renamed with
 * the text around it, and so is a query string, which can carry one of this
 * library's own names.
 */
const ADDRESS =
	/https?:\/\/([A-Za-z0-9.-]+)(?::\d+)?[A-Za-z0-9._~:/@!/** In the docs, hyphenated compounds name community packages. */*+,;=%-]*/g;
const OWN_HOST =
	/^(?:localhost|\d+\.\d+\.\d+\.\d+|(?:.+\.)?example\.(?:com|org|net)|.+\.(?:local|localhost|test|invalid|example)|.*better-auth.*)$/i;

/**
 * Addresses that count or picture the package on npm take its published
 * name: a badge of an unscoped `entro-auth` would show whatever is one day
 * published under it.
 */
const NPM_FIGURES =
	/((?:img\.shields\.io\/npm\/[a-z]+|npm\.chart\.dev|api\.npmjs\.org\/downloads\/(?:point|range)\/[^/\s"'`]+)\/)better-auth(?![\w-])/g;

/**
 * Exports of community packages that carry the name in camel case. They are
 * listed by name: a pattern would also catch this library's own functions
 * and the docs' sample code, which are renamed.
 */
const THIRD_PARTY_EXPORTS = ["convexBetterAuthNextJs", "useBetterAuth"];

/** In the docs, hyphenated compounds name community packages. */
const PROTECTED_IN_DOCS = [
	/(?<![\w-])(?!__Secure-|x-)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*-better-auth(?:-[A-Za-z0-9-]+)?/g,
	new RegExp(
		"(?<![\\w@/.-])better-auth-(?!(?:" +
			OWN_COMPOUNDS +
			")(?![a-z0-9-]))[a-z0-9-]+",
		"g",
	),
	// A subpath of somebody else's package (`autumn-js/better-auth`,
	// `@convex-dev/better-auth` without its scope); not a path in this repository.
	/(?<![\w@/.~-])(?!(?:packages|src|docs|apps|example|examples|node_modules|dist|better-auth)\/)[a-z0-9][a-z0-9._-]*\/better-auth(?![\w-])/g,
	new RegExp("\\b(?:" + THIRD_PARTY_EXPORTS.join("|") + ")\\b", "g"),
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

/**
 * The packages are published under the npm organization `entro314labs`:
 * the main one as `@entro314labs/entro-auth`, the others as
 * `@entro314labs/entro-auth-<name>`. `rename` leaves them as `entro-auth`
 * and `@entro-auth/<name>`; `scope` gives them their published names.
 *
 * Only names of packages change. `entro-auth` is also the cookie prefix, the
 * name in logs and user agents and the CLI's command, and stays as it is
 * there, so a bare `entro-auth` is rewritten only where it stands for the
 * package: in an import, as a dependency, in an install command.
 */
const NPM_SCOPE = "@entro314labs";
const MAIN_PACKAGE = NPM_SCOPE + "/entro-auth";

/** What can follow `entro-auth/` in an import: the main package's exports. */
const SUBPATHS = [
	"adapters",
	"api",
	"client",
	"cookies",
	"crypto",
	"db",
	"dist",
	"lynx",
	"minimal",
	"next-js",
	"node",
	"oauth2",
	"package\\.json",
	"plugins",
	"react",
	"social-providers",
	"solid",
	"solid-start",
	"svelte",
	"svelte-kit",
	"tanstack-start",
	"test",
	"types",
	"vue",
].join("|");

/** Files where a quoted `entro-auth` is the package's name and nothing else. */
const NAME_ONLY_FILES = [
	/^\.changeset\/config\.json$/,
	/^packages\/cli\/src\/commands\/(info|upgrade)\.ts$/,
	/^packages\/entro-auth\/src\/context\/init-minimal\.ts$/,
	/^packages\/cli\/src\/commands\/init\//,
	/^packages\/cli\/test\/(info|init|install-dependencies|upgrade)\.test\.ts$/,
];
/** Lines in those files where it is something else. */
const NOT_A_PACKAGE = /parseGitHubRepository\(|new Command\(/;

/**
 * Where `entro-auth` in backticks, or as a key, names something else: the
 * entry of the documentation's MCP server in an editor's configuration.
 */
const OTHER_MEANING =
	/^docs\/content\/docs\/ai-resources\/|^packages\/cli\/src\/commands\/mcp\.ts$/;

/** Tests that link the main package into a made-up project, and the variable holding that project's directory. */
const SCOPE_DIRECTORIES = {
	"packages/entro-auth/src/plugins/organization/organization-client-declaration.test.ts":
		["dir"],
	"packages/entro-auth/src/client/client-declaration.test.ts": [
		"authPackageDir",
	],
};

const INSTALL_COMMAND =
	/\b(?:npm|pnpm|yarn|bun)\b[^\n]*?\b(?:add|install|i|why|ls|remove|update|up|upgrade)\b/;
/** A bare package name among the words of a command. */
const AS_A_WORD = /(?<![\w@/.-])entro-auth(?![\w./-])/g;

export function scope(text, file) {
	let out = text
		// @entro-auth/<name>, also with the slash escaped in a regex literal.
		.replace(
			/@entro-auth(\\?\/)(\*|[a-z0-9][a-z0-9-]*)?/g,
			(_, slash, name) => NPM_SCOPE + slash + "entro-auth-" + (name ?? ""),
		)
		// "entro-auth/<export>", in code and in prose.
		.replace(
			new RegExp("([\"'`])entro-auth/(" + SUBPATHS + ")(?=[/\"'`])", "g"),
			(_, quote, subpath) => quote + MAIN_PACKAGE + "/" + subpath,
		)
		// The package itself as a module.
		.replace(
			/(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\brequire(?:\.resolve)?\s*\(\s*|\bdeclare\s+module\s+|\bvi\.(?:mock|doMock|importActual|importMock|unmock|doUnmock)\s*(?:<[^>]*>)?\(\s*|\bimport\.meta\.resolve\(\s*)(["'`])entro-auth\2/g,
			(_, before, quote) => before + quote + MAIN_PACKAGE + quote,
		)
		// As a key: a dependency, a path mapping, an alias, a changeset entry.
		.replace(/(["'])entro-auth(\/\*)?\1:/g, (match, quote, star) =>
			OTHER_MEANING.test(file)
				? match
				: quote + MAIN_PACKAGE + (star ?? "") + quote + ":",
		)
		// A command is not a package: the keys of a `bin` map keep their names.
		.replace(/"bin":\s*\{[^}]*\}/g, (block) =>
			block.replaceAll('"' + MAIN_PACKAGE + '":', '"entro-auth":'),
		)
		.replace(/"name": "entro-auth"/g, '"name": "' + MAIN_PACKAGE + '"')
		// Lists of packages in a bundler's or a framework's configuration.
		.replace(
			/\b(serverExternalPackages|transpilePackages|external|noExternal)(\s*:\s*\[[^\]]*\])/g,
			(_, option, list) =>
				option +
				list.replace(
					/(["'])entro-auth\1/g,
					(__, quote) => quote + MAIN_PACKAGE + quote,
				),
		)
		// A test that lays the package out on disk, one path segment at a time.
		.replace(
			/"node_modules", "entro-auth"/g,
			'"node_modules", "' + NPM_SCOPE + '", "entro-auth"',
		)
		.replace(/node_modules\/entro-auth\b/g, "node_modules/" + MAIN_PACKAGE)
		.replace(
			/(--filter[= ]|(?<![\w-])-F )entro-auth(?![\w./-])/g,
			(_, flag) => flag + MAIN_PACKAGE,
		);
	if (NAME_ONLY_FILES.some((pattern) => pattern.test(file))) {
		out = out
			.split("\n")
			.map((line) =>
				NOT_A_PACKAGE.test(line)
					? line
					: line
							.replace(
								/(["'`])entro-auth\1/g,
								(_, quote) => quote + MAIN_PACKAGE + quote,
							)
							// With a version after it, as an install command takes it.
							.replace(
								/(["'`])entro-auth@/g,
								(_, quote) => quote + MAIN_PACKAGE + "@",
							),
			)
			.join("\n");
	}
	if (file.startsWith("docs/content/") && !OTHER_MEANING.test(file)) {
		out = out.replace(/`entro-auth`/g, "`" + MAIN_PACKAGE + "`");
	}
	// Commands that install or look up packages, and the docs' install blocks.
	let installBlock = false;
	out = out
		.split("\n")
		.map((line) => {
			if (/^\s*```/.test(line)) {
				installBlock = /^\s*```package-install\b/.test(line);
				return line;
			}
			return installBlock || INSTALL_COMMAND.test(line)
				? line.replace(AS_A_WORD, MAIN_PACKAGE)
				: line;
		})
		.join("\n");
	if (file === "docs/app/docs/[[...slug]]/page.tsx") {
		// The "edit on GitHub" link: the repository is under our organization.
		out = out.replace('owner: "entro-auth",', 'owner: "entro314-labs",');
	}
	// Tests that lay the package out on disk have to create the scope's
	// directory before they link the package into it.
	for (const variable of SCOPE_DIRECTORIES[file] ?? []) {
		out = out.replace(
			"fs.mkdirSync(path.join(" + variable + ', "node_modules"), {',
			"fs.mkdirSync(path.join(" +
				variable +
				', "node_modules", "' +
				NPM_SCOPE +
				'"), {',
		);
	}
	if (/(^|\/)package\.json$/.test(file)) {
		// Where this fork's packages come from, which is not upstream's repository.
		out = out
			.replace(
				/"url": "git\+https:\/\/github\.com\/better-auth\/better-auth\.git"/g,
				'"url": "git+https://github.com/entro314-labs/entro-auth.git"',
			)
			.replace(
				/"homepage": "https:\/\/(?:www\.)?better-auth\.com[^"]*"/g,
				'"homepage": "https://github.com/entro314-labs/entro-auth#readme"',
			);
	}
	if (file === ".changeset/config.json") {
		// Release notes link to upstream's pull requests through its
		// repository, which this fork's commits are not in.
		out = out.replace(
			/"changelog": \[\s*"@changesets\/changelog-github",\s*\{[^}]*\}\s*\]/,
			'"changelog": "@changesets/cli/changelog"',
		);
	}
	return out;
}

/**
 * Packages upstream publishes from repositories of its own, vendored here.
 * `@better-auth/utils/<name>` became `@entro314labs/entro-auth-core/utils/<name>`,
 * its root entry `@entro314labs/entro-auth-core/utils/webcrypto`.
 */
const OWNED_PACKAGES = {
	"better-call": NPM_SCOPE + "/entro-auth-call",
	"@better-fetch/fetch": NPM_SCOPE + "/entro-auth-fetch",
};
const CORE_UTILS = NPM_SCOPE + "/entro-auth-core/utils/";
const OWNED_SPECIFIER =
	/(["'`])(better-call|@better-fetch\/fetch|@better-auth\/utils)(\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*)?\1/g;
/** Lines of pnpm-workspace.yaml that pin the vendored packages. */
const OWNED_WORKSPACE_LINE =
	/^[ \t]*(?:- )?'?(?:better-call|@better-fetch\/fetch|@better-auth\/utils)'?(?::.*)?\n|^[ \t]*# better-call has shipped.*\n/gm;

/**
 * Upstream's Agent Auth client packages, vendored here from better-auth/agent-auth,
 * and the hosts of its protocol site and agent directory.
 */
const OWNED_AGENT_NAMES = [
	[/@auth\/agent-cli/g, NPM_SCOPE + "/entro-auth-agent-cli"],
	[/(?<![\w-])@auth\/agent(?![\w-])/g, NPM_SCOPE + "/entro-auth-agent"],
	[/https:\/\/agent-auth\.directory/g, "https://directory.auth.entro314.com"],
	[
		/https:\/\/agent-auth-protocol\.com(?:\/docs\/[a-z#-]+)?/g,
		"https://auth.entro314.com/docs/plugins/agent-auth",
	],
];

/** Files where an owned package's name stands for a package outside this monorepo. */
const NOT_OWNED_FILES = [/^packages\/cli\/test\/upgrade\.test\.ts$/];

/** Where the CLI's `ai` command installs agent skills from and links to. */
const OWN_REPOSITORY = "entro314-labs/entro-auth";

/** This fork's site, which takes the place of better-auth.com. */
const OWN_SITE = "auth.entro314.com";

/** A module specifier of a vendored package, as this fork names it. */
function ownSpecifier(name, subpath, file) {
	if (name !== "@better-auth/utils")
		return OWNED_PACKAGES[name] + (subpath ?? "");
	const entry = subpath ? subpath.slice(1) : "webcrypto";
	if (!file.startsWith("packages/core/src/")) return CORE_UTILS + entry;
	// Inside the core package the utilities are its own modules.
	const relative = posix.relative(
		posix.dirname(file),
		"packages/core/src/utils/" + entry,
	);
	return relative.startsWith(".") ? relative : "./" + relative;
}

/** Points a package.json at the vendored packages. */
function ownDependencies(text, file) {
	let section = null;
	const out = text
		.split("\n")
		.filter((line) => !/^\s*"@better-auth\/utils": "[^"]*",?$/.test(line))
		.map((line) => {
			const opening =
				/^\s*"(dependencies|devDependencies|peerDependencies|optionalDependencies)": \{/.exec(
					line,
				);
			if (opening) {
				section = opening[1];
				return line;
			}
			if (/^\s*\},?$/.test(line)) section = null;
			return line.replace(
				/^(\s*)"(better-call|@better-fetch\/fetch)": "[^"]*"(,?)$/,
				(_, indent, name, comma) =>
					indent +
					'"' +
					OWNED_PACKAGES[name] +
					'": "workspace:' +
					(section === "peerDependencies" ? "^" : "*") +
					'"' +
					comma,
			);
		})
		.join("\n")
		// An entry that was last in its object leaves a trailing comma behind.
		.replace(/,(\n[ \t]*\})/g, "$1");
	if (
		file === "packages/core/package.json" &&
		!out.includes('"@noble/hashes"')
	) {
		// The utilities hash with @noble/hashes.
		return out.replace(
			/^(\s*)"dependencies": \{\n/m,
			(opening, indent) => opening + indent + '  "@noble/hashes": "^2.4.0",\n',
		);
	}
	return out;
}

/**
 * The steps that make this fork independent of upstream's other packages and
 * site; runs after `rename` and `scope`.
 */
export function own(text, file) {
	let out = text;
	if (/(^|\/)package\.json$/.test(file)) out = ownDependencies(out, file);
	if (file === "pnpm-workspace.yaml")
		out = out.replace(OWNED_WORKSPACE_LINE, "");
	if (file === "packages/core/tsconfig.json" && !out.includes("../call/")) {
		// The core package's types name the vendored packages' types.
		out = out.replace(
			/\n\}\n?$/,
			',\n  "references": [\n    {\n      "path": "../call/tsconfig.json"\n    },\n    {\n      "path": "../fetch/tsconfig.json"\n    }\n  ]\n}\n',
		);
	}
	// A command that looks a vendored package up by name.
	out = out.replace(
		/\b((?:pnpm|yarn) why|npm ls) (better-call|@better-fetch\/fetch)(?![\w/-])/g,
		(_, command, name) => command + " " + OWNED_PACKAGES[name],
	);
	for (const [pattern, replacement] of OWNED_AGENT_NAMES) {
		out = out.replace(pattern, replacement);
	}
	if (file === "packages/cli/src/commands/ai.ts") {
		// The agent-auth plugin, its skills and its CLI are vendored here; the
		// CLI's command is `entro-auth-agent`, and the protocol's docs are one page.
		out = out
			.replace(/(?<![\w-])auth-agent(?![\w-])/g, "entro-auth-agent")
			.replace(/\$\{PROTOCOL_URL\}\/docs\/[a-z-]+/g, "${PROTOCOL_URL}")
			.replace('"better-auth/agent-auth"', '"' + OWN_REPOSITORY + '"')
			.replaceAll(
				"https://github.com/better-auth/agent-auth",
				"https://github.com/" +
					OWN_REPOSITORY +
					"/tree/main/packages/agent-auth",
			);
	}
	if (!NOT_OWNED_FILES.some((pattern) => pattern.test(file))) {
		out = out.replace(
			OWNED_SPECIFIER,
			(_, quote, name, subpath) =>
				quote + ownSpecifier(name, subpath, file) + quote,
		);
	}
	return (
		out
			// A host under better-auth.com (dash., kv., mcp., *.) is kept as a host
			// under OWN_SITE; mailboxes (`@better-auth.com`) are left alone.
			.replace(
				/(?<![\w@.*-])((?:(?:[a-z0-9-]+|\*)\.)*)better-auth\.com/g,
				(_, hosts) =>
					hosts === "" || hosts === "www." ? OWN_SITE : hosts + OWN_SITE,
			)
	);
}

function git(...args) {
	return execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
}

function trackedFiles() {
	return git("ls-files", "-z").split("\0").filter(Boolean);
}

/**
 * In the docs' prose, "Better-Auth" and "BetterAuth" are the product's name
 * spelled loosely: they become "Better Auth", which RENAMES turns into
 * "Entro Auth". Code (fenced blocks, inline code) and identifiers that only
 * start with the name (`BetterAuthPlugin`, `<BetterAuthLogo>`) keep their
 * spelling, so RENAMES gives them their camel-case form.
 */
function proseName(text) {
	let fenced = false;
	return text
		.split("\n")
		.map((line) => {
			if (/^\s*(?:```|~~~)/.test(line)) {
				fenced = !fenced;
				return line;
			}
			if (fenced) return line;
			return line
				.split("`")
				.map((part, index) =>
					index % 2 === 1
						? part
						: part.replace(
								/(?<![<{.\w-])(?:Better-Auth|BetterAuth)(?![\w-])/g,
								"Better Auth",
							),
				)
				.join("`");
		})
		.join("\n");
}

export function rename(text, inDocs) {
	const kept = [];
	const patterns = inDocs ? [...PROTECTED, ...PROTECTED_IN_DOCS] : PROTECTED;
	let out = text
		.replace(NPM_FIGURES, "$1@entro314labs/entro-auth")
		.replace(ADDRESS, (match, host) => {
			if (OWN_HOST.test(host)) return match;
			kept.push(match);
			return "\u0000" + (kept.length - 1) + "\u0000";
		});
	for (const pattern of patterns) {
		out = out.replace(pattern, (match) => {
			kept.push(match);
			return "\u0000" + (kept.length - 1) + "\u0000";
		});
	}
	if (inDocs) out = proseName(out);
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
	// oxlint-disable-next-line no-control-regex -- matches control characters on purpose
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

function main() {
	// cspell:ignore unmatch
	for (const path of STRIPPED_PATHS) {
		// Forced: the sync recipe stages upstream's tree first, and git will not
		// otherwise remove a file whose staged content differs from HEAD.
		git("rm", "-r", "-q", "-f", "--ignore-unmatch", "--", path);
	}
	for (const [from, to] of MOVED_FILES) {
		if (!trackedFiles().includes(from)) continue;
		git("rm", "-q", "-f", "--ignore-unmatch", "--", to);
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
			git(
				"mv",
				"packages/better-auth/" + entry,
				"packages/entro-auth/" + entry,
			);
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
				git("rm", "-q", "-f", "--", file);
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
		if (file === ".cspell/custom-words.txt" && !/^entro314labs$/m.test(after)) {
			after = after.replace(/\n*$/, "\nentro314labs\n");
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
		after = own(scope(rename(after, file.startsWith("docs/")), file), file);
		if (after !== before) {
			writeFileSync(file, after);
			changed++;
		}
	}
	console.log("entro-rename: " + changed + " files changed");
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	main();
}
