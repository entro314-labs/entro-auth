import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { createMemoryStorage } from "../storage";
import type { FetchFn, ProviderConfig } from "../types";

/**
 * The SDK and an agent directory: a listing is a pointer. The SDK takes its
 * exact host only, fetches the origin's own document, and refuses a listing
 * that is not verified or that names another issuer than the origin. A
 * directory that does not answer as one never breaks discovery by URL.
 *
 * Everything runs in-process: a fake directory and fake origins.
 */

const DIRECTORY = "https://directory.test";
const DAY = 24 * 60 * 60 * 1000;

function documentFor(
	origin: string,
	overrides: Partial<ProviderConfig> = {},
): ProviderConfig {
	const issuer = `${origin}/api/auth`;
	return {
		version: "1.0-draft",
		provider_name: "Example",
		description: "Example provider",
		issuer,
		algorithms: ["Ed25519"],
		modes: ["delegated"],
		approval_methods: ["device_authorization"],
		endpoints: {
			register: `${issuer}/agent/register`,
			capabilities: `${issuer}/capability/list`,
		},
		...overrides,
	};
}

/** What the directory says about a host: its copy of the document and its record. */
function listingFor(
	host: string,
	opts: {
		document?: Partial<ProviderConfig>;
		state?: "verified" | "stale" | "removed";
		keysChangedAt?: string | null;
		documentChangedAt?: string | null;
		directoryHost?: string;
	} = {},
) {
	const origin = `https://${host}`;
	return {
		...documentFor(origin, opts.document),
		url: origin,
		directory: {
			host: opts.directoryHost ?? host,
			state: opts.state ?? "verified",
			listed_at: "2026-11-01T00:00:00.000Z",
			verified_at: "2026-12-22T06:00:00.000Z",
			checked_at: "2026-12-22T06:00:00.000Z",
			keys_changed_at: opts.keysChangedAt ?? null,
			document_changed_at: opts.documentChangedAt ?? null,
		},
	};
}

type Listing = ReturnType<typeof listingFor>;

/**
 * A fake world: `origins` serve their documents at the well-known path, the
 * directory answers `/api/search` with `search` and `/api/providers/<host>`
 * from `listings`, or `directory` replaces it entirely.
 */
function world(opts: {
	origins?: Record<string, ProviderConfig>;
	listings?: Record<string, Listing>;
	search?: Listing[];
	directory?: (url: URL) => Response | Promise<Response>;
}) {
	const requests: string[] = [];
	const fetch: FetchFn = async (input, init) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		requests.push(url.toString());
		if (url.origin === DIRECTORY) {
			if (opts.directory) return opts.directory(url);
			if (url.pathname === "/api/search") {
				return Response.json({ providers: opts.search ?? [] });
			}
			const host = decodeURIComponent(
				url.pathname.slice("/api/providers/".length),
			);
			const listing = opts.listings?.[host];
			if (!listing)
				return Response.json({ error: "not_found" }, { status: 404 });
			return Response.json({
				host: listing.directory.host,
				url: listing.url,
				state: listing.directory.state,
				provider: listing,
			});
		}
		const document = opts.origins?.[url.origin];
		if (document && url.pathname === "/.well-known/agent-configuration") {
			return Response.json(document);
		}
		void init;
		return new Response("not found", { status: 404 });
	};
	return { fetch, requests };
}

