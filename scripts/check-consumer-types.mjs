#!/usr/bin/env node
/**
 * Checks that an application can export its auth instance from a package
 * built with `declaration: true`.
 *
 * The compiler has to write the instance's type down, and it can name only
 * what the application's own dependencies export. A type that reaches the
 * instance from a dependency of ours (`zod`, `@entro-auth/call`,
 * `@simplewebauthn/server`) under a name our packages do not export fails
 * there with TS2883 or TS4023. Inside this workspace every package is one
 * symlink away, so nothing here fails: it shows only against the packed
 * packages in an install of their own.
 *
 * So this packs every package as a release does, installs the tarballs in a
 * folder outside the workspace that depends on our packages only, and
 * compiles one file a plugin package with the workspace's compiler. It also
 * reads the declarations that come out: an import of a package the
 * application does not depend on would be `any` to whoever imports them.
 *
 * A second program imports `entroAuth` from the minimal entry and its plugins
 * from their own paths, and never the main entry: what the compiler can name
 * depends on what the application imports.
 *
 * The folder has no types of Bun, of Node.js or of any database driver, so
 * one more file checks that the options are still typed there: a type of
 * ours that imports from a module the application lacks is an error type,
 * which takes any value and says nothing.
 *
 * Run it after `pnpm build`, before a release. `--keep` leaves the folder
 * in place.
 */
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const keep = process.argv.includes("--keep");
const work = mkdtempSync(join(tmpdir(), "entro-consumer-"));

function run(command, args, options = {}) {
	return spawnSync(command, args, { encoding: "utf8", ...options });
}

const tarballs = {};
for (const dir of readdirSync("packages")) {
	const manifest = `packages/${dir}/package.json`;
	if (!existsSync(manifest)) continue;
	const { name, private: isPrivate } = JSON.parse(
		readFileSync(manifest, "utf8"),
	);
	if (isPrivate) continue;
	if (!existsSync(`packages/${dir}/dist`)) {
		console.error(`${name} is not built. Run \`pnpm build\` first.`);
		process.exit(1);
	}
	const destination = join(work, "tarballs", dir);
	const packed = run("pnpm", ["pack", "--pack-destination", destination], {
		cwd: resolve("packages", dir),
	});
	if (packed.status !== 0) {
		console.error(packed.stdout + packed.stderr);
		process.exit(packed.status ?? 1);
	}
	const [tarball] = readdirSync(destination);
	tarballs[name] = `file:${join(destination, tarball)}`;
}

/**
 * One file a plugin package, so a failure names the package it comes from.
 * The plugins of the main package share the first file.
 */
const plugins = {
	main: {
		imports: [
			`import { accountEvents, additionalEmails, admin, anonymous, bearer, captcha, customSession, deviceAuthorization, emailOTP, genericOAuth, haveIBeenPwned, jwt, magicLink, multiSession, oneTimeToken, openAPI, organization, outbox, phoneNumber, twoFactor, username, waitlist } from "entro-auth/plugins";`,
		],
		list: [
			"organization({ teams: { enabled: true } })",
			"twoFactor()",
			"jwt()",
			"emailOTP({ async sendVerificationOTP() {} })",
			"magicLink({ async sendMagicLink() {} })",
			"admin()",
			"anonymous()",
			"bearer()",
			"username()",
			"phoneNumber()",
			"multiSession()",
			"oneTimeToken()",
			"openAPI()",
			"haveIBeenPwned()",
			"deviceAuthorization({})",
			"genericOAuth({ config: [] })",
			'captcha({ provider: "cloudflare-turnstile", secretKey: "x" })',
			"waitlist({ async sendInvitation() {} })",
			"outbox()",
			'accountEvents({ url: "https://example.com", secret: "whsec_AAAA" })',
			"additionalEmails({ async sendVerificationCode() {} })",
			"customSession(async ({ user, session }) => ({ user, session, extra: 1 }))",
		],
	},
	"agent-auth": { name: "agentAuth", call: "agentAuth()" },
	"api-key": { name: "apiKey", call: "apiKey()" },
	ciba: { name: "ciba", call: "ciba({} as Parameters<typeof ciba>[0])" },
	cimd: { name: "cimd", call: "cimd({} as Parameters<typeof cimd>[0])" },
	cloudflare: { name: "cloudflare", call: "cloudflare()" },
	expo: { name: "expo", call: "expo()" },
	i18n: { name: "i18n", call: "i18n({ translations: {} })" },
	infra: {
		imports: ['import { dash, sentinel } from "@entro-auth/infra";'],
		list: ["dash()", "sentinel()"],
	},
	mcp: { name: "mcp", call: "mcp({} as Parameters<typeof mcp>[0])" },
	"oauth-provider": {
		name: "oauthProvider",
		call: 'oauthProvider({ loginPage: "/login", consentPage: "/consent" })',
	},
	opsisid: {
		name: "opsisid",
		call: "opsisid({} as Parameters<typeof opsisid>[0])",
	},
	passkey: { name: "passkey", call: "passkey()" },
	"saml-idp": {
		name: "samlIdp",
		call: "samlIdp({} as Parameters<typeof samlIdp>[0])",
	},
	scim: { name: "scim", call: "scim({} as Parameters<typeof scim>[0])" },
	"scim-provisioning": {
		name: "scimProvisioning",
		call: "scimProvisioning({} as Parameters<typeof scimProvisioning>[0])",
	},
	sso: { name: "sso", call: "sso()" },
};

