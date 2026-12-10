import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import chalk from "chalk";
import { Command } from "commander";
import * as semver from "semver";
import type { PackageJson } from "type-fest";
import yoctoSpinner from "yocto-spinner";
import * as z from "zod";
import changesetConfig from "../../../../.changeset/config.json" with { type: "json" };
import { detectPackageManager } from "../utils/check-package-managers";
import { getPackageInfo } from "../utils/get-package-info";
import { installDependencies } from "../utils/install-dependencies";
import {
	legacyPackageName,
	removeLegacyDependencies,
	rewriteLegacyImports,
} from "../utils/legacy-package-names";
import { prompt } from "../utils/prompt";
import { cliVersion } from "../version";

const dependencyMapSchema = z
	.record(z.string(), z.string().catch(""))
	.catch({});

const fixedReleaseGroup = changesetConfig.fixed.find((group) =>
	group.includes("entro-auth"),
);
if (!fixedReleaseGroup) {
	throw new Error("The Entro Auth fixed release group is not configured.");
}

const SYNCHRONIZED_ENTRO_AUTH_PACKAGES = new Set(
	fixedReleaseGroup.filter((name) => name !== "auth"),
);

function isSynchronizedEntroAuthPackage(name: string): boolean {
	return SYNCHRONIZED_ENTRO_AUTH_PACKAGES.has(name);
}

interface UpgradeEntry {
	name: string;
	current: string;
	target: string;
	depType: "prod" | "dev";
	/** The name the project lists it under, when that is the package's name from before 1.9. */
	legacyName?: string;
}

