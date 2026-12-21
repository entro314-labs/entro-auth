import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	createTestClient,
	generateTestKeypair,
	json,
} from "./helpers";

/**
 * Agent and host JWTs are bound to this server's base URL. In production the
 * plugin refuses to start without a configured one; in development it falls
 * back to the origin of each request, with one warning.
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

describe("without a configured base URL", () => {
	afterEach(() => {
		vi.doUnmock("@entro-auth/core/env");
		vi.resetModules();
	});

	it("starts in development, warns once, and checks JWTs against the request's origin", async () => {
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
		expect(warnings.filter((w) => w.includes("[agent-auth]"))).toEqual([
			expect.stringMatching(/no base URL is configured/i),
		]);
	});

	it("refuses to start in production", async () => {
		vi.doMock("@entro-auth/core/env", async () => ({
			...(await vi.importActual<object>("@entro-auth/core/env")),
			isProduction: true,
		}));
		vi.resetModules();
		const { agentAuth: productionAgentAuth } = await import("../index");
		const { getTestInstance: productionTestInstance } =
			await import("entro-auth/test");
		await expect(
			productionTestInstance({
				baseURL: undefined,
				plugins: [productionAgentAuth()],
			}),
		).rejects.toThrow(/needs a configured base URL in production/);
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