const dependencies = [
	"entro-auth",
	"@entro-auth/drizzle-adapter",
	...Object.keys(plugins)
		.filter((key) => key !== "main")
		.map((key) => `@entro-auth/${key}`),
];

const app = join(work, "app");
mkdirSync(join(app, "src"), { recursive: true });
for (const [key, plugin] of Object.entries(plugins)) {
	const imports = plugin.imports ?? [
		`import { ${plugin.name} } from "@entro-auth/${key}";`,
	];
	const list = plugin.list ?? [plugin.call];
	writeFileSync(
		join(app, "src", `${key}.ts`),
		`import { entroAuth } from "entro-auth";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
${imports.join("\n")}

export const auth = entroAuth({
	baseURL: "http://localhost:3000",
	secret: "x".repeat(40),
	database: drizzleAdapter({}, { provider: "pg" }),
	plugins: [
		${list.join(",\n\t\t")},
	],
});
`,
	);
}
writeFileSync(
	join(app, "src", "options.ts"),
	`import type { EntroAuthOptions } from "entro-auth";

// @ts-expect-error a number is not a database
export const database: EntroAuthOptions = { database: 42 };
// @ts-expect-error nor is it a list of plugins
export const plugins: EntroAuthOptions = { plugins: 42 };
`,
);
mkdirSync(join(app, "minimal"), { recursive: true });
writeFileSync(
	join(app, "minimal", "auth.ts"),
	`import { entroAuth } from "entro-auth/minimal";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import { emailOTP } from "entro-auth/plugins/email-otp";
import { jwt } from "entro-auth/plugins/jwt";
import { organization } from "entro-auth/plugins/organization";
import { twoFactor } from "entro-auth/plugins/two-factor";

export const auth = entroAuth({
	baseURL: "http://localhost:3000",
	secret: "x".repeat(40),
	database: drizzleAdapter({}, { provider: "pg" }),
	plugins: [
		jwt(),
		organization(),
		twoFactor(),
		emailOTP({ async sendVerificationOTP() {} }),
	],
});
`,
);
writeFileSync(
	join(app, "tsconfig.minimal.json"),
	JSON.stringify(
		{
			extends: "./tsconfig.json",
			compilerOptions: { outDir: "./dist-minimal", rootDir: "./minimal" },
			include: ["minimal/**/*"],
		},
		null,
		2,
	),
);
writeFileSync(
	join(app, "package.json"),
	JSON.stringify(
		{
			name: "consumer",
			private: true,
			type: "module",
			dependencies: Object.fromEntries(
				dependencies.map((name) => [name, tarballs[name]]),
			),
		},
		null,
		2,
	),
);
// Its own workspace root, so that the packages our packages depend on come
// from the tarballs too, and nothing is hoisted where the application could
// reach it.
writeFileSync(
	join(app, "pnpm-workspace.yaml"),
	`overrides:\n${Object.entries(tarballs)
		.map(([name, tarball]) => `  '${name}': '${tarball}'\n`)
		.join("")}`,
);
writeFileSync(
	join(app, "tsconfig.json"),
	JSON.stringify(
		{
			compilerOptions: {
				target: "esnext",
				module: "nodenext",
				moduleResolution: "nodenext",
				strict: true,
				exactOptionalPropertyTypes: true,
				declaration: true,
				isolatedModules: true,
				skipLibCheck: true,
				outDir: "./dist",
				rootDir: "./src",
				types: [],
			},
			include: ["src/**/*"],
		},
		null,
		2,
	),
);

