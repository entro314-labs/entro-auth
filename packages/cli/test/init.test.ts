import { exec as execMock } from "node:child_process";
import path from "node:path";
import { vol } from "memfs";
import prompts from "prompts";
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { initAction } from "../src/commands/init";
import { generateDrizzleSchema } from "../src/generators/drizzle";
import { detectPackageManager } from "../src/utils/check-package-managers";
import { getPackageInfo, hasDependency } from "../src/utils/get-package-info";
import { installDependencies } from "../src/utils/install-dependencies";
import { testWithTmpDir } from "./test-utils";

// These tests answer prompts as if the run had a terminal.
vi.mock(import("../src/utils/interactive"));

vi.mock(import("../src/version"), () => ({
	cliVersion: "1.0.0",
}));

const fs = vol.promises;
vi.mock("node:fs", () => ({
	...vol,
	default: vol,
}));
vi.mock("node:fs/promises", () => ({
	...vol.promises,
	default: vol.promises,
}));

// Mock all external dependencies
vi.mock("prompts", () => ({
	default: vi.fn(),
}));
vi.mock("node:child_process", () => ({
	exec: vi.fn(),
}));
vi.mock("../src/utils/get-package-info", () => {
	const mockGetPackageInfo = vi.fn();

	mockGetPackageInfo.mockResolvedValue({
		name: "auth",
		version: "1.0.0",
	});
	return {
		getPackageInfo: mockGetPackageInfo,
		hasDependency: vi.fn(),
	};
});
vi.mock("../src/utils/check-package-managers", async () => {
	const actual = await vi.importActual<
		typeof import("../src/utils/check-package-managers")
	>("../src/utils/check-package-managers");
	return {
		...actual,
		detectPackageManager: vi.fn(),
		getPkgManagerStr: vi.fn(({ packageManager }) => packageManager),
	};
});
vi.mock("../src/utils/install-dependencies", () => ({
	installDependencies: vi.fn(),
}));
vi.mock("../src/generators/drizzle", () => ({
	generateDrizzleSchema: vi.fn(),
}));

// Type the mocked functions
const mockPrompts = vi.mocked(prompts);
const mockExec = vi.mocked(execMock);
const mockGetPackageInfo = vi.mocked(getPackageInfo);
const mockHasDependency = vi.mocked(hasDependency);
const mockDetectPackageManager = vi.mocked(detectPackageManager);
const mockInstallDependencies = vi.mocked(installDependencies);
const mockGenerateDrizzleSchema = vi.mocked(generateDrizzleSchema);

