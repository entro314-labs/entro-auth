import { describe, expect, it } from "vitest";
import { generateKeypair } from "../crypto";
import { createKVStorage } from "../kv-storage";
import type { KVStore } from "../kv-storage";
import { createMemoryStorage } from "../storage";
import type { AgentConnection, HostIdentity, ProviderConfig } from "../types";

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

async function hostIdentity(): Promise<HostIdentity> {
	return { keypair: await generateKeypair(), createdAt: 1 };
}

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

function mapStore(): { kv: KVStore; map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		kv: {
			get: async (key) => map.get(key) ?? null,
			set: async (key, value) => {
				map.set(key, value);
			},
			del: async (key) => {
				map.delete(key);
			},
		},
	};
}

describe("createMemoryStorage", () => {
	it("stores, lists and deletes host, agents and providers", async () => {
		const storage = createMemoryStorage();
		const host = await hostIdentity();
		await storage.setHostIdentity(host);
		expect(await storage.getHostIdentity()).toEqual(host);
		await storage.deleteHostIdentity();
		expect(await storage.getHostIdentity()).toBeNull();

		const agent = await connection("agent-1");
		await storage.setAgentConnection("agent-1", agent);
		expect(await storage.getAgentConnection("agent-1")).toEqual(agent);
		expect(await storage.listAgentConnections()).toEqual([agent]);
		await storage.deleteAgentConnection("agent-1");
		expect(await storage.getAgentConnection("agent-1")).toBeNull();

		await storage.setProviderConfig(provider.issuer, provider);
		expect(await storage.getProviderConfig(provider.issuer)).toEqual(provider);
		expect(await storage.listProviderConfigs()).toEqual([provider]);
	});

	it("keeps each storage's data separate", async () => {
		const a = createMemoryStorage();
		const b = createMemoryStorage();
		await a.setProviderConfig(provider.issuer, provider);
		expect(await b.listProviderConfigs()).toEqual([]);
	});
});

describe("createKVStorage", () => {
	it("writes prefixed keys and index keys", async () => {
		const { kv, map } = mapStore();
		const storage = createKVStorage(kv, { prefix: "test" });
		await storage.setProviderConfig(provider.issuer, provider);
		await storage.setAgentConnection("agent-1", await connection("agent-1"));
		await storage.setHostIdentity(await hostIdentity());

		expect([...map.keys()].sort()).toEqual([
			"test:agent:agent-1",
			"test:agents",
			"test:host",
			"test:provider:https%3A%2F%2Fprovider.example",
			"test:providers",
		]);
		expect(JSON.parse(map.get("test:providers") ?? "null")).toEqual([
			provider.issuer,
		]);
	});

	it("uses the agent-auth prefix by default", async () => {
		const { kv, map } = mapStore();
		await createKVStorage(kv).setHostIdentity(await hostIdentity());
		expect([...map.keys()]).toEqual(["agent-auth:host"]);
	});

	it("lists through the index and removes deleted agents from it", async () => {
		const { kv, map } = mapStore();
		const storage = createKVStorage(kv);
		const agent = await connection("agent-1");
		await storage.setAgentConnection("agent-1", agent);
		await storage.setAgentConnection("agent-1", agent);
		expect(JSON.parse(map.get("agent-auth:agents") ?? "null")).toEqual([
			"agent-1",
		]);

		const { listAgentConnections, deleteAgentConnection } = storage;
		expect(await listAgentConnections()).toEqual([agent]);
		await deleteAgentConnection("agent-1");
		expect(map.get("agent-auth:agents")).toBe("[]");
		expect(await listAgentConnections()).toEqual([]);
	});

	it("round-trips providers and the host identity", async () => {
		const storage = createKVStorage(mapStore().kv);
		await storage.setProviderConfig(provider.issuer, provider);
		expect(await storage.getProviderConfig(provider.issuer)).toEqual(provider);
		expect(await storage.listProviderConfigs()).toEqual([provider]);

		const host = await hostIdentity();
		await storage.setHostIdentity(host);
		expect(await storage.getHostIdentity()).toEqual(host);
		await storage.deleteHostIdentity();
		expect(await storage.getHostIdentity()).toBeNull();
	});
});
