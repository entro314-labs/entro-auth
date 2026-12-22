import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { generateKeypair } from "../crypto";
import { createMemoryStorage } from "../storage";
import { getAgentAuthTools } from "../tools";
import type { FetchFn, ProviderConfig } from "../types";

/**
 * Each tool's MCP annotations say what it does. A tool marked read-only must
 * leave the provider store, the agent connections, the host identity and
 * every server untouched (it sends GET requests only); a tool that changes
 * any of them must not claim to be read-only. MCP clients decide which
 * calls need the user's confirmation from these hints.
 */

const STORED = "https://stored.example";
const OTHER = "https://other.example";
const DIRECTORY = "https://directory.test";

function documentFor(origin: string): ProviderConfig {
	const issuer = `${origin}/api/auth`;
	return {
		version: "1.0-draft",
		provider_name: origin.replace("https://", ""),
		description: "A provider",
		issuer,
		algorithms: ["Ed25519"],
		modes: ["delegated"],
		approval_methods: [],
		endpoints: {
			capabilities: `${issuer}/capability/list`,
			describe_capability: `${issuer}/capability/describe`,
			status: `${issuer}/agent/status`,
		},
	};
}

const listing = {
	...documentFor("https://listed.example"),
	url: "https://listed.example",
	directory: {
		host: "listed.example",
		state: "verified",
		listed_at: "2026-11-01T00:00:00.000Z",
		verified_at: "2026-12-21T00:00:00.000Z",
		checked_at: "2026-12-21T00:00:00.000Z",
		keys_changed_at: null,
		document_changed_at: null,
	},
};

/** A client with one stored provider (capabilities not cached), a host identity and one connection. */
async function world() {
	const requests: Array<{ method: string; url: string }> = [];
	const fetch: FetchFn = async (input, init) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		requests.push({ method: init?.method ?? "GET", url: url.toString() });
		if (url.origin === DIRECTORY) {
			if (url.pathname === "/api/search") {
				return Response.json({ providers: [listing] });
			}
			return Response.json({
				host: "listed.example",
				url: listing.url,
				state: "verified",
				provider: listing,
			});
		}
		if (url.pathname === "/.well-known/agent-configuration") {
			return Response.json(documentFor(url.origin));
		}
		if (url.pathname.endsWith("/capability/list")) {
			return Response.json({
				capabilities: [{ name: "read", description: "Read things" }],
			});
		}
		if (url.pathname.endsWith("/capability/describe")) {
			return Response.json({ name: "read", description: "Read things" });
		}
		if (url.pathname.endsWith("/agent/status")) {
			return Response.json({
				agent_id: "a1",
				status: "active",
				agent_capability_grants: [{ capability: "read", status: "active" }],
			});
		}
		return new Response("not found", { status: 404 });
	};
	const storage = createMemoryStorage();
	await storage.setProviderConfig(
		documentFor(STORED).issuer,
		documentFor(STORED),
	);
	const host = { keypair: await generateKeypair(), createdAt: 1 };
	await storage.setHostIdentity(host);
	await storage.setAgentConnection("a1", {
		agentId: "a1",
		hostId: "h1",
		providerName: "stored.example",
		issuer: documentFor(STORED).issuer,
		agentKeypair: await generateKeypair(),
		mode: "delegated",
		capabilityGrants: [],
		createdAt: 1,
	});
	const snapshot = async () =>
		JSON.stringify({
			providers: await storage.listProviderConfigs(),
			connections: await storage.listAgentConnections(),
			host: await storage.getHostIdentity(),
		});
	const tools = getAgentAuthTools(
		createAgentAuthClient({ storage, fetch, directoryUrl: DIRECTORY }),
	);
	return { tools, requests, snapshot };
}

/** Arguments that make each read-only tool do its work. */
const READ_ARGS: Record<string, Record<string, unknown>> = {
	search: { query: "read" },
	list_providers: {},
	search_providers: { intent: "anything" },
	get_directory_listing: { host: "listed.example" },
	list_capabilities: { provider: OTHER },
	describe_capability: { provider: OTHER, name: "read" },
	sign_jwt: {
		agent_id: "a1",
		url: `${STORED}/api/auth/agent/status`,
		method: "GET",
	},
};

describe("tool annotations", () => {
	it("are complete for every tool", async () => {
		const { tools } = await world();
		for (const tool of tools) {
			const hints = tool.annotations ?? {};
			for (const hint of [
				"readOnlyHint",
				"destructiveHint",
				"idempotentHint",
				"openWorldHint",
			] as const) {
				expect(typeof hints[hint], `${tool.name}.${hint}`).toBe("boolean");
			}
		}
	});

	it("mark read-only only tools that leave the store, the host identity and every server untouched", async () => {
		const { tools } = await world();
		const readOnly = tools.filter((t) => t.annotations?.readOnlyHint);
		expect(Object.keys(READ_ARGS).sort()).toEqual(
			readOnly.map((t) => t.name).sort(),
		);
		for (const tool of readOnly) {
			const w = await world();
			const before = await w.snapshot();
			const used = w.tools.find((t) => t.name === tool.name)!;
			await used.execute(READ_ARGS[tool.name]!);
			expect(await w.snapshot(), tool.name).toBe(before);
			expect(
				w.requests.filter((r) => r.method !== "GET"),
				tool.name,
			).toEqual([]);
		}
	});

	it("do not call a tool read-only when calling it changes the store", async () => {
		for (const [name, args] of [
			["discover_provider", { url: OTHER }],
			["agent_status", { agent_id: "a1" }],
		] as const) {
			const w = await world();
			const before = await w.snapshot();
			await w.tools.find((t) => t.name === name)!.execute(args);
			expect(await w.snapshot(), name).not.toBe(before);
			expect(
				w.tools.find((t) => t.name === name)!.annotations?.readOnlyHint,
				name,
			).toBe(false);
		}
	});
});

describe("the directory tools", () => {
	it("show the host first and the provider's own words only under self_declared", async () => {
		const { tools } = await world();
		const found = (await tools
			.find((t) => t.name === "search_providers")!
			.execute({ intent: "x" })) as {
			notice: string;
			candidates: Array<Record<string, unknown>>;
		};
		expect(found.notice).toMatch(/self-declared/);
		expect(found.notice).toMatch(/confirm/i);
		expect(Object.keys(found.candidates[0]!)[0]).toBe("host");
		expect(found.candidates[0]).toMatchObject({
			host: "listed.example",
			self_declared: { name: "listed.example" },
		});
		const shown = (await tools
			.find((t) => t.name === "get_directory_listing")!
			.execute({ host: "listed.example" })) as Record<string, unknown>;
		expect(Object.keys(shown)[0]).toBe("host");
		expect(shown).toMatchObject({ found: true, host: "listed.example" });
		expect(String(shown.notice)).toMatch(/unverified/i);
	});
});
