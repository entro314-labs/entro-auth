import type { JWK } from "jose";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { jwksCache, verifyJwsAccessToken } from "./verify";

const issuer = "https://auth.example.com";
const audience = "https://api.example.com";
const mockedFetch = vi.fn<typeof fetch>();

async function createKey(kid: string) {
	const { publicKey, privateKey } = await generateKeyPair("RS256", {
		extractable: true,
	});
	const publicJWK: JWK = { ...(await exportJWK(publicKey)), kid, alg: "RS256" };
	const token = await new SignJWT({ sub: "user-1", iss: issuer, aud: audience })
		.setProtectedHeader({ alg: "RS256", kid })
		.setIssuedAt()
		.setExpirationTime("1h")
		.sign(privateKey);
	return { publicJWK, token };
}

function verify(token: string, jwksFetch: string) {
	return verifyJwsAccessToken(token, {
		jwksFetch,
		verifyOptions: { issuer, audience },
	});
}

describe("remote key set bounds", () => {
	const originalFetch = globalThis.fetch;
	beforeAll(() => {
		globalThis.fetch = mockedFetch;
	});
	afterEach(() => {
		mockedFetch.mockReset();
		jwksCache.clear();
	});
	afterAll(() => {
		globalThis.fetch = originalFetch;
	});

	it("keeps at most 100 key set URLs, dropping the least recently used", async () => {
		const { publicJWK, token } = await createKey("bounded-cache");
		mockedFetch.mockImplementation(async () =>
			Response.json({ keys: [publicJWK] }),
		);
		const url = (i: number) => `https://issuer-${i}.example.com/jwks`;

		await verify(token, url(0));
		for (let i = 1; i <= 100; i++) {
			await verify(token, url(i));
			// Keep the first URL in use, so the second is the oldest.
			if (i === 50) await verify(token, url(0));
		}

		expect(jwksCache.size).toBe(100);
		expect(jwksCache.has(url(0))).toBe(true);
		expect(jwksCache.has(url(1))).toBe(false);
		expect(jwksCache.has(url(100))).toBe(true);
	});

	it("refuses a key set whose declared size is over 64 KiB", async () => {
		const { publicJWK, token } = await createKey("declared-size");
		const body = JSON.stringify({ keys: [publicJWK], pad: "x".repeat(70_000) });
		mockedFetch.mockResolvedValueOnce(
			new Response(body, {
				headers: {
					"content-type": "application/json",
					"content-length": String(body.length),
				},
			}),
		);

		await expect(verify(token, `${issuer}/declared/jwks`)).rejects.toThrow();
	});

	it("refuses a streamed key set that grows over 64 KiB", async () => {
		const { publicJWK, token } = await createKey("streamed-size");
		const body = JSON.stringify({ keys: [publicJWK], pad: "x".repeat(70_000) });
		const bytes = new TextEncoder().encode(body);
		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				for (let i = 0; i < bytes.length; i += 8_192) {
					controller.enqueue(bytes.slice(i, i + 8_192));
				}
				controller.close();
			},
		});
		mockedFetch.mockResolvedValueOnce(
			new Response(stream, { headers: { "content-type": "application/json" } }),
		);

		await expect(verify(token, `${issuer}/streamed/jwks`)).rejects.toThrow();
	});

	it("accepts a key set under 64 KiB", async () => {
		const { publicJWK, token } = await createKey("small");
		mockedFetch.mockResolvedValueOnce(Response.json({ keys: [publicJWK] }));

		await expect(verify(token, `${issuer}/small/jwks`)).resolves.toMatchObject({
			sub: "user-1",
		});
	});
});