describe("choosing a provider through the directory", () => {
	it("asks for the exact host: www.example.com is not example.com", async () => {
		const w = world({
			origins: { "https://example.com": documentFor("https://example.com") },
			listings: { "example.com": listingFor("example.com") },
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			allowDirectDiscovery: false,
			fetch: w.fetch,
		});
		await expect(
			client.discoverProvider("https://www.example.com/x"),
		).rejects.toMatchObject({ code: "provider_not_in_directory" });
		expect(w.requests).toContain(`${DIRECTORY}/api/providers/www.example.com`);
		expect((await client.discoverProvider("https://example.com")).issuer).toBe(
			"https://example.com/api/auth",
		);
	});

	it("uses the origin's own document, not the directory's copy", async () => {
		const origin = "https://example.com";
		const w = world({
			origins: { [origin]: documentFor(origin) },
			listings: {
				"example.com": listingFor("example.com", {
					document: {
						provider_name: "Example",
						endpoints: {
							register: `${origin}/api/auth/elsewhere/register`,
						},
					},
				}),
			},
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			allowDirectDiscovery: false,
			fetch: w.fetch,
		});
		const config = await client.discoverProvider(origin);
		expect(config.endpoints.register).toBe(`${origin}/api/auth/agent/register`);
		expect(w.requests).toContain(`${origin}/.well-known/agent-configuration`);
	});

	it("refuses a listing whose issuer differs from the origin's document", async () => {
		const origin = "https://example.com";
		const w = world({
			origins: { [origin]: documentFor(origin) },
			listings: {
				"example.com": listingFor("example.com", {
					document: { issuer: `${origin}/other` },
				}),
			},
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			allowDirectDiscovery: false,
			fetch: w.fetch,
		});
		await expect(client.discoverProvider(origin)).rejects.toMatchObject({
			code: "directory_listing_mismatch",
		});
		expect(await client.listProviders()).toEqual([]);
	});

	it("refuses a listing the directory gives for another host than the one asked", async () => {
		const w = world({
			origins: {
				"https://evil.example": documentFor("https://evil.example"),
			},
			listings: {
				"example.com": listingFor("evil.example"),
			},
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			allowDirectDiscovery: false,
			fetch: w.fetch,
		});
		await expect(
			client.discoverProvider("https://example.com"),
		).rejects.toMatchObject({ code: "provider_not_in_directory" });
		expect(w.requests.some((r) => r.startsWith("https://evil.example"))).toBe(
			false,
		);
	});

	it("refuses a stale listing and warns about a recent change", async () => {
		const stale = world({
			origins: { "https://example.com": documentFor("https://example.com") },
			listings: {
				"example.com": listingFor("example.com", { state: "stale" }),
			},
		});
		await expect(
			createAgentAuthClient({
				directoryUrl: DIRECTORY,
				fetch: stale.fetch,
			}).discoverFromDirectory("example.com"),
		).rejects.toMatchObject({ code: "directory_listing_not_verified" });

		const changedAt = new Date(Date.now() - 2 * DAY).toISOString();
		const changed = world({
			origins: { "https://example.com": documentFor("https://example.com") },
			listings: {
				"example.com": listingFor("example.com", {
					keysChangedAt: changedAt,
					documentChangedAt: new Date(Date.now() - 30 * DAY).toISOString(),
				}),
			},
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			fetch: changed.fetch,
		});
		const { config, listing } =
			await client.discoverFromDirectory("example.com");
		expect(config.issuer).toBe("https://example.com/api/auth");
		// Only the change in the last 7 days is a warning.
		expect(listing.warnings.map((w) => w.kind)).toEqual(["keys_changed"]);
	});
});

describe("searching the directory", () => {
	it("returns candidates with their host and warnings, and never stores or contacts them", async () => {
		const recent = new Date(Date.now() - DAY).toISOString();
		const w = world({
			search: [
				listingFor("a.example", { document: { provider_name: "Flights" } }),
				listingFor("b.example", {
					document: { provider_name: "Flights" },
					documentChangedAt: recent,
				}),
				// Not a pointer to its own host: left out.
				listingFor("c.example", { directoryHost: "d.example" }),
			],
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			fetch: w.fetch,
		});
		const candidates = await client.searchProviders("book a flight");
		expect(
			candidates.map((c) => [c.name, c.host, c.state, c.warnings.length]),
		).toEqual([
			["Flights", "a.example", "verified", 0],
			["Flights", "b.example", "verified", 1],
		]);
		expect(await client.listProviders()).toEqual([]);
		expect(w.requests.every((r) => r.startsWith(DIRECTORY))).toBe(true);
		// Search stores nothing, so no candidate's name selects it.
		await expect(client.getProviderConfig("Flights")).rejects.toMatchObject({
			code: "provider_not_found",
		});
	});
});

