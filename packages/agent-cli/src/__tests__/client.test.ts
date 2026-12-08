import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { ProviderConfig } from "@entro314labs/entro-auth-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getClientConfig } from "../client";

const provider: ProviderConfig = {
	version: "1.0",
	provider_name: "example",
	description: "Example provider",
	issuer: "https://provider.example",
	algorithms: ["Ed25519"],
	modes: ["delegated"],
	approval_methods: [],
	endpoints: { register: "/agent/register" },
	capabilities: [{ name: "send_email", description: "Send an email" }],
};

describe("getClientConfig providers", () => {
	beforeEach(() => {
		vi.stubEnv("AGENT_AUTH_PROVIDERS_FILE", undefined);
		vi.stubEnv("AGENT_AUTH_PROVIDERS", undefined);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("reads one provider config from AGENT_AUTH_PROVIDERS as a list", () => {
		vi.stubEnv(
			"AGENT_AUTH_PROVIDERS",
			JSON.stringify({ ...provider, extra: "kept" }),
		);
		expect(getClientConfig().providers).toEqual([
			{ ...provider, extra: "kept" },
		]);
	});

	it("reads a list of provider configs from AGENT_AUTH_PROVIDERS_FILE", () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-auth-providers-"));
		try {
			const file = path.join(dir, "providers.json");
			const other = { ...provider, issuer: "https://other.example" };
			fs.writeFileSync(file, JSON.stringify([provider, other]));
			vi.stubEnv("AGENT_AUTH_PROVIDERS_FILE", file);
			expect(getClientConfig().providers).toEqual([provider, other]);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("warns and ignores a config that is not a provider config", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const { issuer: _issuer, ...withoutIssuer } = provider;
		vi.stubEnv("AGENT_AUTH_PROVIDERS", JSON.stringify(withoutIssuer));
		expect(getClientConfig().providers).toBeUndefined();
		expect(error).toHaveBeenCalledWith(
			"Warning: could not parse AGENT_AUTH_PROVIDERS env var:",
			expect.objectContaining({ name: "ZodError" }),
		);
	});

	it("falls back to AGENT_AUTH_PROVIDERS when the file is invalid", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-auth-providers-"));
		try {
			const file = path.join(dir, "providers.json");
			fs.writeFileSync(file, JSON.stringify([{ issuer: 1 }]));
			vi.stubEnv("AGENT_AUTH_PROVIDERS_FILE", file);
			vi.stubEnv("AGENT_AUTH_PROVIDERS", JSON.stringify([provider]));
			expect(getClientConfig().providers).toEqual([provider]);
			expect(error).toHaveBeenCalledWith(
				`Warning: could not load providers from ${file}:`,
				expect.objectContaining({ name: "ZodError" }),
			);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
