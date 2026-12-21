import { agentAuth, asyncResult } from "@entro-auth/agent-auth";
import { getTestInstance } from "entro-auth/test";
import { decodeJwt } from "jose";
import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { signAgentJWT } from "../crypto";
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
					resolveAutonomousUser: async ({ hostId }) => ({
						id: `auto-${hostId}`,
						name: "auto",
						email: `auto-${hostId}@example.com`,
						emailVerified: false,
						image: null,
						createdAt: new Date(),
						updatedAt: new Date(),
					}),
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
		return { t, client, storage, agentId, fetchFn };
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

	it("rotates an agent's key: the new key authenticates the agent, the old one no longer does", async () => {
		const { client, storage, agentId, fetchFn } = await provider();
		const before = structuredClone(await storage.getAgentConnection(agentId));
		const rotated = await client.rotateAgentKey(agentId);
		expect(rotated.agentId).toBe(agentId);
		const after = await storage.getAgentConnection(agentId);
		expect(after?.agentKeypair.publicKey).not.toEqual(
			before?.agentKeypair.publicKey,
		);

		const session = async (
			agentKeypair: NonNullable<typeof after>["agentKeypair"],
		) => {
			const url = `${API}/agent/session`;
			const jwt = await signAgentJWT({
				agentKeypair,
				agentId,
				audience: API,
				request: { url, method: "GET" },
			});
			return fetchFn(url, {
				method: "GET",
				headers: { authorization: `Bearer ${jwt}` },
			});
		};
		const withNew = await session(after!.agentKeypair);
		expect(withNew.status, await withNew.clone().text()).toBe(200);
		expect(((await withNew.json()) as { agent: { id: string } }).agent.id).toBe(
			agentId,
		);
		expect((await session(before!.agentKeypair)).status).toBe(401);
	});
});

describe("disconnectAgent", () => {
	async function connected(refuseRevoke: false | "401" | "network") {
		const t = await getTestInstance({
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					modes: ["delegated", "autonomous"],
					resolveAutonomousUser: async ({ hostId }) => ({
						id: `auto-${hostId}`,
						name: "auto",
						email: `auto-${hostId}@example.com`,
						emailVerified: false,
						image: null,
						createdAt: new Date(),
						updatedAt: new Date(),
					}),
				}),
			],
		});
		const revokes: string[] = [];
		const fetchFn: FetchFn = async (input, init) => {
			const req =
				input instanceof Request ? input : new Request(String(input), init);
			if (req.url.endsWith("/agent/revoke")) {
				revokes.push(req.url);
				if (refuseRevoke === "network") throw new TypeError("fetch failed");
				if (refuseRevoke === "401") {
					return Response.json(
						{ error: "request_binding_mismatch", message: "refused" },
						{ status: 401 },
					);
				}
			}
			return t.auth.handler(req);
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
		const status = async () =>
			(
				await (
					await t.auth.$context
				).adapter.findOne<{ status: string }>({
					model: "agent",
					where: [{ field: "id", value: agentId }],
				})
			)?.status;
		return { client, storage, agentId, revokes, status };
	}

	it("revokes the agent on the server, then forgets it", async () => {
		const c = await connected(false);
		await c.client.disconnectAgent(c.agentId);
		expect(await c.status()).toBe("revoked");
		expect(await c.storage.getAgentConnection(c.agentId)).toBeNull();
	});

	it("keeps the agent, and reports the error, when the server refuses or cannot be reached", async () => {
		for (const refusal of ["401", "network"] as const) {
			const c = await connected(refusal);
			await expect(
				c.client.disconnectAgent(c.agentId),
				refusal,
			).rejects.toThrow();
			expect(c.revokes).toHaveLength(1);
			expect(await c.status()).toBe("active");
			expect(await c.storage.getAgentConnection(c.agentId)).not.toBeNull();
		}
	});

	it("removes only the local record when asked to, and says nothing to the server", async () => {
		const c = await connected("401");
		await c.client.disconnectAgent(c.agentId, { localOnly: true });
		expect(c.revokes).toEqual([]);
		expect(await c.storage.getAgentConnection(c.agentId)).toBeNull();
		expect(await c.status()).toBe("active");
	});
});

describe("listing capabilities when the server refuses the JWT", () => {
	it("throws the server's error for an agent, and falls back to the anonymous list for a host the server does not know", async () => {
		const t = await getTestInstance({
			plugins: [
				agentAuth({
					capabilities: [{ name: "read_data", description: "Read data" }],
					allowDynamicHostRegistration: true,
					modes: ["delegated", "autonomous"],
					resolveAutonomousUser: async ({ hostId }) => ({
						id: `auto-${hostId}`,
						name: "auto",
						email: `auto-${hostId}@example.com`,
						emailVerified: false,
						image: null,
						createdAt: new Date(),
						updatedAt: new Date(),
					}),
				}),
			],
		});
		const fetchFn: FetchFn = async (input, init) =>
			t.auth.handler(
				input instanceof Request ? input : new Request(String(input), init),
			);
		const client = createAgentAuthClient({
			storage: createMemoryStorage(),
			fetch: fetchFn,
			approvalTimeoutMs: 1_000,
		});
		// A host this server has never seen: its JWT is refused, the list is not.
		const listed = await client.listCapabilities({ provider: BASE });
		expect(listed.capabilities.map((c) => c.name)).toEqual(["read_data"]);

		const { agentId } = await client.connectAgent({
			provider: BASE,
			mode: "autonomous",
		});
		await (
			await t.auth.$context
		).adapter.update({
			model: "agent",
			where: [{ field: "id", value: agentId }],
			update: { status: "revoked" },
		});
		await expect(
			client.listCapabilities({ provider: BASE, agentId }),
		).rejects.toMatchObject({ status: 403 });
	});
});

