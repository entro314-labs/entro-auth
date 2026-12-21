import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import {
	agentAuth,
	agentAuthClientPlugin,
	API,
	createTestClient,
	expectError,
	generateTestKeypair,
	json,
	registerAgentViaJwksHost,
} from "./helpers";

// A runtime whose Web Crypto API has no ML-DSA, for every test in this file.
// The test's own keys are made before the mock refuses anything.
const runtime = vi.hoisted(() => ({ refuseMlDsa: false }));

vi.mock("jose", async (importOriginal) => {
	const actual = await importOriginal<typeof import("jose")>();
	return {
		...actual,
		generateKeyPair: (async (alg, options) => {
			if (runtime.refuseMlDsa && alg.startsWith("ML-DSA-")) {
				throw new DOMException("Unrecognized name.", "NotSupportedError");
			}
			return actual.generateKeyPair(alg, options);
		}) satisfies typeof actual.generateKeyPair,
	};
});

describe("ML-DSA keys on a runtime without ML-DSA", () => {
	it("are neither advertised nor accepted, and the deployment says why", async () => {
		const { publicKey } = await generateTestKeypair("ML-DSA-65");
		const jwksHostKeypair = await generateTestKeypair("ML-DSA-65");
		runtime.refuseMlDsa = true;

		const warnings: string[] = [];
		const t = await getTestInstance(
			{
				logger: {
					level: "warn",
					log: (level, message) => {
						if (level === "warn") warnings.push(message);
					},
				},
				plugins: [
					agentAuth({ allowedKeyAlgorithms: ["Ed25519", "ML-DSA-65"] }),
				],
			},
			{ clientOptions: { plugins: [agentAuthClientPlugin()] } },
		);
		const client = createTestClient((req) => t.auth.handler(req));

		const discovery = await client.api("/agent-configuration", {
			method: "GET",
		});
		expect(
			(await json<{ algorithms: string[] }>(discovery)).algorithms,
		).toEqual(["Ed25519"]);
		expect(
			warnings.some(
				(m) =>
					m.startsWith("[agent-auth]") &&
					m.includes("ML-DSA-65") &&
					m.includes("cannot verify"),
			),
		).toBe(true);

		const { headers, user } = await t.signInWithTestUser();
		const cookie = headers.get("cookie") ?? "";
		await expectError(
			await client.authedPost(
				"/host/create",
				{ name: "Host", public_key: publicKey },
				cookie,
			),
			"unsupported_algorithm",
		);
		const ed25519 = await generateTestKeypair();
		const created = await client.authedPost(
			"/host/create",
			{ name: "Host", public_key: ed25519.publicKey },
			cookie,
		);
		expect(created.ok).toBe(true);

		// A key read from a JWKS URL is refused too, not handed to a Web Crypto
		// API that cannot import it.
		const res = await registerAgentViaJwksHost({
			client,
			adapter: (await t.auth.$context).adapter,
			userId: user.id,
			hostKeypair: jwksHostKeypair,
		});
		expect(res.status).toBe(401);
		expect((await json<{ error: string }>(res)).error).toBe(
			"unsupported_algorithm",
		);
	});
});
