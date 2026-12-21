import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ options: [] as unknown[] }));

vi.mock("@entro-auth/agent", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@entro-auth/agent")>();
	return {
		...actual,
		createAgentAuthClient: (
			options: Parameters<typeof actual.createAgentAuthClient>[0],
		) => {
			sdk.options.push(options);
			return actual.createAgentAuthClient(options);
		},
	};
});

const { buildCli } = await import("../cli");
const { createClient, parseKeyAlgorithm } = await import("../client");

describe("--key-algorithm", () => {
	afterEach(() => {
		sdk.options.length = 0;
	});

	it("is accepted for each algorithm the SDK generates", () => {
		for (const alg of ["Ed25519", "ML-DSA-44", "ML-DSA-65", "ML-DSA-87"]) {
			const program = buildCli().exitOverride();
			program.parseOptions(["--key-algorithm", alg]);
			expect(program.opts().keyAlgorithm).toBe(alg);
			expect(parseKeyAlgorithm(alg)).toBe(alg);
		}
	});

	it("refuses an algorithm the SDK does not generate", () => {
		const program = buildCli()
			.exitOverride()
			.configureOutput({ writeErr: () => {} });
		expect(() =>
			program.parse(["node", "cli", "--key-algorithm", "RS256", "providers"]),
		).toThrow(/RS256/);
		expect(() => parseKeyAlgorithm("RS256")).toThrow(/RS256/);
	});

	it("reaches the SDK client, which defaults to Ed25519 without it", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-auth-key-alg-"));
		try {
			createClient({ storageDir: dir, keyAlgorithm: "ML-DSA-65" }).destroy();
			createClient({ storageDir: dir }).destroy();
			expect(sdk.options).toMatchObject([
				{ keyAlgorithm: "ML-DSA-65" },
				{ keyAlgorithm: undefined },
			]);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