describe("initAction", () => {
	let originalExit: typeof process.exit;
	let _originalCwd: string;

	beforeEach(async () => {
		// Save original process.exit and cwd
		originalExit = process.exit;
		_originalCwd = process.cwd();

		// Mock process.exit to prevent tests from exiting
		vi.spyOn(process, "exit").mockImplementation((code) => code as never);

		// Mock console methods to reduce noise
		vi.spyOn(console, "log").mockImplementation(() => {});
		vi.spyOn(console, "error").mockImplementation(() => {});
		vi.spyOn(console, "warn").mockImplementation(() => {});

		// Reset all mocks
		vi.clearAllMocks();

		mockGetPackageInfo.mockResolvedValue({
			name: "test-project",
			version: "1.0.0",
		});
		mockHasDependency.mockResolvedValue(false);
		mockDetectPackageManager.mockResolvedValue({
			packageManager: "npm",
			version: "10.0.0",
		});

		mockInstallDependencies.mockResolvedValue(false);

		mockExec.mockImplementation((_command, _options, callback) => {
			if (callback) {
				callback(null, { stdout: "", stderr: "" } as any, "");
			}
			return {} as any;
		});
	});

	afterEach(() => {
		// Restore original functions
		process.exit = originalExit;
		vi.restoreAllMocks();
	});

	testWithTmpDir(
		"should complete full init flow with database setup",
		async ({ tmp, skip }) => {
			// Setup: Create package.json
			const packageJson = {
				name: "test-project",
				version: "1.0.0",
			};
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify(packageJson),
			);

			// Mock all prompts in order
			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				// Install Entro Auth
				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}

				// Create .env file - confirm() wrapper returns value directly
				if (question.message?.includes("set environment variables")) {
					return { value: true };
				}
				// Handle confirm prompts (they use type: "confirm" and return { value: boolean })
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}

				// Auth config file path
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "src/lib/auth.ts" };
				}

				if (question.message?.includes("Select the plugins")) {
					return { value: [] }; // no plugins
				}

				// Database selection
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.message?.includes("Select the database dialect")) {
					return { value: "drizzle-postgresql" };
				}

				// Install database dependencies
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: true };
				}

				// Generate schema
				if (question.name === "shouldGenerate") {
					return { shouldGenerate: true };
				}

				// Email & password
				if (question.message?.includes("email & password")) {
					return { value: true };
				}

				// Social providers
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}

				// Auth client
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				// Route handler
				if (question.message?.includes("route handler")) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}

				return {};
			});

			// Mock schema generation
			mockGenerateDrizzleSchema.mockResolvedValue({
				code: "export const schema = {};",
				fileName: "auth-schema.ts",
				overwrite: false,
			});

			// Run init action
			await initAction({
				cwd: tmp,
			});

			// Assertions
			expect(mockHasDependency).toHaveBeenCalledWith(packageJson, "entro-auth");
			expect(mockInstallDependencies).toHaveBeenCalledWith(
				expect.objectContaining({
					cwd: path.resolve(tmp),
					dependencies: expect.arrayContaining(["entro-auth"]),
				}),
			);

			// Check that auth config file was created
			const authConfigPath = path.join(tmp, "src/lib/auth.ts");
			const authConfigExists = await fs
				.access(authConfigPath)
				.then(() => true)
				.catch(() => false);
			expect(authConfigExists).toBe(true);

			// Check that .env file was created
			const envPath = path.resolve(path.join(tmp, ".env"));
			const envExists = await fs
				.access(envPath)
				.then(() => true)
				.catch(() => false);
			expect(envExists).toBe(true);

			const envContent = await fs.readFile(envPath, "utf-8");

			const line = envContent
				.toString()
				.split("\n")
				.find((l) => l.startsWith("ENTRO_AUTH_SECRET="));

			expect(line).toBeDefined();

			const secret = line!.split("=")[1]?.replaceAll('"', "").trim();

			expect(secret).toBeDefined();
			expect(secret!.length).toBeGreaterThanOrEqual(64); // 64 characters 32 hex bytes
		},
	);

	testWithTmpDir(
		"should write files only at the end, before installing dependencies",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			const callOrder: Array<{ type: "writeFile" | "installDependencies" }> =
				[];

			const originalWriteFile = vol.promises.writeFile.bind(vol.promises);
			vi.spyOn(vol.promises, "writeFile").mockImplementation(
				async (...args: Parameters<typeof vol.promises.writeFile>) => {
					callOrder.push({ type: "writeFile" });
					return originalWriteFile(...args);
				},
			);

			mockInstallDependencies.mockImplementation(async () => {
				callOrder.push({ type: "installDependencies" });
				return false;
			});

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (question.message?.includes("set environment variables")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "test-secret-123" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "src/lib/auth.ts" };
				}
				if (question.message?.includes("Select the plugins")) {
					return { value: [] };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.message?.includes("Select the database dialect")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: true };
				}
				if (question.name === "shouldGenerate") {
					return { shouldGenerate: true };
				}
				if (question.message?.includes("email & password")) {
					return { value: true };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}
				if (question.message?.includes("route handler")) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				return {};
			});

			mockGenerateDrizzleSchema.mockResolvedValue({
				code: "export const schema = {};",
				fileName: "auth-schema.ts",
				overwrite: false,
			});

			await initAction({ cwd: tmp });

			const writeFileIndices: number[] = [];
			callOrder.forEach((c, i) => {
				if (c.type === "writeFile") writeFileIndices.push(i);
			});
			const firstInstallIndex = callOrder.findIndex(
				(c) => c.type === "installDependencies",
			);

			expect(writeFileIndices.length).toBeGreaterThan(0);
			expect(firstInstallIndex).toBeGreaterThanOrEqual(0);

			const lastWriteFileIndex = writeFileIndices.at(-1)!;
			expect(lastWriteFileIndex).toBeLessThan(firstInstallIndex);
		},
	);

	testWithTmpDir(
		"should handle stateless mode (no database)",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "stateless" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			// Should not call database-related functions
			expect(mockGenerateDrizzleSchema).not.toHaveBeenCalled();
		},
	);

	testWithTmpDir(
		"should tell the user to register the React Router route handler",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			mockHasDependency.mockImplementation(
				(_packageJson, dependency) => dependency === "react-router",
			);
			await fs.writeFile(
				path.join(tmp, "tsconfig.json"),
				JSON.stringify({ compilerOptions: { paths: { "~/*": ["./app/*"] } } }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "app/lib/auth.server.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "app/routes/api.auth.$.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "stateless" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			const routeCode = await fs.readFile(
				path.join(tmp, "app/routes/api.auth.$.ts"),
				"utf-8",
			);
			expect(routeCode).toContain(`import { auth } from "~/lib/auth.server";`);
			expect(routeCode).toContain(
				`import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";`,
			);
			const output = vi.mocked(console.log).mock.calls.flat().join("\n");
			expect(output).toContain("app/routes.ts");
			expect(output).not.toContain("normalizedBasePath");
		},
	);

	testWithTmpDir("should handle existing auth config file", async ({ tmp }) => {
		await fs.writeFile(
			path.join(tmp, "package.json"),
			JSON.stringify({ name: "test-project", version: "1.0.0" }),
		);

		// Create existing auth config - use one of the possible paths that init checks
		// The init command checks possibleAuthConfigPaths, which includes "src/lib/auth.ts"
		await fs.mkdir(path.join(tmp, "src/lib"), { recursive: true });
		const existingAuthPath = path.join(tmp, "src/lib/auth.ts");
		const originalContent = "export const auth = entroAuth({});";
		await fs.writeFile(existingAuthPath, originalContent);

		// Mock prompts - should not be called for auth config since it exists
		mockPrompts.mockImplementation(async (questions: any) => {
			const question = Array.isArray(questions) ? questions[0] : questions;

			// Handle other prompts that might be called
			if (question.message?.includes("install entro-auth")) {
				return { value: true };
			}
			if (
				question.type === "confirm" &&
				question.message?.includes(".env file")
			) {
				return { value: false };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "skip" };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("route handler")
			) {
				return { filePath: "src/app/api/auth/[...all]/route.ts" };
			}

			return {};
		});

		await initAction({ cwd: tmp });

		// An auth config the app already has is the app's own: init leaves it
		// byte for byte, and asks nothing that would only feed a new one.
		const authConfigContent = await fs.readFile(existingAuthPath, "utf-8");
		expect(authConfigContent).toBe(originalContent);
		const askedMessages = mockPrompts.mock.calls.map(([questions]) => {
			const question = Array.isArray(questions) ? questions[0] : questions;
			return String(question?.message ?? "");
		});
		expect(askedMessages.some((m) => m.includes("configure a database"))).toBe(
			false,
		);
		expect(askedMessages.some((m) => m.includes("social providers"))).toBe(
			false,
		);
	});

	testWithTmpDir(
		"writes the Pages Router handler for a Next.js project with pages/",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({
					name: "test-project",
					version: "1.0.0",
					dependencies: { next: "16.0.0" },
				}),
			);
			await fs.mkdir(path.join(tmp, "pages"), { recursive: true });
			mockHasDependency.mockImplementation(
				(_packageJson, dependency) => dependency === "next",
			);
			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;
				if (question.message?.includes("install entro-auth")) {
					return { value: false };
				}
				if (question.message?.includes("environment variables")) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "lib/auth.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "skip" };
				}
				if (question.type === "confirm" && question.name === "value") {
					return { value: false };
				}
				return { [question.name]: question.initial };
			});

			await initAction({ cwd: tmp });

			const handler = await fs.readFile(
				path.join(tmp, "pages/api/auth/[...all].ts"),
				"utf-8",
			);
			expect(handler).toContain(
				'import { toNodeHandler } from "entro-auth/node"',
			);
			expect(handler).toContain(
				"export const config = { api: { bodyParser: false } }",
			);
			expect(handler).toContain("export default toNodeHandler(auth.handler)");
			expect(handler).not.toContain("toNextJsHandler");
		},
	);

	testWithTmpDir("never asks to open an onboarding page", async ({ tmp }) => {
		await fs.writeFile(
			path.join(tmp, "package.json"),
			JSON.stringify({ name: "test-project", version: "1.0.0" }),
		);
		mockPrompts.mockImplementation(async (questions: any) => {
			const question = Array.isArray(questions) ? questions[0] : questions;
			if (question.message?.includes("install entro-auth")) {
				return { value: false };
			}
			if (question.message?.includes("environment variables")) {
				return { value: false };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "skip" };
			}
			if (question.type === "confirm" && question.name === "value") {
				return { value: false };
			}
			return { [question.name]: question.initial };
		});

		await initAction({ cwd: tmp });

		const asked = mockPrompts.mock.calls.map(([questions]) => {
			const question = Array.isArray(questions) ? questions[0] : questions;
			return (
				String(question?.name ?? "") + " " + String(question?.message ?? "")
			);
		});
		expect(
			asked.some((q) => /connect|onboarding|infrastructure/i.test(q)),
		).toBe(false);
		const output = vi.mocked(console.log).mock.calls.flat().join("\n");
		expect(output).toContain("Project setup complete");
	});

	testWithTmpDir("should handle cancellation gracefully", async ({ tmp }) => {
		await fs.writeFile(
			path.join(tmp, "package.json"),
			JSON.stringify({ name: "test-project", version: "1.0.0" }),
		);

		// Mock prompts to simulate cancellation
		// Note: The actual code has a bug where it doesn't check for null before destructuring
		// For testing, we'll make the first prompt return null to trigger cancellation handling
		let callCount = 0;
		mockPrompts.mockImplementation(async (questions: any): Promise<any> => {
			callCount++;
			// Return null on first call to simulate cancellation
			if (callCount === 1) {
				return null as any;
			}
			return {};
		});

		const _exitSpy = vi.spyOn(process, "exit");

		// The code will throw when trying to destructure null, so we expect it to fail
		// This test documents the current behavior - the code should be fixed to handle null properly
		await expect(initAction({ cwd: tmp })).rejects.toThrow();
	});

	testWithTmpDir("should handle missing package.json", async ({ tmp }) => {
		mockGetPackageInfo.mockReset();
		await mockGetPackageInfo.mockRejectedValue(
			new Error("Package.json not found"),
		);

		mockPrompts.mockImplementation(async (questions: any) => {
			const question = Array.isArray(questions) ? questions[0] : questions;

			if (question.message?.includes("install entro-auth")) {
				return { value: true };
			}
			if (
				question.type === "confirm" &&
				question.message?.includes(".env file")
			) {
				return { value: false };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("auth instance")
			) {
				return { filePath: "auth.ts" };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("route handler")
			) {
				return { filePath: "src/app/api/auth/[...all]/route.ts" };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "yes" };
			}
			// First select "sqlite" which triggers SQLite variant selection
			if (
				question.message?.includes("Select the database") &&
				!question.message?.includes("SQLite driver")
			) {
				return { value: "sqlite" };
			}
			// Then select the SQLite driver variant
			if (question.message?.includes("Select SQLite driver")) {
				return { value: "sqlite-better-sqlite3" };
			}
			if (question.name === "shouldInstallDeps") {
				return { shouldInstallDeps: true };
			}
			if (question.name === "shouldMigrate") {
				return { shouldMigrate: true };
			}
			if (question.message?.includes("email & password")) {
				return { value: true };
			}
			if (question.message?.includes("setup social providers")) {
				return { value: false };
			}
			if (question.message?.includes("auth client configuration")) {
				return { value: false };
			}

			return {};
		});

		mockHasDependency.mockReset();
		mockHasDependency.mockResolvedValue(false);

		const exitSpy = vi.spyOn(process, "exit");

		await initAction({ cwd: tmp });

		expect(exitSpy).toHaveBeenCalledWith(1);
		expect(mockGetPackageInfo).toHaveBeenCalledWith(path.resolve(tmp));
	});

	for (const db of [
		{
			database: "postgresql",
			expectedPool: "const database = new Pool",
			legacyType: 'type: "postgresql"',
		},
		{
			database: "mysql",
			expectedPool: "const database = createPool",
			legacyType: 'type: "mysql"',
		},
	]) {
		testWithTmpDir(
			/**
			 * @see https://github.com/better-auth/better-auth/issues/9367
			 */
			`should generate a working Kysely ${db.database} auth config`,
			async ({ tmp }) => {
				await fs.writeFile(
					path.join(tmp, "package.json"),
					JSON.stringify({ name: "test-project", version: "1.0.0" }),
				);

				mockPrompts.mockImplementation(async (questions: any) => {
					const question = Array.isArray(questions) ? questions[0] : questions;

					if (question.message?.includes("install entro-auth")) {
						return { value: false };
					}
					if (question.message?.includes("set environment variables")) {
						return { value: false };
					}
					if (
						question.name === "filePath" &&
						question.message?.includes("auth instance")
					) {
						return { filePath: "auth.ts" };
					}
					if (
						question.name === "filePath" &&
						question.message?.includes("route handler")
					) {
						return { filePath: "src/app/api/auth/[...all]/route.ts" };
					}
					if (question.message?.includes("configure a database")) {
						return { value: "yes" };
					}
					if (question.message?.includes("Select the database")) {
						return { value: db.database };
					}
					if (question.name === "shouldInstallDeps") {
						return { shouldInstallDeps: false };
					}
					if (question.name === "shouldMigrate") {
						return { shouldMigrate: false };
					}
					if (question.message?.includes("email & password")) {
						return { value: true };
					}
					if (question.message?.includes("setup social providers")) {
						return { value: false };
					}
					if (question.message?.includes("auth client configuration")) {
						return { value: false };
					}

					return {};
				});

				await initAction({ cwd: tmp });

				const authConfigContent = await fs.readFile(
					path.join(tmp, "auth.ts"),
					"utf-8",
				);

				expect(authConfigContent).toContain(db.expectedPool);
				expect(authConfigContent).toContain("database: database");
				expect(authConfigContent).not.toContain("const dialect");
				expect(authConfigContent).not.toContain("database: {");
				expect(authConfigContent).not.toContain(db.legacyType);
			},
		);
	}

	testWithTmpDir(
		"should setup social providers (Google and GitHub)",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			await fs.writeFile(
				path.join(tmp, ".env"),
				"ENTRO_AUTH_SECRET=test\nENTRO_AUTH_URL=http://localhost:3000",
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "drizzle-sqlite" };
				}
				if (question.message?.includes("Select the database dialect")) {
					return { value: "drizzle-sqlite" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: false };
				}
				if (question.name === "shouldGenerate") {
					return { shouldGenerate: false };
				}
				if (question.message?.includes("email & password")) {
					return { value: true };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: true };
				}
				if (question.message?.includes("Select the social providers")) {
					// multiselect returns { value: array }
					return { value: ["google", "github"] };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			// Check that env file was updated with social provider vars
			const envContent = await fs.readFile(path.join(tmp, ".env"), "utf-8");
			expect(envContent).toContain("GOOGLE_CLIENT_ID");
			expect(envContent).toContain("GOOGLE_CLIENT_SECRET");
			expect(envContent).toContain("GITHUB_CLIENT_ID");
			expect(envContent).toContain("GITHUB_CLIENT_SECRET");
		},
	);

	testWithTmpDir(
		"should disable email & password authentication",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.message?.includes("Select the database dialect")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: false };
				}
				if (question.name === "shouldGenerate") {
					return { shouldGenerate: false };
				}
				if (question.message?.includes("email & password")) {
					return { value: false };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			// Check that auth config doesn't include emailAndPassword
			const authConfigPath = path.join(tmp, "auth.ts");
			const authConfigContent = await fs.readFile(authConfigPath, "utf-8");
			expect(authConfigContent).not.toContain("emailAndPassword");
		},
	);

	testWithTmpDir(
		"should generate auth client configuration",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			await fs.mkdir(path.join(tmp, "src"), { recursive: true });

			let authClientPromptCalled = false;
			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "src/lib/auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "skip" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: true };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth-client.ts")
				) {
					authClientPromptCalled = true;
					return { filePath: "src/lib/auth-client.ts" };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			// Verify the prompt was called
			expect(authClientPromptCalled).toBe(true);

			// Check that auth client file was created
			const authClientPath = path.join(tmp, "src/lib/auth-client.ts");
			const authClientExists = await fs
				.access(authClientPath)
				.then(() => true)
				.catch(() => false);
			expect(authClientExists).toBe(true);
		},
	);

	testWithTmpDir(
		"should handle schema overwrite confirmation",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			await fs.mkdir(path.join(tmp, "src/lib"), { recursive: true });
			await fs.writeFile(
				path.join(tmp, "src/lib/auth-schema.ts"),
				"export const oldSchema = {};",
			);

			let overwritePromptCalled = false;
			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "src/lib/auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.message?.includes("Select the database dialect")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: false };
				}
				if (question.name === "shouldGenerate") {
					return { shouldGenerate: true };
				}
				if (question.message?.includes("email & password")) {
					return { value: true };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}
				// Overwrite confirmation - check for the confirm type
				if (
					question.type === "confirm" &&
					question.message?.includes("already exists") &&
					question.message?.includes("overwrite")
				) {
					overwritePromptCalled = true;
					return { value: true };
				}

				return {};
			});

			mockGenerateDrizzleSchema.mockResolvedValue({
				code: "export const schema = {};",
				fileName: "auth-schema.ts",
				overwrite: true,
			});

			await initAction({ cwd: tmp });

			expect(mockGenerateDrizzleSchema).toHaveBeenCalled();
			// If overwrite was confirmed, the file should be updated
			if (overwritePromptCalled) {
				const schemaContent = await fs.readFile(
					path.join(tmp, "src/lib/auth-schema.ts"),
					"utf-8",
				);
				expect(schemaContent).toBe("export const schema = {};");
			}
		},
	);

	testWithTmpDir(
		"should skip schema generation when user declines",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.message?.includes("Select the database dialect")) {
					return { value: "drizzle-postgresql" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: false };
				}
				if (question.name === "shouldGenerate") {
					return { shouldGenerate: false };
				}
				if (question.message?.includes("email & password")) {
					return { value: true };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			expect(mockGenerateDrizzleSchema).not.toHaveBeenCalled();
		},
	);

	testWithTmpDir(
		"should skip migration when user declines",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "sqlite-better-sqlite3" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: false };
				}
				if (question.name === "shouldMigrate") {
					return { shouldMigrate: false };
				}
				if (question.message?.includes("email & password")) {
					return { value: true };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			expect(mockExec).not.toHaveBeenCalled();
		},
	);

	testWithTmpDir(
		"should run the migration without waiting for confirmation",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "yes" };
				}
				if (question.message?.includes("Select the database")) {
					return { value: "sqlite-better-sqlite3" };
				}
				if (question.name === "shouldInstallDeps") {
					return { shouldInstallDeps: false };
				}
				if (question.name === "shouldMigrate") {
					return { shouldMigrate: true };
				}
				if (question.message?.includes("email & password")) {
					return { value: true };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: false };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			expect(mockExec).toHaveBeenCalledWith(
				"npx @entro-auth/cli migrate --yes",
				{ cwd: tmp },
				expect.any(Function),
			);
		},
	);

	testWithTmpDir("should handle multiple env files", async ({ tmp }) => {
		await fs.writeFile(
			path.join(tmp, "package.json"),
			JSON.stringify({ name: "test-project", version: "1.0.0" }),
		);
		await fs.writeFile(path.join(tmp, ".env"), "EXISTING_VAR=value");
		await fs.writeFile(path.join(tmp, ".env.local"), "OTHER_VAR=value");

		mockPrompts.mockImplementation(async (questions: any) => {
			const question = Array.isArray(questions) ? questions[0] : questions;

			if (question.message?.includes("install entro-auth")) {
				return { value: true };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("auth instance")
			) {
				return { filePath: "auth.ts" };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("route handler")
			) {
				return { filePath: "src/app/api/auth/[...all]/route.ts" };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "skip" };
			}
			if (question.message?.includes("auth client configuration")) {
				return { value: false };
			}
			// Select which env files to update
			if (question.message?.includes("Add required environment variables")) {
				return [path.join(tmp, ".env"), path.join(tmp, ".env.local")];
			}

			return {};
		});

		await initAction({ cwd: tmp });

		// Both env files should have been checked
		const envContent = await fs.readFile(path.join(tmp, ".env"), "utf-8");
		const envLocalContent = await fs.readFile(
			path.join(tmp, ".env.local"),
			"utf-8",
		);
		expect(envContent).toBeTruthy();
		expect(envLocalContent).toBeTruthy();
	});

	testWithTmpDir("should use different package managers", async ({ tmp }) => {
		await fs.writeFile(
			path.join(tmp, "package.json"),
			JSON.stringify({ name: "test-project", version: "1.0.0" }),
		);

		mockDetectPackageManager.mockResolvedValue({
			packageManager: "pnpm",
			version: "9.0.0",
		});

		mockPrompts.mockImplementation(async (questions: any) => {
			const question = Array.isArray(questions) ? questions[0] : questions;

			if (question.message?.includes("install entro-auth")) {
				return { value: true };
			}
			if (
				question.type === "confirm" &&
				question.message?.includes(".env file")
			) {
				return { value: false };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("auth instance")
			) {
				return { filePath: "auth.ts" };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("route handler")
			) {
				return { filePath: "src/app/api/auth/[...all]/route.ts" };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "skip" };
			}
			if (question.message?.includes("auth client configuration")) {
				return { value: false };
			}

			return {};
		});

		await initAction({ cwd: tmp });

		// Verify package manager was used
		expect(mockDetectPackageManager).toHaveBeenCalled();
		expect(mockInstallDependencies).toHaveBeenCalled();
	});

	testWithTmpDir(
		"should skip database setup when user selects skip",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.type === "confirm" &&
					question.message?.includes(".env file")
				) {
					return { value: false };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "skip" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			expect(mockGenerateDrizzleSchema).not.toHaveBeenCalled();
			expect(mockExec).not.toHaveBeenCalled();
		},
	);

	describe("cancellation", () => {
		let lastQuestion: { name?: string; message?: string } = {};

		beforeEach(() => {
			vi.spyOn(process, "exit").mockImplementation((code) => {
				throw new Error(`process.exit(${code})`);
			});
		});

		function answer(questions: any, cancelWhen: (q: any) => boolean) {
			const question = Array.isArray(questions) ? questions[0] : questions;
			lastQuestion = question;
			if (cancelWhen(question)) return {};
			if (question.message?.includes("install entro-auth")) {
				return { value: false };
			}
			if (question.message?.includes("environment variables")) {
				return { value: false };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("auth instance")
			) {
				return { filePath: "src/lib/auth.ts" };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("route handler")
			) {
				return { filePath: "src/app/api/auth/[...all]/route.ts" };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "yes" };
			}
			if (question.message?.includes("Select the database")) {
				return { value: "drizzle-postgresql" };
			}
			if (question.name === "shouldInstallDeps") {
				return { shouldInstallDeps: false };
			}
			if (question.name === "shouldGenerate") {
				return { shouldGenerate: true };
			}
			if (question.type === "confirm" && question.name === "value") {
				return { value: false };
			}
			if (question.type === "multiselect") {
				return { value: [] };
			}
			return { [question.name]: question.initial };
		}

		testWithTmpDir(
			"exits 130 when the schema overwrite prompt is canceled",
			async ({ tmp }) => {
				await fs.writeFile(
					path.join(tmp, "package.json"),
					JSON.stringify({ name: "test-project", version: "1.0.0" }),
				);
				await fs.mkdir(path.join(tmp, "src/lib"), { recursive: true });
				await fs.writeFile(
					path.join(tmp, "src/lib/auth-schema.ts"),
					"export const oldSchema = {};",
				);
				mockGenerateDrizzleSchema.mockResolvedValue({
					code: "export const schema = {};",
					fileName: "auth-schema.ts",
					overwrite: true,
				});
				mockPrompts.mockImplementation(async (questions: any) =>
					answer(questions, (q) => q.message?.includes("overwrite it")),
				);

				await expect(initAction({ cwd: tmp })).rejects.toThrow();
				expect(process.exit).toHaveBeenNthCalledWith(1, 130);
				expect(lastQuestion.message).toContain("overwrite it");
			},
		);
	});

	testWithTmpDir(
		"should write env variables only to .env.local when several env files exist",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			await fs.writeFile(path.join(tmp, ".env.local"), "FOO=bar\n");
			await fs.writeFile(path.join(tmp, ".env.production"), "FOO=bar\n");
			await fs.writeFile(path.join(tmp, ".env.template"), "FOO=\n");

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (question.message?.includes("Add required environment variables")) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "skip" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			expect(await fs.readFile(path.join(tmp, ".env.local"), "utf-8")).toMatch(
				/ENTRO_AUTH_SECRET="[0-9a-f]{64}"/,
			);
			expect(
				await fs.readFile(path.join(tmp, ".env.production"), "utf-8"),
			).toBe("FOO=bar\n");
			expect(await fs.readFile(path.join(tmp, ".env.template"), "utf-8")).toBe(
				"FOO=\n",
			);
			await expect(fs.access(path.join(tmp, ".env"))).rejects.toThrow();
		},
	);

	testWithTmpDir(
		"should not add variables to .env.local that are already defined in .env",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			await fs.writeFile(
				path.join(tmp, ".env"),
				'ENTRO_AUTH_SECRET="existing"\nENTRO_AUTH_URL="http://localhost:3000"\n',
			);
			await fs.writeFile(path.join(tmp, ".env.local"), "FOO=bar\n");

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "skip" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}
				if (question.message?.includes("Add required environment variables")) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			expect(await fs.readFile(path.join(tmp, ".env.local"), "utf-8")).toBe(
				"FOO=bar\n",
			);
		},
	);

	testWithTmpDir(
		"should keep existing social provider credentials when adding variables",
		async ({ tmp }) => {
			await fs.writeFile(
				path.join(tmp, "package.json"),
				JSON.stringify({ name: "test-project", version: "1.0.0" }),
			);
			await fs.writeFile(
				path.join(tmp, ".env.local"),
				'GITHUB_CLIENT_ID="id"\nGITHUB_CLIENT_SECRET="secret"\n',
			);

			mockPrompts.mockImplementation(async (questions: any) => {
				const question = Array.isArray(questions) ? questions[0] : questions;

				if (question.message?.includes("install entro-auth")) {
					return { value: true };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("auth instance")
				) {
					return { filePath: "auth.ts" };
				}
				if (
					question.name === "filePath" &&
					question.message?.includes("route handler")
				) {
					return { filePath: "src/app/api/auth/[...all]/route.ts" };
				}
				if (question.message?.includes("configure a database")) {
					return { value: "skip" };
				}
				if (question.message?.includes("auth client configuration")) {
					return { value: false };
				}
				if (question.message?.includes("Add required environment variables")) {
					return { value: true };
				}
				if (question.name === "providedSecret") {
					return { providedSecret: "" };
				}
				if (question.name === "providedURL") {
					return { providedURL: "http://localhost:3000" };
				}
				if (question.message?.includes("setup social providers")) {
					return { value: true };
				}
				if (question.message?.includes("Select the social providers")) {
					return { value: ["github"] };
				}
				if (question.name === "connect") {
					return { connect: false };
				}

				return {};
			});

			await initAction({ cwd: tmp });

			const content = await fs.readFile(path.join(tmp, ".env.local"), "utf-8");
			expect(content).toMatch(/ENTRO_AUTH_SECRET="[0-9a-f]{64}"/);
			expect(content).not.toContain('GITHUB_CLIENT_ID=""');
			expect(content).not.toContain('GITHUB_CLIENT_SECRET=""');
			expect(console.log).toHaveBeenCalledWith(
				expect.stringContaining(
					"Add social provider credentials to .env.local",
				),
			);
		},
	);

	testWithTmpDir("should use different package managers", async ({ tmp }) => {
		await fs.writeFile(
			path.join(tmp, "package.json"),
			JSON.stringify({ name: "test-project", version: "1.0.0" }),
		);

		mockDetectPackageManager.mockResolvedValue({
			packageManager: "pnpm",
			version: "9.0.0",
		});

		mockPrompts.mockImplementation(async (questions: any) => {
			const question = Array.isArray(questions) ? questions[0] : questions;

			if (question.message?.includes("install entro-auth")) {
				return { value: true };
			}
			if (
				question.type === "confirm" &&
				question.message?.includes(".env file")
			) {
				return { value: false };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("auth instance")
			) {
				return { filePath: "auth.ts" };
			}
			if (
				question.name === "filePath" &&
				question.message?.includes("route handler")
			) {
				return { filePath: "src/app/api/auth/[...all]/route.ts" };
			}
			if (question.message?.includes("configure a database")) {
				return { value: "skip" };
			}
			if (question.message?.includes("auth client configuration")) {
				return { value: false };
			}

			return {};
		});

		await initAction({ cwd: tmp });

		// Verify package manager was used
		expect(mockDetectPackageManager).toHaveBeenCalled();
		expect(mockInstallDependencies).toHaveBeenCalled();
	});
});
