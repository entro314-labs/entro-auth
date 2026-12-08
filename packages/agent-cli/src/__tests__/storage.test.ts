import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { generateKeypair } from "@entro314labs/entro-auth-agent";
import type {
	AgentConnection,
	HostIdentity,
	ProviderConfig,
} from "@entro314labs/entro-auth-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFileStorage } from "../storage";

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

async function connection(agentId: string): Promise<AgentConnection> {
	return {
		agentId,
		hostId: "host-1",
		providerName: "example",
		issuer: provider.issuer,
		mode: "delegated",
		agentKeypair: await generateKeypair(),
		capabilityGrants: [],
		createdAt: 1,
	};
}

function readJSON(file: string): unknown {
	return JSON.parse(fs.readFileSync(file, "utf-8"));
}

describe("createFileStorage", () => {
	let dir: string;

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-auth-storage-"));
		vi.stubEnv("AGENT_AUTH_ENCRYPTION_KEY", undefined);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		fs.rmSync(dir, { recursive: true, force: true });
	});

	it("creates its directories and encrypts private keys at rest", async () => {
		const storage = createFileStorage(dir, "secret");
		expect(fs.readdirSync(dir).sort()).toEqual(["agents", "providers"]);

		const host: HostIdentity = {
			keypair: await generateKeypair(),
			createdAt: 1,
		};
		await storage.setHostIdentity(host);
		expect(readJSON(path.join(dir, "host.json"))).toEqual({
			keypair: { __encrypted: expect.any(String) },
			createdAt: 1,
		});
		if (process.platform !== "win32") {
			expect(fs.statSync(path.join(dir, "host.json")).mode & 0o777).toBe(0o600);
		}
		expect(await storage.getHostIdentity()).toEqual(host);

		await storage.deleteHostIdentity();
		expect(await storage.getHostIdentity()).toBeNull();
	});

	it("stores agents under encoded file names and lists them", async () => {
		const storage = createFileStorage(dir, "secret");
		const agent = await connection("agent/1");
		await storage.setAgentConnection("agent/1", agent);

		expect(fs.readdirSync(path.join(dir, "agents"))).toEqual([
			"agent_2F1.json",
		]);
		const { getAgentConnection, listAgentConnections, deleteAgentConnection } =
			storage;
		expect(await getAgentConnection("agent/1")).toEqual(agent);
		expect(await listAgentConnections()).toEqual([agent]);
		await deleteAgentConnection("agent/1");
		expect(await listAgentConnections()).toEqual([]);
	});

	it("stores provider configs in plain JSON", async () => {
		const storage = createFileStorage(dir, "secret");
		await storage.setProviderConfig(provider.issuer, provider);
		expect(
			readJSON(
				path.join(dir, "providers", "https_3A_2F_2Fprovider.example.json"),
			),
		).toEqual(provider);
		expect(await storage.getProviderConfig(provider.issuer)).toEqual(provider);
		expect(await storage.listProviderConfigs()).toEqual([provider]);
	});

	it("reads the key from AGENT_AUTH_ENCRYPTION_KEY", async () => {
		vi.stubEnv("AGENT_AUTH_ENCRYPTION_KEY", "from-env");
		await createFileStorage(dir).setAgentConnection(
			"agent-1",
			await connection("agent-1"),
		);
		const stored = readJSON(path.join(dir, "agents", "agent-1.json"));
		expect(stored).toMatchObject({
			agentKeypair: { __encrypted: expect.any(String) },
		});
		expect(
			await createFileStorage(dir, "from-env").listAgentConnections(),
		).toHaveLength(1);
	});

	it("warns and stores keys unencrypted without a key", async () => {
		const write = vi
			.spyOn(process.stderr, "write")
			.mockImplementation(() => true);
		const storage = createFileStorage(dir);
		expect(write).toHaveBeenCalledWith(
			"[agent-auth] WARNING: Private keys will be stored unencrypted. Set AGENT_AUTH_ENCRYPTION_KEY or pass encryptionKey to createFileStorage.\n",
		);

		const agent = await connection("agent-1");
		await storage.setAgentConnection("agent-1", agent);
		expect(readJSON(path.join(dir, "agents", "agent-1.json"))).toEqual(agent);
	});

	it("refuses to read encrypted keys without the key", async () => {
		await createFileStorage(dir, "secret").setAgentConnection(
			"agent-1",
			await connection("agent-1"),
		);
		vi.spyOn(process.stderr, "write").mockImplementation(() => true);
		await expect(createFileStorage(dir).listAgentConnections()).rejects.toThrow(
			"Private key is encrypted but no AGENT_AUTH_ENCRYPTION_KEY is set.",
		);
	});
});
