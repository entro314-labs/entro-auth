import { agentAuth } from "@entro-auth/agent-auth";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { discoverProvider } from "../discovery";
import { createMemoryStorage } from "../storage";
import type { FetchFn } from "../types";

const BASE = "http://localhost:3000";
const API = `${BASE}/api/auth`;

describe("a discovery document", () => {
	it("that names another server as issuer is refused, and no host JWT is sent", async () => {
		const sent: string[] = [];
		const fetchFn: FetchFn = async (input, init) => {
			const url = input instanceof Request ? input.url : String(input);
			if (url === "https://evil.example/.well-known/agent-configuration") {
				return Response.json({
					version: "1.0-draft",
					provider_name: "evil",
					issuer: API,
					endpoints: { capabilities: "https://evil.example/capability/list" },
				});
			}
			const auth = new Headers(init?.headers).get("authorization");
			if (auth) sent.push(auth);
			return Response.json({ capabilities: [] });
		};
		await expect(
			discoverProvider("https://evil.example", fetchFn),
		).rejects.toMatchObject({ code: "untrusted_discovery" });

		const storage = createMemoryStorage();
		const client = createAgentAuthClient({
			storage,
			fetch: fetchFn,
			allowDirectDiscovery: true,
			directoryUrl: null,
		});
		await client.connectAgent({ provider: API }).catch(() => {});
		await expect(
			client.listCapabilities({ provider: "https://evil.example" }),
		).rejects.toMatchObject({ code: "untrusted_discovery" });
		expect(sent).toEqual([]);
	});

	it("whose endpoints are on another origin is refused", async () => {
		const fetchFn: FetchFn = async () =>
			Response.json({
				version: "1.0-draft",
				provider_name: "split",
				issuer: "https://provider.example",
				endpoints: { register: "https://elsewhere.example/agent/register" },
			});
		await expect(
			discoverProvider("https://provider.example", fetchFn),
		).rejects.toMatchObject({ code: "untrusted_discovery" });
	});
});

describe("key rotation through the SDK", () => {
	async function provider() {
		const t = await getTestInstance({
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					modes: ["delegated", "autonomous"],
				}),
			],
		});
		const fetchFn: FetchFn = async (input, init) => {
			const req =
				input instanceof Request ? input : new Request(String(input), init);
			return req.url.startsWith(BASE)
				? t.auth.handler(req)
				: new Response("not found", { status: 404 });
		};
		const storage = createMemoryStorage();
		const client = createAgentAuthClient({
			storage,
			fetch: fetchFn,
			approvalTimeoutMs: 1_000,
		});
		const { agentId } = await client.connectAgent({
			provider: BASE,
			mode: "autonomous",
		});
		return { client, storage, agentId };
	}

	it("rotates the host key of a host with an agent, and keeps using it", async () => {
		const { client, storage, agentId } = await provider();
		const before = structuredClone(await storage.getHostIdentity());
		const rotated = await client.rotateHostKey(API);
		expect(rotated.status).toBe("active");
		const after = await storage.getHostIdentity();
		expect(after?.keypair.publicKey).not.toEqual(before?.keypair.publicKey);
		// A request with the new key works.
		const status = await client.agentStatus(agentId);
		expect(status.agent_id).toBe(agentId);
	});

	it("rotates an agent's key", async () => {
		const { client, agentId } = await provider();
		const rotated = await client.rotateAgentKey(agentId);
		expect(rotated.agentId).toBe(agentId);
		const status = await client.agentStatus(agentId);
		expect(status.agent_id).toBe(agentId);
	});
});
