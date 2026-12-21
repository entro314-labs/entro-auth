import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import {
	agentAuth,
	agentAuthClientPlugin,
	createHostJWT,
	createTestClient,
	generateTestKeypair,
	json,
} from "./helpers";

function captureLogs() {
	const warnings: string[] = [];
	const log = (level: string, message: string) => {
		if (level === "warn") warnings.push(message);
	};
	return { warnings, logger: { level: "warn" as const, log } };
}

function secondaryStorage() {
	const store = new Map<string, string>();
	return {
		get: async (key: string) => store.get(key) ?? null,
		set: async (key: string, value: string) => {
			store.set(key, value);
		},
		delete: async (key: string) => {
			store.delete(key);
		},
		getAndDelete: async (key: string) => {
			const value = store.get(key) ?? null;
			store.delete(key);
			return value;
		},
		increment: async (key: string) => {
			const next = Number(store.get(key) ?? 0) + 1;
			store.set(key, String(next));
			return next;
		},
	};
}

describe("agent-auth warnings go through the framework logger", () => {
	it("logs the configuration warnings of init", async () => {
		const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const { warnings, logger } = captureLogs();
		await getTestInstance({
			logger,
			secondaryStorage: secondaryStorage(),
			plugins: [
				agentAuth({
					dangerouslySkipJtiCheck: true,
					proofOfPresence: { enabled: true },
					jtiCacheStorage: "memory",
					jwksCacheStorage: "memory",
				}),
			],
		});

		const agentAuthWarnings = warnings.filter((m) =>
			m.startsWith("[agent-auth]"),
		);
		expect(agentAuthWarnings).toEqual([
			expect.stringContaining("dangerouslySkipJtiCheck is enabled"),
			expect.stringContaining("passkey plugin is not installed"),
			expect.stringContaining("JTI cache is using in-memory storage"),
			expect.stringContaining("JWKS cache is using in-memory storage"),
		]);
		expect(
			consoleWarn.mock.calls.some((call) =>
				call.some(
					(arg) => typeof arg === "string" && arg.startsWith("[agent-auth]"),
				),
			),
		).toBe(false);
	});

	it("logs unchecked capability names during a request", async () => {
		const { warnings, logger } = captureLogs();
		const t = await getTestInstance(
			{ logger, plugins: [agentAuth({ modes: ["delegated"] })] },
			{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
		);
		const { headers } = await t.signInWithTestUser();
		const cookie = headers.get("cookie") ?? "";
		const client = createTestClient((req) => t.auth.handler(req));

		const hostKeypair = await generateTestKeypair();
		const createRes = await client.authedPost(
			"/host/create",
			{
				name: "Logged Host",
				public_key: hostKeypair.publicKey,
				default_capabilities: ["made_up"],
			},
			cookie,
		);
		const { hostId } = await json<{ hostId: string }>(createRes);
		const agentKeypair = await generateTestKeypair();
		const hostJWT = await createHostJWT(
			hostKeypair.privateKey,
			hostKeypair.publicKey,
			agentKeypair.publicKey,
			hostId,
		);
		const regRes = await client.api("/agent/register", {
			method: "POST",
			headers: { authorization: `Bearer ${hostJWT}` },
			body: JSON.stringify({ name: "Logged Agent", capabilities: ["made_up"] }),
		});
		expect(regRes.ok).toBe(true);

		expect(
			warnings.some(
				(m) =>
					m.startsWith("[agent-auth]") &&
					m.includes("made_up") &&
					m.includes("no capabilities list"),
			),
		).toBe(true);
	});
});