describe("every JWT the SDK sends", () => {
	const REMOTE = "https://tools.example.com/run";
	const STATUS = "https://tools.example.com/status/1?attempt=1";

	async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
		const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
		let binary = "";
		for (const b of digest) binary += String.fromCharCode(b);
		return btoa(binary)
			.replace(/\+/g, "-")
			.replace(/\//g, "_")
			.replace(/=+$/, "");
	}

	it("is bound to the exact request it is sent with, and executions name this server", async () => {
		const t = await getTestInstance({
			plugins: [
				agentAuth({
					allowDynamicHostRegistration: true,
					modes: ["autonomous"],
					defaultHostCapabilities: ["read_data", "slow_job", "remote_tool"],
					capabilities: [
						{ name: "read_data", description: "Read data" },
						{ name: "slow_job", description: "Runs a while" },
						{
							name: "remote_tool",
							description: "Runs at another service",
							location: REMOTE,
						},
					],
					onExecute: ({ capability }) =>
						capability === "slow_job"
							? asyncResult(STATUS)
							: { executed: capability },
					resolveAutonomousUser: async ({ hostId }) => ({
						id: `auto-${hostId}`,
						name: "auto",
						email: `auto-${hostId}@example.com`,
						emailVerified: false,
						image: null,
						createdAt: new Date(),
						updatedAt: new Date(),
					}),
				}),
			],
		});
		const sent: Array<{
			url: string;
			method: string;
			body: Uint8Array<ArrayBuffer>;
			jwt: string;
			status: number;
		}> = [];
		const fetchFn: FetchFn = async (input, init) => {
			const req =
				input instanceof Request ? input : new Request(String(input), init);
			const body = new Uint8Array(await req.clone().arrayBuffer());
			const res = req.url.startsWith(BASE)
				? await t.auth.handler(req)
				: req.url === REMOTE
					? Response.json({ data: "remote" })
					: req.url === STATUS
						? Response.json({ status: "completed", data: "done" })
						: new Response("not found", { status: 404 });
			const auth = req.headers.get("authorization");
			if (auth?.startsWith("Bearer ")) {
				sent.push({
					url: req.url,
					method: req.method,
					body,
					jwt: auth.slice(7),
					status: res.status,
				});
			}
			return res;
		};
		const client = createAgentAuthClient({
			storage: createMemoryStorage(),
			fetch: fetchFn,
			approvalTimeoutMs: 1_000,
		});
		const { agentId } = await client.connectAgent({
			provider: BASE,
			mode: "autonomous",
			capabilities: ["read_data", "slow_job"],
		});
		expect(
			(
				await client.requestCapability({
					agentId,
					capabilities: ["remote_tool"],
				})
			).granted,
		).toContain("remote_tool");
		await client.listCapabilities({ provider: API, agentId, limit: 10 });
		await client.listCapabilities({ provider: API, limit: 10 });
		await client.describeCapability({
			provider: API,
			name: "read_data",
			agentId,
		});
		await client.agentStatus(agentId);
		expect(
			await client.executeCapability({
				agentId,
				capability: "read_data",
				arguments: { q: "é" },
			}),
		).toEqual({ data: { executed: "read_data" } });
		expect(
			await client.executeCapability({ agentId, capability: "slow_job" }),
		).toEqual({ status: "completed", data: "done" });
		const batch = await client.batchExecuteCapabilities({
			agentId,
			requests: [
				{ capability: "read_data" },
				{ capability: "remote_tool", arguments: { x: 1 } },
			],
		});
		expect(batch.responses).toHaveLength(2);
		await client.rotateAgentKey(agentId);
		await client.disconnectAgent(agentId);

		expect(sent.length).toBeGreaterThan(10);
		const jtis = new Set<string>();
		for (const request of sent) {
			const claims = decodeJwt(request.jwt);
			const url = new URL(request.url);
			expect(claims.htu, request.url).toBe(`${url.origin}${url.pathname}`);
			expect(claims.htm, request.url).toBe(request.method);
			expect(claims.ath, request.url).toBe(await sha256(request.body));
			expect(claims.htq, request.url).toBe(
				await sha256(new TextEncoder().encode(url.search.slice(1))),
			);
			expect(jtis.has(String(claims.jti)), request.url).toBe(false);
			jtis.add(String(claims.jti));
			// Executions at this server name it; one at another location names that location.
			if (request.url === REMOTE) {
				expect(claims.aud).toBe(REMOTE);
			} else if (request.url === STATUS) {
				expect(claims.aud).toBe(API);
			} else {
				expect(claims.aud).toBe(API);
				expect(request.status, request.url).toBeLessThan(400);
			}
		}
		const urls = sent.map((r) => new URL(r.url).pathname);
		expect(urls).toContain("/api/auth/capability/batch-execute");
		expect(sent.some((r) => r.url === REMOTE)).toBe(true);
		expect(sent.some((r) => r.url === STATUS)).toBe(true);
	});
});