const installed = run("pnpm", ["install", "--no-frozen-lockfile"], {
	cwd: app,
});
if (installed.status !== 0) {
	console.error(installed.stdout + installed.stderr);
	console.error(`The install failed. The folder is ${work}`);
	process.exit(installed.status ?? 1);
}

/**
 * What is wrong with the declarations the application itself emitted.
 *
 * A package whose own declarations do not resolve does not fail the
 * application's compile: library files are not checked, the types the
 * compiler cannot work out become \`any\`, and no error is raised for an
 * expression that involves one. The application then exports an instance
 * whose \`api\` is untyped, and the only trace is in what it emits: a name
 * that points nowhere. So the emitted files are checked as source, each on
 * its own, without checking the libraries they import.
 */
function declarationProblems(project, output) {
	const name = `tsconfig.${output}.declarations.json`;
	writeFileSync(
		join(app, name),
		JSON.stringify({
			extends: `./${project}`,
			compilerOptions: {
				noEmit: true,
				declaration: false,
				isolatedModules: false,
				skipLibCheck: false,
				rootDir: ".",
				// The folder a project writes to is left out of what it reads.
				outDir: "./declarations-check",
			},
			include: [`${output}/**/*.d.ts`],
			exclude: [],
		}),
	);
	const checked = run(resolve("node_modules/.bin/tsc"), ["-p", name], {
		cwd: app,
	});
	// With library files checked, the compiler also reports what is wrong
	// inside other people's packages. Only the application's own files count.
	const lines = (checked.stdout + checked.stderr).split("\n");
	// A line without a file is about the check itself: it did not run.
	const broken = lines.filter((line) => line.startsWith("error TS"));
	if (broken.length > 0) return broken;
	return lines
		.filter((line) => line.startsWith(`${output}/`))
		.map((line) =>
			line.replace(/\(\d+,\d+\): error TS\d+:/, " does not hold together:"),
		);
}

const failures = [];
for (const [project, output] of [
	["tsconfig.json", "dist"],
	["tsconfig.minimal.json", "dist-minimal"],
]) {
	const compiled = run(resolve("node_modules/.bin/tsc"), ["-p", project], {
		cwd: app,
	});
	if (compiled.status !== 0) {
		failures.push(...(compiled.stdout + compiled.stderr).trim().split("\n"));
		continue;
	}
	for (const file of readdirSync(join(app, output))) {
		if (!file.endsWith(".d.ts")) continue;
		const declaration = readFileSync(join(app, output, file), "utf8");
		const foreign = new Set();
		for (const [, specifier] of declaration.matchAll(
			/(?:import\(|from )"([^"]+)"/g,
		)) {
			const known = dependencies.some(
				(name) => specifier === name || specifier.startsWith(`${name}/`),
			);
			if (!known) foreign.add(specifier);
		}
		for (const specifier of foreign) {
			failures.push(
				`${output}/${file} imports "${specifier}", which the application does not depend on`,
			);
		}
	}
	// One line a file is enough to say which package to look at.
	const seen = new Set();
	for (const problem of declarationProblems(project, output)) {
		const file = problem.slice(0, problem.indexOf(" "));
		if (seen.has(file)) continue;
		seen.add(file);
		failures.push(problem);
	}
}

if (failures.length > 0) {
	// The compiler prints the path of the install in each message; the name
	// and the package are what matters.
	for (const failure of failures) console.error(failure.slice(0, 400));
	console.error(
		`\nAn application cannot export its auth instance. The folder is ${work}`,
	);
	process.exit(1);
}
if (keep) console.log(`The folder is ${work}`);
else rmSync(work, { recursive: true, force: true });
console.log(
	`An application can export its auth instance (${Object.keys(plugins).length + 2} files compiled against the packed packages).`,
);
