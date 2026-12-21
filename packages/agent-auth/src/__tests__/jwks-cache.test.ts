import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryJwksCache } from "../utils/jwks-cache";

const VALID_JWKS_URL = "https://example.com/.well-known/jwks.json";
const TEST_KEY = {
	kty: "OKP",
	crv: "Ed25519",
	x: "test-x-coordinate",
	kid: "key-1",
};
const VALID_JWKS_RESPONSE = JSON.stringify({ keys: [TEST_KEY] });

describe("MemoryJwksCache — URL validation", () => {
	const cache = createMemoryJwksCache();

	it("rejects non-HTTPS URLs", async () => {
		const result = await cache.getKeyByKid(
			"http://example.com/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects localhost", async () => {
		const result = await cache.getKeyByKid(
			"https://localhost/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects 127.0.0.1", async () => {
		const result = await cache.getKeyByKid(
			"https://127.0.0.1/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects ::1", async () => {
		const result = await cache.getKeyByKid(
			"https://[::1]/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects 0.0.0.0", async () => {
		const result = await cache.getKeyByKid(
			"https://0.0.0.0/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects 10.x private range", async () => {
		const result = await cache.getKeyByKid(
			"https://10.0.0.1/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects 172.16-31.x private range", async () => {
		const result = await cache.getKeyByKid(
			"https://172.16.0.1/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects 192.168.x private range", async () => {
		const result = await cache.getKeyByKid(
			"https://192.168.1.1/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects .local domains", async () => {
		const result = await cache.getKeyByKid(
			"https://myhost.local/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects .internal domains", async () => {
		const result = await cache.getKeyByKid(
			"https://service.internal/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	// Phase 1.8 fix: link-local IP blocking
	it("rejects 169.254.x.x link-local addresses", async () => {
		const result = await cache.getKeyByKid(
			"https://169.254.169.254/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects IPv6 link-local (fe80::)", async () => {
		const result = await cache.getKeyByKid(
			"https://[fe80::1]/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects IPv6 unique-local (fc00::)", async () => {
		const result = await cache.getKeyByKid(
			"https://[fc00::1]/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});

	it("rejects IPv6 unique-local (fd00::)", async () => {
		const result = await cache.getKeyByKid(
			"https://[fd00::1]/jwks",
			"kid",
			"host:test",
		);
		expect(result).toBeNull();
	});
});

describe("MemoryJwksCache — fetch behavior", () => {
	let originalFetch: typeof globalThis.fetch;

	beforeEach(() => {
		originalFetch = globalThis.fetch;
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
	});

	it("returns key when JWKS is valid", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(VALID_JWKS_RESPONSE, {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		);

		const cache = createMemoryJwksCache();
		const key = await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(key).toEqual(TEST_KEY);
	});

	it("returns null on non-200 response", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response("not found", { status: 404 }),
		);

		const cache = createMemoryJwksCache();
		const key = await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(key).toBeNull();
	});

	it("returns null when Content-Length exceeds 1MB", async () => {
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(VALID_JWKS_RESPONSE, {
				status: 200,
				headers: { "Content-Length": "2000000" },
			}),
		);

		const cache = createMemoryJwksCache();
		const key = await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(key).toBeNull();
	});

	it("returns null on fetch timeout/error", async () => {
		vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("timeout"));

		const cache = createMemoryJwksCache();
		const key = await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(key).toBeNull();
	});

	it("returns null for kid not in JWKS", async () => {
		// First call returns cached, second call re-fetches
		vi.spyOn(globalThis, "fetch").mockResolvedValue(
			new Response(VALID_JWKS_RESPONSE, { status: 200 }),
		);

		const cache = createMemoryJwksCache();
		const key = await cache.getKeyByKid(
			VALID_JWKS_URL,
			"nonexistent-kid",
			"host:test",
		);
		expect(key).toBeNull();
	});
});

describe("MemoryJwksCache — caching behavior", () => {
	let originalFetch: typeof globalThis.fetch;

	beforeEach(() => {
		originalFetch = globalThis.fetch;
		vi.useFakeTimers();
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		vi.useRealTimers();
	});

	it("caches JWKS for TTL duration", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(new Response(VALID_JWKS_RESPONSE, { status: 200 }));

		const cache = createMemoryJwksCache(60_000);

		await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		const callCount = fetchMock.mock.calls.length;

		// Second call within TTL should use cache
		await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(fetchMock.mock.calls.length).toBe(callCount);
	});

	it("re-fetches after TTL expires", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(new Response(VALID_JWKS_RESPONSE, { status: 200 }));

		const cache = createMemoryJwksCache(60_000);

		await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		const callsAfterFirst = fetchMock.mock.calls.length;

		vi.advanceTimersByTime(61_000);

		await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterFirst);
	});

	it("clear removes all cached entries", async () => {
		const fetchMock = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(new Response(VALID_JWKS_RESPONSE, { status: 200 }));

		const cache = createMemoryJwksCache();
		await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		const callsAfterFirst = fetchMock.mock.calls.length;

		cache.clear();

		await cache.getKeyByKid(VALID_JWKS_URL, "key-1", "host:test");
		expect(fetchMock.mock.calls.length).toBeGreaterThan(callsAfterFirst);
	});
});
