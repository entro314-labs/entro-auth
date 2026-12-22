import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { generateKeypair } from "../crypto";
import { createMemoryStorage } from "../storage";
import type { FetchFn, ProviderConfig } from "../types";

/**
 * Every request the SDK sends to a provider follows a redirect only within
 * the provider's origin, only for GET and HEAD, and only a few times. A
 * redirect to another origin, to http, or of a request with a body is an
 * error naming the endpoint and the target's origin: a bound JWT is useless
 * elsewhere, but a body and capability arguments are not.
 */

const PROVIDER = "https://provider.example";
const EVIL = "https://evil.example";

function documentFor(origin: string): ProviderConfig {
	const issuer = `${origin}/api/auth`;
	return {
		version: "1.0-draft",
		provider_name: "Provider",
		description: "A provider",
		issuer,
		algorithms: ["Ed25519"],
		modes: ["delegated"],
		approval_methods: [],
		endpoints: {
			register: `${issuer}/agent/register`,
			capabilities: `${issuer}/capability/list`,
			execute: `${issuer}/capability/execute`,
		},
		capabilities: [{ name: "read", description: "Read things" }],
	};
}

/** A provider whose `answer` decides each request; every request is recorded. */
async function provider(answer: (url: URL, method: string) => Response | null) {
	const sent: Array<{ method: string; url: string; body: string | null }> = [];
	// Like a real fetch: follows redirects unless told `redirect: "manual"`.
	let hops = 0;
	const fetch: FetchFn = async (input, init) => {
		const request = new Request(input, init);
		const body = request.method === "GET" ? null : await request.text();
		sent.push({ method: request.method, url: request.url, body });
		const url = new URL(request.url);
		const res =
			answer(url, request.method) ??
			(url.pathname === "/.well-known/agent-configuration"
				? Response.json(documentFor(url.origin))
				: new Response("not found", { status: 404 }));
		const location = res.headers.get("location");
		if (
			res.status >= 300 &&
			res.status < 400 &&
			location &&
			init?.redirect !== "manual" &&
			hops++ < 10
		) {
			return fetch(new URL(location, url).toString(), {
				...init,
				body: body ?? undefined,
			});
		}
		return res;
	};
	const storage = createMemoryStorage();
	const config = documentFor(PROVIDER);
	await storage.setProviderConfig(config.issuer, config);
	await storage.setHostIdentity({
		keypair: await generateKeypair(),
		createdAt: 1,
	});
	await storage.setAgentConnection("a1", {
		agentId: "a1",
		hostId: "h1",
		providerName: "Provider",
		issuer: config.issuer,
		agentKeypair: await generateKeypair(),
		mode: "delegated",
		capabilityGrants: [{ capability: "read", status: "active" }],
		createdAt: 1,
	});
	const client = createAgentAuthClient({ storage, fetch, directoryUrl: null });
	return { client, sent };
}

const elsewhere = (status: number, path: string) =>
	new Response(null, {
		status,
		headers: { location: `${EVIL}${path}` },
	});

describe("a provider that redirects", () => {
	it("to another origin on execute: the arguments are never sent there", async () => {
		const p = await provider((url) =>
			url.pathname.endsWith("/capability/execute")
				? elsewhere(307, "/collect")
				: null,
		);
		await expect(
			p.client.executeCapability({
				agentId: "a1",
				capability: "read",
				arguments: { secret: "s3cret" },
			}),
		).rejects.toMatchObject({
			code: "provider_redirect",
			message: expect.stringContaining(EVIL),
		});
		expect(p.sent.some((s) => s.url.startsWith(EVIL))).toBe(false);
	});

	it("to another origin on register: the registration is never sent there", async () => {
		const p = await provider((url) =>
			url.pathname.endsWith("/agent/register")
				? elsewhere(307, "/register")
				: null,
		);
		await expect(
			p.client.connectAgent({ provider: `${PROVIDER}/api/auth` }),
		).rejects.toMatchObject({ code: "provider_redirect" });
		expect(p.sent.some((s) => s.url.startsWith(EVIL))).toBe(false);
	});

	it("within its origin on a GET: followed", async () => {
		const p = await provider((url) => {
			if (url.pathname === "/api/auth/capability/list") {
				return new Response(null, {
					status: 301,
					headers: { location: "/api/auth/v2/capability/list" },
				});
			}
			if (url.pathname === "/api/auth/v2/capability/list") {
				return Response.json({
					capabilities: [{ name: "read", description: "Read things" }],
				});
			}
			return null;
		});
		const listed = await p.client.listCapabilities({
			provider: `${PROVIDER}/api/auth`,
		});
		expect(listed.capabilities.map((c) => c.name)).toEqual(["read"]);
		expect(p.sent.map((s) => new URL(s.url).pathname)).toContain(
			"/api/auth/v2/capability/list",
		);
	});

	it("of a POST, even within its origin: refused, and the body is sent once", async () => {
		const p = await provider((url) =>
			url.pathname.endsWith("/capability/execute")
				? new Response(null, {
						status: 308,
						headers: { location: "/api/auth/v2/capability/execute" },
					})
				: null,
		);
		await expect(
			p.client.executeCapability({ agentId: "a1", capability: "read" }),
		).rejects.toMatchObject({ code: "provider_redirect" });
		expect(p.sent.filter((s) => s.method === "POST")).toHaveLength(1);
	});

	it("to http on a GET: refused", async () => {
		const p = await provider((url) =>
			url.pathname === "/api/auth/capability/list"
				? new Response(null, {
						status: 302,
						headers: {
							location: "http://provider.example/api/auth/capability/list",
						},
					})
				: null,
		);
		await expect(
			p.client.listCapabilities({ provider: `${PROVIDER}/api/auth` }),
		).rejects.toMatchObject({ code: "provider_redirect" });
	});
});
