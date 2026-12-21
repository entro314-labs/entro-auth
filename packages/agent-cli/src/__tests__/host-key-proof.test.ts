import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { ProviderConfig } from "@entro-auth/agent";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCli } from "../cli";

/** A JWT segment's JSON. */
function segment(jwt: string, index: 0 | 1): Record<string, unknown> {
	const part = jwt.split(".")[index] ?? "";
	return JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
}

const provider: ProviderConfig = {
	version: "1.0",
	provider_name: "example",
	description: "Example provider",
	issuer: "https://provider.example",
	algorithms: ["Ed25519"],
	modes: ["delegated"],
	approval_methods: [],
	endpoints: {},
};

describe("host-key-proof", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("prints a proof of this host's key, bound to the given user", async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-auth-proof-"));
		vi.stubEnv("AGENT_AUTH_PROVIDERS", JSON.stringify(provider));
		const printed: string[] = [];
		const log = vi.spyOn(console, "log").mockImplementation((line: string) => {
			printed.push(line);
		});
		const told: string[] = [];
		const warn = vi
			.spyOn(console, "error")
			.mockImplementation((line: string) => {
				told.push(line);
			});
		try {
			await buildCli().parseAsync([
				"node",
				"cli",
				"--storage-dir",
				dir,
				"host-key-proof",
				"--provider",
				provider.issuer,
				"--user-id",
				"user-1",
			]);
			const [proof] = printed;
			expect(segment(proof!, 0).typ).toBe("host-key-proof+jwt");
			const claims = segment(proof!, 1);
			expect(claims.nonce).toBe("user-1");
			expect(claims.aud).toBe(provider.issuer);
			expect(claims.htu).toBe(`${provider.issuer}/host/create`);
			// It says, before the proof, which server and user it is for.
			expect(told.join("\n")).toContain("user-1");
			expect(told.join("\n")).toContain(provider.issuer);
		} finally {
			log.mockRestore();
			warn.mockRestore();
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