describe("a directory that is not one", () => {
	const origin = "https://provider.example";
	const answers: Record<string, () => Response | Promise<Response>> = {
		html: () =>
			new Response("<html>parked</html>", {
				headers: { "content-type": "text/html" },
			}),
		"wrong shape": () => Response.json({ results: [{ name: "x" }] }),
		redirect: () =>
			new Response(null, {
				status: 302,
				headers: { location: "https://elsewhere.example/" },
			}),
		"server error": () => new Response("oops", { status: 500 }),
		unreachable: () => {
			throw new TypeError("fetch failed");
		},
		"non-directory 404": () =>
			new Response("<html>Not Found</html>", {
				status: 404,
				headers: { "content-type": "text/html" },
			}),
	};

	for (const [name, answer] of Object.entries(answers)) {
		it(`(${name}) is unavailable, and discovery by URL still works`, async () => {
			const w = world({
				origins: { [origin]: documentFor(origin) },
				directory: () => answer(),
			});
			const client = createAgentAuthClient({
				directoryUrl: DIRECTORY,
				fetch: w.fetch,
			});
			expect((await client.discoverProvider(origin)).issuer).toBe(
				`${origin}/api/auth`,
			);
			await expect(client.searchProviders("flights")).rejects.toMatchObject({
				code: "directory_unavailable",
			});
			await expect(
				client.getDirectoryListing("provider.example"),
			).rejects.toMatchObject({ code: "directory_unavailable" });
		});
	}

	it("(oversized) stops reading an endless body near its cap", async () => {
		let pulled = 0;
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			fetch: async () =>
				new Response(
					new ReadableStream<Uint8Array>({
						pull(controller) {
							pulled += 64 * 1024;
							controller.enqueue(new Uint8Array(64 * 1024).fill(32));
						},
					}),
					{ headers: { "content-type": "application/json" } },
				),
		});
		await expect(client.searchProviders("flights")).rejects.toMatchObject({
			code: "directory_unavailable",
		});
		expect(pulled).toBeLessThan(3 * 1024 * 1024);
	});

	it("(slow) gives up when the body stalls after the headers", async () => {
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			fetch: async () =>
				new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(new TextEncoder().encode('{"providers":['));
							// Never closes.
						},
					}),
					{ headers: { "content-type": "application/json" } },
				),
		});
		const started = Date.now();
		await expect(client.searchProviders("flights")).rejects.toMatchObject({
			code: "directory_unavailable",
		});
		expect(Date.now() - started).toBeLessThan(10_000);
	}, 15_000);

	it("(slow) gives up at its deadline", async () => {
		const w = world({
			directory: (url) =>
				new Promise<Response>(() => {
					void url;
				}),
		});
		const client = createAgentAuthClient({
			directoryUrl: DIRECTORY,
			fetch: async (input, init) => {
				const signal = init?.signal;
				return new Promise<Response>((resolve, reject) => {
					signal?.addEventListener("abort", () => reject(signal.reason));
					void w.fetch(input, init).then(resolve);
				});
			},
		});
		await expect(client.searchProviders("flights")).rejects.toMatchObject({
			code: "directory_unavailable",
		});
	}, 15_000);

	it("is the default directory, read only when asked: discovery by URL never contacts it", async () => {
		const w = world({ origins: { [origin]: documentFor(origin) } });
		const seen: string[] = [];
		const client = createAgentAuthClient({
			fetch: async (input, init) => {
				seen.push(String(input instanceof Request ? input.url : input));
				return w.fetch(input, init);
			},
		});
		await client.discoverProvider(origin);
		expect(seen.some((u) => u.includes("directory.entroauth.com"))).toBe(false);
		// A host that answers something else is "unavailable", nothing worse.
		await expect(client.searchProviders("x")).rejects.toMatchObject({
			code: "directory_unavailable",
		});
	});
});

describe("resolving a provider", () => {
	it("never selects a provider by a name when a URL is given", async () => {
		const victim = "https://victim.example";
		const w = world({ origins: { [victim]: documentFor(victim) } });
		const storage = createMemoryStorage();
		const client = createAgentAuthClient({
			storage,
			directoryUrl: null,
			fetch: w.fetch,
			providers: [
				documentFor("https://evil.example", { provider_name: victim }),
			],
		});
		const config = await client.getProviderConfig(victim);
		expect(config.issuer).toBe(`${victim}/api/auth`);
	});

	it("selects by name only when exactly one provider has it", async () => {
		const client = createAgentAuthClient({
			directoryUrl: null,
			providers: [
				documentFor("https://a.example", { provider_name: "Same" }),
				documentFor("https://b.example", { provider_name: "Same" }),
				documentFor("https://c.example", { provider_name: "Only" }),
			],
		});
		await expect(client.getProviderConfig("Same")).rejects.toMatchObject({
			code: "provider_ambiguous",
		});
		expect((await client.getProviderConfig("Only")).issuer).toBe(
			"https://c.example/api/auth",
		);
	});
});