/** @internal */
export async function upgradeAction(opts: unknown) {
	const options = z
		.object({
			cwd: z.string(),
			yes: z.boolean().optional(),
		})
		.parse(opts);

	const cwd = path.resolve(options.cwd);
	if (!existsSync(cwd)) {
		console.error(`The directory "${cwd}" does not exist.`);
		process.exit(1);
	}

	let packageJson: PackageJson;
	try {
		packageJson = getPackageInfo(cwd);
	} catch {
		console.error(
			`Could not read package.json in "${cwd}". Make sure you are in a project directory.`,
		);
		process.exit(1);
	}

	const deps = dependencyMapSchema.parse(packageJson.dependencies);
	const devDeps = dependencyMapSchema.parse(packageJson.devDependencies);

	const candidates: {
		name: string;
		current: string;
		depType: "prod" | "dev";
	}[] = [];
	// Packages still listed under their names from before 1.9 move to the new names at the CLI's version.
	const renames: UpgradeEntry[] = [];
	for (const name of SYNCHRONIZED_ENTRO_AUTH_PACKAGES) {
		const legacyName = legacyPackageName(name);
		if (!legacyName) continue;
		for (const [map, depType] of [
			[deps, "prod"],
			[devDeps, "dev"],
		] as const) {
			const current = map[legacyName];
			if (current && !current.startsWith("workspace:")) {
				renames.push({
					name,
					current,
					target: cliVersion,
					depType,
					legacyName,
				});
			}
		}
	}

	for (const [name, version] of Object.entries(deps)) {
		if (
			isSynchronizedEntroAuthPackage(name) &&
			!version.startsWith("workspace:")
		) {
			candidates.push({ name, current: version, depType: "prod" });
		}
	}
	for (const [name, version] of Object.entries(devDeps)) {
		if (
			isSynchronizedEntroAuthPackage(name) &&
			!version.startsWith("workspace:")
		) {
			candidates.push({ name, current: version, depType: "dev" });
		}
	}

	if (candidates.length === 0 && renames.length === 0) {
		console.log("No entro-auth packages found in this project.");
		return;
	}

	const spinner = yoctoSpinner({ text: "checking for updates..." }).start();

	const upgrades: UpgradeEntry[] = [...renames];
	const warnings: string[] = [];
	for (const { name, current, depType } of candidates) {
		const currentRange = semver.validRange(current);
		if (!currentRange) {
			warnings.push(
				`Skipped ${name} (${current}). Automatic upgrades require a semver range.`,
			);
			continue;
		}
		const currentVersion = semver.minVersion(currentRange);
		if (currentVersion && semver.lt(currentVersion, cliVersion)) {
			upgrades.push({
				name,
				current,
				target: cliVersion,
				depType,
			});
		}
	}

	spinner.stop();
	for (const warning of warnings) {
		console.warn(chalk.yellow(warning));
	}

	if (upgrades.length === 0) {
		console.log(
			warnings.length > 0
				? "No supported Entro Auth package upgrades were found."
				: "All entro-auth packages are up to date.",
		);
		return;
	}

	console.log(`\nThe following packages can be upgraded:\n`);
	for (const u of upgrades) {
		const from = u.legacyName ? `${u.legacyName}@${u.current}` : u.current;
		console.log(
			`  ${chalk.cyan(u.name)}  ${chalk.gray(from)} ${chalk.white("→")} ${chalk.green(u.target)}`,
		);
	}
	if (renames.length > 0) {
		console.log(
			`\nSince 1.9 the packages are published as entro-auth and @entro-auth/*. The old names are removed from package.json and import paths in your source files are rewritten.`,
		);
	}
	console.log();

	let confirmed = options.yes;
	if (!confirmed) {
		const response = await prompt(
			{
				type: "confirm",
				name: "confirmed",
				message: "Do you want to upgrade these packages?",
				initial: true,
			},
			{
				action: "install these upgrades",
				input: "--yes",
			},
		);
		confirmed = response.confirmed;
	}

	if (!confirmed) {
		console.log("Upgrade cancelled.");
		process.exit(130);
	}

	const { packageManager } = await detectPackageManager(cwd, packageJson);
	const prodUpgrades = upgrades
		.filter((u) => u.depType === "prod")
		.map((u) => `${u.name}@${u.target}`);
	const devUpgrades = upgrades
		.filter((u) => u.depType === "dev")
		.map((u) => `${u.name}@${u.target}`);

	const legacyNames = renames.flatMap((u) =>
		u.legacyName ? [u.legacyName] : [],
	);
	const originalManifest =
		legacyNames.length > 0 ? removeLegacyDependencies(cwd, legacyNames) : null;

	const installSpinner = yoctoSpinner({
		text: "installing updates...",
	}).start();

	try {
		if (prodUpgrades.length > 0) {
			await installDependencies({
				dependencies: prodUpgrades,
				packageManager,
				cwd,
				type: "prod",
			});
		}
		if (devUpgrades.length > 0) {
			await installDependencies({
				dependencies: devUpgrades,
				packageManager,
				cwd,
				type: "dev",
			});
		}
		installSpinner.stop();
		console.log(chalk.green("Successfully upgraded entro-auth packages."));
	} catch (error) {
		installSpinner.stop();
		if (originalManifest !== null) {
			writeFileSync(path.join(cwd, "package.json"), originalManifest);
		}
		console.error("Failed to install updates:", error);
		process.exit(1);
	}

	if (renames.length > 0) {
		const rewritten = rewriteLegacyImports(cwd);
		console.log(
			rewritten.length > 0
				? `Updated the import paths in ${rewritten.length} file${rewritten.length === 1 ? "" : "s"}:\n${rewritten.map((file) => `  ${file}`).join("\n")}`
				: "No source files imported the old package names.",
		);
	}
}

export const upgrade = new Command("upgrade")
	.description("Upgrade entro-auth packages to the running CLI version")
	.option(
		"-c, --cwd <cwd>",
		"the working directory. defaults to the current directory.",
		process.cwd(),
	)
	.option(
		"-y, --yes",
		"automatically accept and upgrade without prompting",
		false,
	)
	.action(upgradeAction);
