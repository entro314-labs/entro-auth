import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import prompts from "prompts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Spinner } from "yocto-spinner";
import { upgradeAction } from "../src/commands/upgrade";
import { detectPackageManager } from "../src/utils/check-package-managers";
import { getPackageInfo } from "../src/utils/get-package-info";
import { installDependencies } from "../src/utils/install-dependencies";

// These tests answer prompts as if the run had a terminal.
vi.mock(import("../src/utils/interactive"));

vi.mock(import("../src/version"), () => ({
	cliVersion: "1.7.0-rc.4",
}));
vi.mock(import("../src/utils/check-package-managers"), { spy: true });
vi.mock(import("../src/utils/get-package-info"), { spy: true });
vi.mock(import("../src/utils/install-dependencies"), { spy: true });
vi.mock(import("yocto-spinner"), () => ({
	default: vi.fn(() => {
		const spinner: Spinner = {
			text: "",
			color: "cyan",
			start: vi.fn(() => spinner),
			stop: vi.fn(() => spinner),
			success: vi.fn(() => spinner),
			error: vi.fn(() => spinner),
			warning: vi.fn(() => spinner),
			info: vi.fn(() => spinner),
			clear: vi.fn(() => spinner),
			get isSpinning() {
				return false;
			},
		};
		return spinner;
	}),
}));

const mockDetectPackageManager = vi.mocked(detectPackageManager);
const mockGetPackageInfo = vi.mocked(getPackageInfo);
const mockInstallDependencies = vi.mocked(installDependencies);

