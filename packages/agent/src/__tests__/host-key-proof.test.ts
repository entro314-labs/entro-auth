import { agentAuth } from "@entro-auth/agent-auth";
import { getTestInstance } from "entro-auth/test";
import { calculateJwkThumbprint, decodeJwt, decodeProtectedHeader } from "jose";
import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import {
	generateKeypair,
	HOST_KEY_PROOF_TYP,
	signHostKeyProof,
} from "../crypto";
import { createMemoryStorage } from "../storage";
import type { FetchFn } from "../types";

const BASE = "http://localhost:3000";

async function provider() {
	const t = await getTestInstance({ plugins: [agentAuth()] });
	const fetchFn: FetchFn = async (input, init) => {
		const req =
			input instanceof Request ? input : new Request(String(input), init);
		return req.url.startsWith(BASE)
			? t.auth.handler(req)
			: new Response("not found", { status: 404 });
	};
	const { headers, user } = await t.signInWithTestUser();
	const cookie = headers.get("cookie") ?? "";
	const post = (path: string, body: unknown) =>
		t.auth.handler(
			new Request(`${BASE}/api/auth${path}`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify(body),
			}),
		);
	return { t, fetchFn, user, post };
}

describe("host key proofs", () => {
	it("are short-lived JWTs signed by the host key, naming it and what they are bound to", async () => {
		const hostKeypair = await generateKeypair();
		const proof = await signHostKeyProof({
			hostKeypair,
			audience: BASE,
			nonce: "user-1",
			htu: `${BASE}/api/auth/host/create`,
		});
		expect(decodeProtectedHeader(proof).typ).toBe(HOST_KEY_PROOF_TYP);
		const claims = decodeJwt(proof);
		expect(claims.iss).toBe(
			await calculateJwkThumbprint(hostKeypair.publicKey),
		);
		expect(claims.nonce).toBe("user-1");
		expect(claims.aud).toBe(BASE);
		expect(claims.host_public_key).toEqual(hostKeypair.publicKey);
		expect(Number(claims.exp) - Number(claims.iat)).toBeLessThanOrEqual(60);
	});

	it("let a dashboard register this client's host for a signed-in user", async () => {
		const p = await provider();
		const storage = createMemoryStorage();
		const client = createAgentAuthClient({ storage, fetch: p.fetchFn });
		const { proof } = await client.createHostKeyProof({
			provider: BASE,
			userId: p.user.id,
		});
		const res = await p.post("/host/create", { name: "dashboard", proof });
		expect(res.ok).toBe(true);
		const host = await storage.getHostIdentity();
		const { hostId } = (await res.json()) as { hostId: string };
		const row = await (
			await p.t.auth.$context
		).adapter.findOne<{ kid: string }>({
			model: "agentHost",
			where: [{ field: "id", value: hostId }],
		});
		expect(row?.kid).toBe(
			await calculateJwkThumbprint(host!.keypair.publicKey),
		);
	});

	it("are sent when the client enrolls its host with a token", async () => {
		const p = await provider();
		const created = await p.post("/host/create", { name: "to enroll" });
		const { enrollmentToken } = (await created.json()) as {
			enrollmentToken: string;
		};
		const client = createAgentAuthClient({
			storage: createMemoryStorage(),
			fetch: p.fetchFn,
		});
		const enrolled = await client.enrollHost({
			provider: BASE,
			enrollmentToken,
		});
		expect(enrolled.status).toBe("active");
	});
});
