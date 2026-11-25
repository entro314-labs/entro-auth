import { ciba } from "@entro314labs/entro-auth-ciba";
import { mcp } from "@entro314labs/entro-auth-mcp";
import { oauthProvider } from "@entro314labs/entro-auth-oauth-provider";
import { deviceAuthorization } from "@entro314labs/entro-auth/plugins/device-authorization";
import { jwt } from "@entro314labs/entro-auth/plugins/jwt";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { agentAuth } from "../index";
import { BASE, createTestClient, generateTestKeypair, json } from "./helpers";

const capabilities = [{ name: "ping", description: "ping" }];

/**
 * Registers a host and an agent under it, the way every agent starts.
 */
async function registerAgent(instance: {
	auth: { handler: (request: Request) => Promise<Response> };
	signInWithTestUser: () => Promise<{ headers: Headers }>;
}) {
	const client = createTestClient((request) => instance.auth.handler(request));
	const { headers } = await instance.signInWithTestUser();
	const hostKeypair = await generateTestKeypair();
	const host = await client.authedPost(
		"/host/create",
		{ name: "Test host", public_key: hostKeypair.publicKey },
		headers.get("cookie") ?? "",
	);
	expect(host.status).toBe(200);
	const { hostId } = await json<{ hostId: string }>(host);
	const { agentId } = await client.registerAgentViaHost({
		hostKeypair,
		agentKeypair: await generateTestKeypair(),
		hostId,
	});
	return { client, agentId };
}

/**
 * Agent Auth ships its own device and CIBA approval routes under /agent. This
 * fork also ships the OAuth device grant, CIBA and MCP plugins, which an app
 * replacing a hosted auth service is likely to enable together.
 */
describe("agent-auth beside the OAuth, MCP, CIBA and device plugins", () => {
	it("serves agents and MCP clients from one instance", async () => {
		const instance = await getTestInstance({
			baseURL: BASE,
			plugins: [
				jwt({ jwt: { issuer: BASE } }),
				mcp({
					loginPage: "/login",
					consentPage: "/consent",
					resource: "https://api.example.com/mcp",
				}),
				agentAuth({ providerName: "test-service", capabilities }),
			],
		});

		const { client, agentId } = await registerAgent(instance);
		expect(agentId).toEqual(expect.any(String));

		const agentDiscovery = await client.api("/agent-configuration");
		expect(agentDiscovery.status).toBe(200);
		// The OAuth metadata is served by the app from this server-only call.
		const oauthMetadata = await instance.auth.api.getOAuthServerConfig();
		expect(oauthMetadata).toMatchObject({
			issuer: expect.stringContaining(BASE),
		});
	});

	it("keeps its approval routes apart from the OAuth device grant and CIBA", async () => {
		const instance = await getTestInstance({
			baseURL: BASE,
			plugins: [
				jwt({ jwt: { issuer: BASE } }),
				oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
				ciba({ sendNotification: async () => {}, approvalPage: false }),
				deviceAuthorization(),
				agentAuth({ providerName: "test-service", capabilities }),
			],
		});

		const { client, agentId } = await registerAgent(instance);
		expect(agentId).toEqual(expect.any(String));

		// The OAuth device grant still answers at its own path. Agent Auth once
		// registered its own device route under the same endpoint name, which
		// replaced this one.
		const deviceCode = await client.api("/device/code", {
			method: "POST",
			body: JSON.stringify({ client_id: "test-client" }),
		});
		expect(deviceCode.status).toBe(200);
		expect(await json<{ user_code: string }>(deviceCode)).toMatchObject({
			user_code: expect.any(String),
		});
	});
});

/**
 * Needs the Postgres from docker-compose.yml: `docker compose up -d postgres`.
 */
describe("agent-auth on postgres", () => {
	it("stores a host, an agent and its capability grant", async () => {
		const instance = await getTestInstance(
			{
				plugins: [
					agentAuth({
						providerName: "test-service",
						capabilities,
						defaultHostCapabilities: ["ping"],
					}),
				],
			},
			{ testWith: "postgres" },
		);

		const { client, agentId } = await registerAgent(instance);

		const { headers } = await instance.signInWithTestUser();
		const agent = await client.authedGet(
			`/agent/get?agent_id=${agentId}`,
			headers.get("cookie") ?? "",
		);
		expect(agent.status).toBe(200);
		expect(await json<{ agent_id: string }>(agent)).toMatchObject({
			agent_id: agentId,
		});
	});
});