describe("upgradeAction", () => {
	beforeEach(() => {
		vi.spyOn(console, "log").mockImplementation(() => {});
		mockGetPackageInfo.mockReturnValue({
			dependencies: {
				"entro-auth": "^1.6.26",
				"@entro-auth/core": "1.7.0-beta.10",
			},
			devDependencies: {
				"@entro-auth/passkey": "~1.6.26",
			},
		});
		mockDetectPackageManager.mockResolvedValue({ packageManager: "pnpm" });
		mockInstallDependencies.mockResolvedValue(true);
	});

	it("upgrades Entro Auth packages to the running CLI version", async () => {
		await upgradeAction({ cwd: process.cwd(), yes: true });

		expect(mockInstallDependencies).toHaveBeenCalledTimes(2);
		expect(mockInstallDependencies).toHaveBeenCalledWith({
			dependencies: ["entro-auth@1.7.0-rc.4", "@entro-auth/core@1.7.0-rc.4"],
			packageManager: "pnpm",
			cwd: process.cwd(),
			type: "prod",
		});
		expect(mockInstallDependencies).toHaveBeenCalledWith({
			dependencies: ["@entro-auth/passkey@1.7.0-rc.4"],
			packageManager: "pnpm",
			cwd: process.cwd(),
			type: "dev",
		});
	});

	/**
	 * @see https://github.com/better-auth/better-auth/pull/11127#discussion_r3920511930
	 */
	it("keeps valid dependencies when another entry is malformed", async () => {
		mockGetPackageInfo.mockReturnValue({
			dependencies: {
				"entro-auth": "^1.6.26",
				invalid: 123,
			},
		});

		await upgradeAction({ cwd: process.cwd(), yes: true });

		expect(mockInstallDependencies).toHaveBeenCalledWith({
			dependencies: ["entro-auth@1.7.0-rc.4"],
			packageManager: "pnpm",
			cwd: process.cwd(),
			type: "prod",
		});
	});

	/**
	 * @see https://github.com/better-auth/better-auth/pull/10760
	 */
	it("upgrades every package in the Changesets fixed release group", async () => {
		const changesetConfig = JSON.parse(
			readFileSync(
				new URL("../../../.changeset/config.json", import.meta.url),
				"utf8",
			),
		) as { fixed: string[][] };
		const releaseTrainPackages = changesetConfig.fixed
			.find((group) => group.includes("entro-auth"))
			?.filter((name) => name !== "auth");

		expect(releaseTrainPackages).toBeDefined();
		mockGetPackageInfo.mockReturnValue({
			dependencies: Object.fromEntries(
				releaseTrainPackages?.map((name) => [name, "1.6.26"]) ?? [],
			),
		});

		await upgradeAction({ cwd: process.cwd(), yes: true });

		expect(mockInstallDependencies).toHaveBeenCalledWith({
			dependencies: releaseTrainPackages?.map((name) => `${name}@1.7.0-rc.4`),
			packageManager: "pnpm",
			cwd: process.cwd(),
			type: "prod",
		});
	});

	it("exits 130 without installing when the upgrade is declined", async () => {
		const exit = vi.spyOn(process, "exit").mockImplementation(() => {
			throw new Error("exit");
		});
		prompts.inject([false]);

		await expect(upgradeAction({ cwd: process.cwd() })).rejects.toThrow("exit");

		expect(exit).toHaveBeenCalledWith(130);
		expect(mockInstallDependencies).not.toHaveBeenCalled();
	});

	it("does not downgrade packages newer than the running CLI", async () => {
		mockGetPackageInfo.mockReturnValue({
			dependencies: {
				"entro-auth": "^1.7.0",
				"@entro-auth/core": "^1.7.0-rc.4",
			},
		});

		await upgradeAction({ cwd: process.cwd(), yes: true });

		expect(mockDetectPackageManager).not.toHaveBeenCalled();
		expect(mockInstallDependencies).not.toHaveBeenCalled();
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/11072
	 */
	it.each(["catalog:", "file:../entro-auth"])(
		"skips unsupported dependency specifier %s",
		async (specifier) => {
			const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
			mockGetPackageInfo.mockReturnValue({
				dependencies: {
					"entro-auth": specifier,
				},
			});

			await upgradeAction({ cwd: process.cwd(), yes: true });

			expect(warning).toHaveBeenCalledWith(
				expect.stringContaining("Automatic upgrades require a semver range"),
			);
			expect(mockDetectPackageManager).not.toHaveBeenCalled();
			expect(mockInstallDependencies).not.toHaveBeenCalled();
		},
	);

	/**
	 * @see https://github.com/better-auth/better-auth/pull/10760
	 */
	it("does not align independently versioned Entro Auth packages", async () => {
		mockGetPackageInfo.mockReturnValue({
			dependencies: {
				"@better-auth/utils": "^0.4.0",
			},
		});

		await upgradeAction({ cwd: process.cwd(), yes: true });

		expect(mockDetectPackageManager).not.toHaveBeenCalled();
		expect(mockInstallDependencies).not.toHaveBeenCalled();
	});

	describe("packages under their names from before 1.9", () => {
		function legacyProject() {
			const cwd = mkdtempSync(path.join(tmpdir(), "entro-upgrade-"));
			writeFileSync(
				path.join(cwd, "package.json"),
				`${JSON.stringify(
					{
						name: "app",
						dependencies: {
							"@entro314labs/entro-auth": "^1.8.0",
							"@entro314labs/entro-auth-passkey": "^1.8.0",
							react: "^19.0.0",
						},
						devDependencies: { "@entro314labs/entro-auth-cli": "^1.8.0" },
					},
					null,
					2,
				)}\n`,
			);
			mkdirSync(path.join(cwd, "src"));
			writeFileSync(
				path.join(cwd, "src", "auth.ts"),
				[
					'import { entroAuth } from "@entro314labs/entro-auth";',
					'import { passkey } from "@entro314labs/entro-auth-passkey";',
					"import { createAuthClient } from '@entro314labs/entro-auth/react';",
				].join("\n"),
			);
			mkdirSync(path.join(cwd, "node_modules", "dep"), { recursive: true });
			writeFileSync(
				path.join(cwd, "node_modules", "dep", "index.js"),
				'require("@entro314labs/entro-auth");',
			);
			mockGetPackageInfo.mockImplementation((dir) =>
				JSON.parse(readFileSync(path.join(dir ?? cwd, "package.json"), "utf8")),
			);
			return cwd;
		}

		it("installs the new names, drops the old ones and rewrites the imports", async () => {
			const cwd = legacyProject();

			await upgradeAction({ cwd, yes: true });

			expect(mockInstallDependencies).toHaveBeenCalledWith({
				dependencies: [
					"entro-auth@1.7.0-rc.4",
					"@entro-auth/passkey@1.7.0-rc.4",
				],
				packageManager: "pnpm",
				cwd,
				type: "prod",
			});
			expect(mockInstallDependencies).toHaveBeenCalledWith({
				dependencies: ["@entro-auth/cli@1.7.0-rc.4"],
				packageManager: "pnpm",
				cwd,
				type: "dev",
			});
			const manifest = JSON.parse(
				readFileSync(path.join(cwd, "package.json"), "utf8"),
			);
			expect(manifest.dependencies).toEqual({ react: "^19.0.0" });
			expect(manifest.devDependencies).toEqual({});
			expect(readFileSync(path.join(cwd, "src", "auth.ts"), "utf8")).toBe(
				[
					'import { entroAuth } from "entro-auth";',
					'import { passkey } from "@entro-auth/passkey";',
					"import { createAuthClient } from 'entro-auth/react';",
				].join("\n"),
			);
			expect(
				readFileSync(path.join(cwd, "node_modules", "dep", "index.js"), "utf8"),
			).toBe('require("@entro314labs/entro-auth");');
		});

		it("restores package.json when the install fails", async () => {
			const cwd = legacyProject();
			const before = readFileSync(path.join(cwd, "package.json"), "utf8");
			mockInstallDependencies.mockRejectedValueOnce(new Error("offline"));
			vi.spyOn(console, "error").mockImplementation(() => {});
			vi.spyOn(process, "exit").mockImplementation(() => {
				throw new Error("exit");
			});

			await expect(upgradeAction({ cwd, yes: true })).rejects.toThrow("exit");

			expect(readFileSync(path.join(cwd, "package.json"), "utf8")).toBe(before);
			expect(readFileSync(path.join(cwd, "src", "auth.ts"), "utf8")).toContain(
				'"@entro314labs/entro-auth"',
			);
		});
	});
});
