import { getTestInstance } from "entro-auth/test";
import { importJWK, SignJWT } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	computeThumbprint,
	createTestClient,
	generateTestKeypair,
	json,
} from "./helpers";

/**
 * Agent and host JWTs are bound to this server's base URL. Without a
 * configured one the plugin starts only when NODE_ENV names development or
 * test, falls back to the origin of each request with one warning, and
 * serves loopback hosts only.
 */

function capturingLogger() {
	const warnings: string[] = [];
	return {
		warnings,
		logger: {
			level: "warn" as const,
			log: (level: string, message: string) => {
				if (level === "warn") warnings.push(message);
			},
		},
	};
}

/** The plugin and a test instance as they load under `nodeENV`. */
async function underNodeEnv(nodeENV: string) {
	vi.doMock("@entro-auth/core/env", async () => ({
		...(await vi.importActual<object>("@entro-auth/core/env")),
		nodeENV,
		isProduction: nodeENV === "production",
		isDevelopment: () => nodeENV === "dev" || nodeENV === "development",
		isTest: () => nodeENV === "test",
	}));
	vi.resetModules();
	const { agentAuth: plugin } = await import("../index");
	const { getTestInstance: instance } = await import("entro-auth/test");
	return { plugin, instance };
}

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

/**
 * A self-registration sent to `base` with `Host` naming it, its JWT made for
 * that base URL: what a JWT minted for another server looks like when it is
 * replayed here with that server's name.
 */
async function selfRegisterAt(
	handler: (req: Request) => Promise<Response>,
	base: string,
) {
	const host = await generateTestKeypair();
	const agent = await generateTestKeypair();
	const iss = await computeThumbprint(host.publicKey);
	const url = `${base}/agent/register`;
	const body = JSON.stringify({ name: "x", mode: "autonomous" });
	const jwt = await new SignJWT({
		host_public_key: host.publicKey,
		agent_public_key: agent.publicKey,
		htu: url,
		htm: "POST",
		ath: await digest(body),
		htq: await digest(""),
	})
		.setProtectedHeader({ alg: "EdDSA", typ: "host+jwt" })
		.setIssuer(iss)
		.setSubject(iss)
		.setAudience(base)
		.setIssuedAt()
		.setExpirationTime("60s")
		.setJti(crypto.randomUUID())
		.sign(await importJWK(host.privateKey, "EdDSA"));
	return handler(
		new Request(url, {
			method: "POST",
			headers: {
				host: new URL(base).host,
				authorization: `Bearer ${jwt}`,
				"content-type": "application/json",
			},
			body,
		}),
	);
}

const AUTONOMOUS = {
	modes: ["autonomous" as const],
	allowDynamicHostRegistration: true,
	resolveAutonomousUser: async ({ hostId }: { hostId: string }) => ({
		id: `auto-${hostId}`,
		name: "auto",
		email: `auto-${hostId}@example.com`,
		emailVerified: false,
		image: null,
		createdAt: new Date(),
		updatedAt: new Date(),
	}),
};

describe("without a configured base URL", () => {
	afterEach(() => {
		vi.doUnmock("@entro-auth/core/env");
		vi.resetModules();
	});

	it("starts under NODE_ENV=test, warns once, and serves the test client's loopback origin", async () => {
		const { warnings, logger } = capturingLogger();
		const t = await getTestInstance(
			{ baseURL: undefined, logger, plugins: [agentAuth()] },
			{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
		);
		const client = createTestClient((req) => t.auth.handler(req));
		const { headers } = await t.signInWithTestUser();
		const host = await generateTestKeypair();
		const created = await client.authedPost(
			"/host/create",
			{ name: "dev", public_key: host.publicKey, default_capabilities: [] },
			headers.get("cookie") ?? "",
		);
		expect(created.status).toBe(200);
		const { agentId } = await client.registerAgentViaHost({
			hostKeypair: host,
			agentKeypair: await generateTestKeypair(),
			hostId: (await json<{ hostId: string }>(created)).hostId,
		});
		expect(agentId).toEqual(expect.any(String));
		expect(API.startsWith("http://localhost:3000")).toBe(true);
		// The same instance, asked under another name.
		const foreign = await t.auth.handler(
			new Request("https://evil.example/api/auth/capability/list", {
				headers: { host: "evil.example" },
			}),
		);
		expect(foreign.status).toBe(400);
		expect((await json<{ message?: string }>(foreign)).message).toMatch(
			/loopback/,
		);
		expect(warnings.filter((w) => w.includes("[agent-auth]"))).toEqual([
			expect.stringMatching(/no base URL is configured/i),
		]);
	});

	it("refuses to start unless NODE_ENV names development or test", async () => {
		for (const nodeENV of ["", "production", "staging"]) {
			const { plugin, instance } = await underNodeEnv(nodeENV);
			await expect(
				instance({ baseURL: undefined, plugins: [plugin()] }),
				`NODE_ENV=${JSON.stringify(nodeENV)}`,
			).rejects.toThrow(/needs a configured base URL/);
			vi.doUnmock("@entro-auth/core/env");
		}
	});

	it("in development, serves loopback hosts only, so a foreign Host cannot drive it", async () => {
		const { plugin, instance } = await underNodeEnv("development");
		const { warnings, logger } = capturingLogger();
		const t = await instance({
			baseURL: undefined,
			logger,
			plugins: [plugin(AUTONOMOUS)],
		});
		const handler = (req: Request) => t.auth.handler(req);
		for (const base of [
			"http://localhost:3000/api/auth",
			"http://127.0.0.1:3000/api/auth",
			"http://[::1]:3000/api/auth",
			"http://app.localhost:3000/api/auth",
		]) {
			const res = await selfRegisterAt(handler, base);
			expect(res.status, base).toBe(200);
		}
		// A JWT minted for another server, replayed with that server's name.
		const foreign = await selfRegisterAt(
			handler,
			"https://evil.example/api/auth",
		);
		expect(foreign.status).toBe(400);
		expect((await json<{ message?: string }>(foreign)).message).toMatch(
			/loopback/,
		);
		const agents = await (
			await t.auth.$context
		).adapter.count({
			model: "agent",
		});
		expect(agents).toBe(4);
		expect(warnings.filter((w) => w.includes("[agent-auth]"))).toEqual([
			expect.stringMatching(/no base URL is configured/i),
		]);
	});
});

describe("trustProxy", () => {
	it("is accepted, has no effect, and logs one warning", async () => {
		const { warnings, logger } = capturingLogger();
		await getTestInstance({
			logger,
			plugins: [agentAuth({ trustProxy: true })],
		});
		expect(warnings.filter((w) => w.includes("trustProxy"))).toHaveLength(1);
	});
});

describe("proofOfPresence without a single configured base URL", () => {
	it("needs rpId and origin, and says so", async () => {
		for (const baseURL of [
			undefined,
			{ allowedHosts: ["a.example.com", "b.example.com"] },
		]) {
			await expect(
				getTestInstance({
					baseURL,
					plugins: [agentAuth({ proofOfPresence: { enabled: true } })],
				}),
			).rejects.toThrow(/proofOfPresence needs rpId and origin/);
			await expect(
				getTestInstance({
					baseURL,
					plugins: [
						agentAuth({
							proofOfPresence: {
								enabled: true,
								rpId: "example.com",
								origin: "https://example.com",
							},
						}),
					],
				}),
			).resolves.toBeDefined();
		}
	});
});
