import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import { tempDir } from "./saml-idp-utils";
import { cliPath } from "./utils";

const packageRoot = path.resolve(import.meta.dirname, "..");
const workspaceSamlIdp = path.resolve(packageRoot, "..", "saml-idp");

function link(target: string, at: string) {
	fs.mkdirSync(path.dirname(at), { recursive: true });
	fs.symlinkSync(target, at, "junction");
}

/** The built CLI as a package manager installs it: with its own dependencies and nothing else. */
function installCli() {
	const { dir } = tempDir();
	const modules = path.join(dir, "node_modules");
	const cli = path.join(modules, "@entro-auth", "cli");
	fs.cpSync(path.dirname(cliPath), path.join(cli, "dist"), { recursive: true });
	fs.copyFileSync(
		path.join(packageRoot, "package.json"),
		path.join(cli, "package.json"),
	);
	for (const name of Object.keys(packageJson.dependencies))
		link(
			fs.realpathSync(path.join(packageRoot, "node_modules", name)),
			path.join(modules, name),
		);
	return path.join(cli, "dist", "index.mjs");
}

/** An application of its own, away from the CLI. */
function createProject(files: Record<string, string> = {}) {
	const { dir } = tempDir();
	const all = { "package.json": "{}", ...files };
	for (const [name, content] of Object.entries(all)) {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
	}
	return dir;
}

/** A project whose `@entro-auth/saml-idp` has these entries. */
const projectWith = (exports: object, tools = "") =>
	createProject({
		"node_modules/@entro-auth/saml-idp/package.json": JSON.stringify({
			name: "@entro-auth/saml-idp",
			version: "2.4.0",
			type: "module",
			exports,
		}),
		"node_modules/@entro-auth/saml-idp/index.js": "",
		"node_modules/@entro-auth/saml-idp/tools.js": tools,
	});

const run = (cli: string, cwd: string, ...args: string[]) =>
	spawnSync(process.execPath, [cli, ...args], {
		cwd,
		encoding: "utf8",
		// The vitest command pnpm makes sets NODE_PATH to the workspace's packages, the missing one too.
		env: { ...process.env, FORCE_COLOR: "0", NODE_PATH: "" },
	});

const keygen = ["saml-idp", "keygen", "--cert-out", "idp.crt", "--print-key"];

describe("saml-idp without @entro-auth/saml-idp installed", () => {
	it("says which package to add and how, and exits with 2", () => {
		const cwd = createProject();
		const result = run(installCli(), cwd, ...keygen);
		expect(result.stderr).toBe(
			[
				"Error: the saml-idp commands need the package @entro-auth/saml-idp, which is not installed.",
				"In a project, add it and run the command there:",
				"  npm install @entro-auth/saml-idp   (or pnpm add, yarn add, bun add)",
				"Anywhere else, have npx fetch both packages:",
				"  npx -p @entro-auth/cli@latest -p @entro-auth/saml-idp@latest entro-auth saml-idp ...",
				"",
			].join("\n"),
		);
		expect(result.stdout).toBe("");
		expect(result.status).toBe(2);
		expect(fs.existsSync(path.join(cwd, "idp.crt"))).toBe(false);
	});

	it("still shows the help of the commands, and runs the others", () => {
		const cli = installCli();
		const cwd = createProject();
		const help = run(cli, cwd, "saml-idp", "--help");
		expect(help.stdout).toContain("sp-from-metadata");
		expect(help.status).toBe(0);
		const keygenHelp = run(cli, cwd, "saml-idp", "keygen", "--help");
		expect(keygenHelp.stdout).toContain("--cert-out");
		expect(keygenHelp.status).toBe(0);

		expect(run(cli, cwd, "--version").stdout.trim()).toBe(packageJson.version);
		const secret = run(cli, cwd, "secret");
		expect(secret.stdout).toContain("ENTRO_AUTH_SECRET=");
		expect(secret.status).toBe(0);
		// Loads every module a command that reads the configuration needs.
		const migrate = run(cli, cwd, "migrate");
		expect(migrate.stdout + migrate.stderr).toContain(
			"No configuration file found",
		);
	});
});

describe("saml-idp with the @entro-auth/saml-idp of the project it runs in", () => {
	it("uses it when the CLI has none of its own, as under npx", () => {
		const cwd = createProject();
		link(
			workspaceSamlIdp,
			path.join(cwd, "node_modules", "@entro-auth", "saml-idp"),
		);
		const nested = path.join(cwd, "src");
		fs.mkdirSync(nested);
		const result = run(installCli(), nested, ...keygen);
		expect(result.stdout).toContain("-----BEGIN PRIVATE KEY-----");
		expect(result.status).toBe(0);
	});

	it("looks in the --cwd of check-config, not where the shell is", () => {
		const cwd = createProject({
			"auth.ts": `import { samlIdp } from "@entro-auth/saml-idp";
import { entroAuth } from "entro-auth";
export const auth = entroAuth({
	secret: "test-secret-that-is-at-least-32-characters-long",
	plugins: [samlIdp({ entityId: "x", loginPage: "//evil.example", signing: { managed: true }, serviceProviders: [] })],
});`,
		});
		for (const [name, target] of [
			["@entro-auth/saml-idp", workspaceSamlIdp],
			["entro-auth", path.resolve(workspaceSamlIdp, "..", "entro-auth")],
		] as const)
			link(target, path.join(cwd, "node_modules", name));
		const elsewhere = createProject();
		const result = run(
			installCli(),
			elsewhere,
			"saml-idp",
			"check-config",
			"--cwd",
			cwd,
		);
		expect(result.stdout).toContain("✗ loginPage: ");
		expect(result.status).toBe(1);
	});

	it.each([
		["has no /tools entry", { ".": "./index.js" }],
		["lacks something the commands use", { "./tools": "./tools.js" }],
	])("names the version it needs when that one %s", (_, exports) => {
		const result = run(installCli(), projectWith(exports), ...keygen);
		expect(result.stderr).toContain(
			`the installed @entro-auth/saml-idp does not fit this CLI: the saml-idp commands need version ${packageJson.version} of it.`,
		);
		expect(result.stderr).toContain(
			`npm install @entro-auth/saml-idp@${packageJson.version} `,
		);
		expect(result.stdout).toBe("");
		expect(result.status).toBe(2);
	});

	it("does not call a broken installation a missing package", () => {
		const cwd = projectWith(
			{ "./tools": "./tools.js" },
			'import "a-package-that-is-gone";',
		);
		const result = run(installCli(), cwd, ...keygen);
		expect(result.stderr).toContain("cannot load @entro-auth/saml-idp");
		expect(result.stderr).toContain("a-package-that-is-gone");
		expect(result.stderr).not.toContain("npm install");
		expect(result.status).toBe(2);
	});
});
