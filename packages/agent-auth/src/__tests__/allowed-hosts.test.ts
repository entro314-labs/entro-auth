import { getTestInstance } from "entro-auth/test";
import { importJWK, SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import type { AgentJWK } from "../types";
import {
	agentAuth,
	computeThumbprint,
	generateTestKeypair,
	json,
} from "./helpers";

/**
 * With a dynamic `baseURL.allowedHosts`, the base URL is resolved per request
 * from the allowed hosts. A JWT's audience must be the base URL the request
 * was resolved to, and a host registered under one base URL (with its
 * agents) cannot be used under another.
 */

type Keypair = { publicKey: AgentJWK; privateKey: AgentJWK };

const A = "https://a.example.com/api/auth";
const B = "https://b.example.com/api/auth";

function base64url(bytes: Uint8Array): string {
	let binary = "";
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

async function digest(text: string): Promise<string> {
	return base64url(
		new Uint8Array(
			await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
		),
	);
}

async function sign(
	key: Keypair,
	typ: "host+jwt" | "agent+jwt",
	claims: Record<string, unknown>,
	o: {
		iss?: string;
		sub: string;
		aud: string;
		url: string;
		method: string;
		body: string;
	},
): Promise<string> {
	const url = new URL(o.url);
	const builder = new SignJWT({
		...claims,
		htu: `${url.origin}${url.pathname}`,
		htm: o.method,
		ath: await digest(o.body),
		htq: await digest(url.search.replace(/^\?/, "")),
	})
		.setProtectedHeader({ alg: "EdDSA", typ })
		.setSubject(o.sub)
		.setAudience(o.aud)
		.setIssuedAt()
		.setExpirationTime("60s")
		.setJti(crypto.randomUUID());
	if (o.iss) builder.setIssuer(o.iss);
	return builder.sign(await importJWK(key.privateKey, "EdDSA"));
}

async function setup() {
	const t = await getTestInstance({
		baseURL: {
			allowedHosts: ["a.example.com", "b.example.com"],
			protocol: "https",
		},
		plugins: [
			agentAuth({
				capabilities: [{ name: "read_data", description: "Read data" }],
				modes: ["autonomous"],
				allowDynamicHostRegistration: true,
				defaultHostCapabilities: ["read_data"],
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

	/** A request to `base` + `path`, resolved by its host. */
	const send = (
		base: string,
		path: string,
		jwt: string,
		init: { method: string; body?: string },
	) =>
		t.auth.handler(
			new Request(`${base}${path}`, {
				method: init.method,
				headers: {
					host: new URL(base).host,
					authorization: `Bearer ${jwt}`,
					"content-type": "application/json",
				},
				body: init.body,
			}),
		);

	/** A host that registers itself, and its first agent, under `base`. */
	async function selfRegister(base: string, host: Keypair, name: string) {
		const agent = await generateTestKeypair();
		const iss = await computeThumbprint(host.publicKey);
		const body = JSON.stringify({ name, mode: "autonomous" });
		const res = await send(
			base,
			"/agent/register",
			await sign(
				host,
				"host+jwt",
				{ host_public_key: host.publicKey, agent_public_key: agent.publicKey },
				{
					iss,
					sub: iss,
					aud: base,
					url: `${base}/agent/register`,
					method: "POST",
					body,
				},
			),
			{ method: "POST", body },
		);
		const out = await json<{ agent_id: string; host_id: string }>(res);
		expect(res.status, JSON.stringify(out)).toBe(200);
		return { agent, agentId: out.agent_id, hostId: out.host_id, iss };
	}

	return { t, send, selfRegister };
}

describe("a dynamic baseURL.allowedHosts", () => {
	it("refuses a JWT whose audience is another allowed host than the request's", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const { hostId } = await s.selfRegister(A, host, "first");
		const path = `/agent/status?agent_id=x`;
		const res = await s.send(
			B,
			path,
			await sign(
				host,
				"host+jwt",
				{},
				{
					iss: hostId,
					sub: hostId,
					aud: A,
					url: `${B}${path}`,
					method: "GET",
					body: "",
				},
			),
			{ method: "GET" },
		);
		expect(res.status).toBe(401);
	});

	it("keeps a host and its agents to the base URL the host registered under", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const { agent, agentId, hostId } = await s.selfRegister(A, host, "first");

		const session = (base: string) =>
			sign(
				agent,
				"agent+jwt",
				{},
				{
					sub: agentId,
					aud: base,
					url: `${base}/agent/session`,
					method: "GET",
					body: "",
				},
			).then((jwt) => s.send(base, "/agent/session", jwt, { method: "GET" }));
		expect((await session(A)).status).toBe(200);

		// The same agent, its JWT addressed to the other allowed host.
		const underB = await session(B);
		expect(underB.status).toBe(401);
		expect((await json<{ message?: string }>(underB)).message).toMatch(
			/registered under another base URL/,
		);

		// The host, registering another agent under the other allowed host.
		const other = await generateTestKeypair();
		const body = JSON.stringify({ name: "second", mode: "autonomous" });
		const res = await s.send(
			B,
			"/agent/register",
			await sign(
				host,
				"host+jwt",
				{ agent_public_key: other.publicKey },
				{
					iss: hostId,
					sub: hostId,
					aud: B,
					url: `${B}/agent/register`,
					method: "POST",
					body,
				},
			),
			{ method: "POST", body },
		);
		expect(res.status).toBe(401);

		// Under its own base URL it still registers agents.
		const ok = await s.send(
			A,
			"/agent/register",
			await sign(
				host,
				"host+jwt",
				{ agent_public_key: other.publicKey },
				{
					iss: hostId,
					sub: hostId,
					aud: A,
					url: `${A}/agent/register`,
					method: "POST",
					body,
				},
			),
			{ method: "POST", body },
		);
		expect(ok.status).toBe(200);
	});

	it("keeps a host found by its key to its base URL too (register and claim)", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const { agentId, hostId, iss } = await s.selfRegister(A, host, "first");
		// A row an earlier version wrote: its kid is not the key's thumbprint,
		// so the host is found by its key, not by iss.
		const context = await s.t.auth.$context;
		await context.adapter.update({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
			update: { kid: "client-chosen-kid" },
		});

		const send = async (
			base: string,
			path: string,
			body: string,
			claims = {},
		) =>
			s.send(
				base,
				path,
				await sign(
					host,
					"host+jwt",
					{ host_public_key: host.publicKey, ...claims },
					{
						iss,
						sub: iss,
						aud: base,
						url: `${base}${path}`,
						method: "POST",
						body,
					},
				),
				{ method: "POST", body },
			);
		const registerBody = JSON.stringify({ name: "second", mode: "autonomous" });
		const other = (await generateTestKeypair()).publicKey;
		const underB = await send(B, "/agent/register", registerBody, {
			agent_public_key: other,
		});
		expect(underB.status).toBe(401);
		expect((await json<{ message?: string }>(underB)).message).toMatch(
			/registered under another base URL/,
		);
		const claimUnderB = await send(
			B,
			"/agent/claim",
			JSON.stringify({ agent_id: agentId }),
		);
		expect(claimUnderB.status).toBe(401);

		// Under its own base URL the same host still registers.
		const underA = await send(A, "/agent/register", registerBody, {
			agent_public_key: other,
		});
		expect(underA.status).toBe(200);
	});

	it("reports an agent of a host registered under one base URL as inactive when introspected under another", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const { agent, agentId } = await s.selfRegister(A, host, "first");
		const introspect = async (base: string) => {
			const token = await sign(
				agent,
				"agent+jwt",
				{},
				{
					sub: agentId,
					aud: base,
					url: `${base}/agent/session`,
					method: "GET",
					body: "",
				},
			);
			const res = await s.t.auth.handler(
				new Request(`${base}/agent/introspect`, {
					method: "POST",
					headers: {
						host: new URL(base).host,
						"content-type": "application/json",
					},
					body: JSON.stringify({ token }),
				}),
			);
			expect(res.status).toBe(200);
			return (await json<{ active: boolean }>(res)).active;
		};
		expect(await introspect(B)).toBe(false);
		expect(await introspect(A)).toBe(true);
	});

	it("binds a host with no recorded base URL once, when two first requests race under different names", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const { hostId } = await s.selfRegister(A, host, "first");
		const context = await s.t.auth.$context;
		await context.adapter.update({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
			update: { audience: null },
		});
		// Registration reads the host first and checks its base URL last.
		const register = async (base: string) => {
			const body = JSON.stringify({ name: `via-${base}`, mode: "autonomous" });
			return s.send(
				base,
				"/agent/register",
				await sign(
					host,
					"host+jwt",
					{ agent_public_key: (await generateTestKeypair()).publicKey },
					{
						iss: hostId,
						sub: hostId,
						aud: base,
						url: `${base}/agent/register`,
						method: "POST",
						body,
					},
				),
				{ method: "POST", body },
			);
		};
		const [underA, underB] = await Promise.all([register(A), register(B)]);
		const statuses = [underA.status, underB.status].sort();
		expect(statuses).toEqual([200, 401]);
		const bound = underA.status === 200 ? A : B;
		const row = await context.adapter.findOne<{ audience: string | null }>({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
		});
		expect(row?.audience).toBe(bound);
	});

	it("binds a host created before its base URL was recorded to its first verified request", async () => {
		const s = await setup();
		const host = await generateTestKeypair();
		const { agent, agentId, hostId } = await s.selfRegister(A, host, "first");
		const context = await s.t.auth.$context;
		const audienceOf = async () =>
			(
				await context.adapter.findOne<{ audience: string | null }>({
					model: "agentHost",
					where: [{ field: "id", value: hostId }],
				})
			)?.audience ?? null;
		expect(await audienceOf()).toBe(A);
		await context.adapter.update({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
			update: { audience: null },
		});

		const session = (base: string) =>
			sign(
				agent,
				"agent+jwt",
				{},
				{
					sub: agentId,
					aud: base,
					url: `${base}/agent/session`,
					method: "GET",
					body: "",
				},
			).then((jwt) => s.send(base, "/agent/session", jwt, { method: "GET" }));
		expect((await session(B)).status).toBe(200);
		await vi.waitFor(async () => expect(await audienceOf()).toBe(B));
		expect((await session(A)).status).toBe(401);
	});
});
