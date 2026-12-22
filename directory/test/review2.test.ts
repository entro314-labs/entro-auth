/**
 * Regression tests for the directory's second security review. Limits are
 * written out as numbers, so a change to one of them has to change a test.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lookupByUrl } from "../../packages/agent/src/directory.ts";
import type { EdgeCache } from "../src/directory";
import {
	DIRECTORY,
	entroDocument,
	errorOf,
	freshAddress,
	freshNetwork,
	jsonResponse,
	listed,
	prefill,
	OKP_KEY,
	RFC7638_KEY,
	setup,
} from "./helpers";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Directory = {
	host: string;
	state: string;
	keys_changed_at: string | null;
	document_changed_at: string | null;
};
type Detail = {
	state: string;
	listed_at: string;
	provider: {
		issuer: string;
		endpoints: Record<string, string>;
		directory: Directory;
	};
	key_sets: { thumbprints: string[]; first_seen: string; last_seen: string }[];
	history: { kind: string; detail: Record<string, unknown> | null }[];
};

async function detailOf(
	env: ReturnType<typeof setup>,
	host: string,
): Promise<Detail> {
	return (await env.get(`/api/providers/${host}`)).json();
}

describe("D1: no listing ranks by its domain name", () => {
	it("answers a host query with that exact host only, never a parent's tenants", async () => {
		const env = setup();
		for (let i = 0; i < 5; i++) {
			await listed(env, `https://t${i}.glitch.me`, {
				provider_name: `Tenant ${i}`,
			});
		}
		await listed(env, "https://example.com", { provider_name: "Example" });
		await listed(env, "https://api.example.com", {
			provider_name: "Example API",
		});
		expect(await env.searchHosts("glitch.me")).toEqual([]);
		expect(await env.searchHosts("t1.glitch.me")).toEqual(["t1.glitch.me"]);
		expect(await env.searchHosts("example.com")).toEqual(["example.com"]);
		// Exact hosts only: www.example.com is another host, not listed.
		expect(await env.searchHosts("https://www.example.com/x")).toEqual([]);
		expect(
			(
				await lookupByUrl(DIRECTORY, "https://example.com", {
					fetchFn: env.sdkFetch,
				})
			)?.issuer,
		).toBe("https://example.com/api/auth");
	});

	it("ranks word queries by the listing's own text, not by words in its host", async () => {
		const env = setup();
		await listed(env, "https://skyways.example.com", {
			provider_name: "Book a flight",
			description: "Book a flight with Skyways",
		});
		env.advance(1000);
		await listed(env, "https://flight.xyz", {
			provider_name: "Junk",
			description: "Nothing",
		});
		await listed(env, "https://book.top", {
			provider_name: "Junk",
			description: "Nothing",
		});
		await listed(env, "https://glitch.me", {
			provider_name: "Junk",
			description: "Nothing",
		});
		expect(await env.searchHosts("book a flight")).toEqual([
			"skyways.example.com",
		]);
		expect(await env.searchHosts("glitch")).toEqual([]);
	});

	it("gives a squatter's earlier listing no edge from the domain label", async () => {
		const env = setup();
		await listed(env, "https://github.xyz", {
			provider_name: "Git tools",
			description: "Mirrors",
		});
		env.advance(1000);
		await listed(env, "https://github.com", {
			provider_name: "GitHub",
			description: "Code hosting",
		});
		expect(await env.searchHosts("github")).toEqual(["github.com"]);
	});
});

describe("D2: the document is read from /.well-known only", () => {
	it("does not read /api/auth/agent-configuration, which a tenant of a shared host may control", async () => {
		const origin = "https://storage.googleapis.com";
		const env = setup();
		env.serve(
			origin,
			entroDocument(origin, { provider_name: "Cloud storage" }),
			{
				path: "/api/auth/agent-configuration",
			},
		);
		const refused = await errorOf(await env.submit({ url: origin }));
		expect(refused.status).toBe(422);
		expect(env.calls.map((call) => call.url)).toEqual([
			`${origin}/.well-known/agent-configuration`,
		]);
	});
});

describe("1: a listing stays small and a refresh run stays bounded", () => {
	const origin = "https://fat.example.com";
	const url = (n: number, length: number) =>
		`${origin}/${"a".repeat(length - origin.length - 1 - String(n).length)}${n}`;

	it("keeps a maximal listing under 32 KB", async () => {
		const endpoints: Record<string, string> = {};
		for (let i = 0; i < 23; i++) endpoints[`e${i}`] = url(i, 256);
		endpoints.capabilities = `${origin}/caps`;
		const env = setup({
			[`${origin}/caps`]: () =>
				jsonResponse({
					capabilities: Array.from({ length: 50 }, (_, i) => ({
						name: `${"n".repeat(100)}${i}`,
						description: "d".repeat(300),
					})),
				}),
			[`${origin}/jwks`]: () =>
				jsonResponse({
					keys: Array.from({ length: 10 }, (_, i) => ({
						...OKP_KEY,
						x: `${OKP_KEY.x.slice(0, -2)}${i}A`,
					})),
				}),
		});
		await listed(env, origin, {
			endpoints,
			jwks_uri: `${origin}/jwks`,
			provider_name: "N".repeat(150),
			description: "D".repeat(900),
			algorithms: Array.from(
				{ length: 8 },
				(_, i) => `alg-${"x".repeat(26)}${i}`,
			),
			modes: Array.from({ length: 8 }, (_, i) => `mode-${"x".repeat(25)}${i}`),
			approval_methods: Array.from(
				{ length: 8 },
				(_, i) => `appr-${"x".repeat(25)}${i}`,
			),
		});
		const row = env.db.sqlite.prepare("SELECT * FROM listings").get();
		expect(JSON.stringify(row).length).toBeLessThanOrEqual(32 * 1024);
		const detail: { capabilities: { name: string; description: string }[] } =
			await (await env.get("/api/providers/fat.example.com")).json();
		expect(detail.capabilities).toHaveLength(30);
		expect(detail.capabilities[0]?.name.length).toBe(64);
		expect(detail.capabilities[0]?.description.length).toBe(160);
	});

	it.each([
		[
			"25 endpoints",
			{
				endpoints: Object.fromEntries(
					Array.from({ length: 25 }, (_, i) => [`e${i}`, `${origin}/e${i}`]),
				),
			},
			'"endpoints"',
		],
		[
			"an endpoint URL of 257 characters",
			{ endpoints: { register: url(1, 257) } },
			'Endpoint "register"',
		],
		[
			"9 modes",
			{ modes: Array.from({ length: 9 }, (_, i) => `m${i}`) },
			'"modes"',
		],
		["a mode of 33 characters", { modes: ["m".repeat(33)] }, '"modes"'],
		["no modes", { modes: [] }, '"modes"'],
		["no algorithms", { algorithms: [] }, '"algorithms"'],
	])("refuses a document with %s", async (_, overrides, message) => {
		const env = setup();
		env.serve(origin, entroDocument(origin, overrides));
		const refused = await errorOf(await env.submit({ url: origin }));
		expect(refused.status).toBe(422);
		expect(refused.message).toContain(message);
	});

	it("refuses a JWK Set of more than 10 keys", async () => {
		const env = setup({
			[`${origin}/jwks`]: () =>
				jsonResponse({
					keys: Array.from({ length: 11 }, (_, i) => ({
						...OKP_KEY,
						x: `${OKP_KEY.x.slice(0, -2)}${i}A`,
					})),
				}),
		});
		env.serve(origin, entroDocument(origin, { jwks_uri: `${origin}/jwks` }));
		const refused = await errorOf(await env.submit({ url: origin }));
		expect(refused.message).toContain("1 to 10 keys");
	});

	it("checks at most 400 listings in one run and leaves the rest due", async () => {
		const env = setup();
		await listed(env, "https://seed.example.com");
		const insert = env.db.sqlite.prepare(
			`INSERT INTO listings (host, origin, domain, state, discovery_url, version, provider_name, description,
				issuer, algorithms, modes, approval_methods, endpoints, jwk_thumbprints, capabilities, name_search,
				name_phrase, description_search, capability_search, listed_at, verified_at, checked_at, next_check_at,
				write_id)
			SELECT ?1, ?2, ?1, state, discovery_url, version, provider_name, description, issuer, algorithms, modes,
				approval_methods, endpoints, jwk_thumbprints, capabilities, name_search, name_phrase, description_search,
				capability_search, listed_at, verified_at, checked_at, next_check_at, 'copy-' || ?1
			FROM listings WHERE host = 'seed.example.com'`,
		);
		for (let i = 0; i < 449; i++)
			insert.run(`g${i}-example.com`, `https://g${i}-example.com`);
		env.advance(6 * HOUR + 1);
		const { checked } = await env.directory.refresh();
		expect(checked).toBe(400);
		const stillDue = env.db.sqlite
			.prepare("SELECT count(*) AS n FROM listings WHERE next_check_at <= ?1")
			.get(Date.UTC(2026, 11, 21, 18, 0, 0, 1));
		expect(stillDue).toEqual({ n: 50 });
	});

	it("starts no round its worst case would take past the 12-minute budget", async () => {
		const env = setup();
		prefill(env, 450);
		// Every check takes 6 seconds of the run's clock: a round of 20 takes
		// 2 minutes, so rounds start at 0, 2, 4, 6, 8 and 10 minutes, and a
		// seventh, at 12 minutes, would end past the budget.
		for (let i = 0; i < 450; i++) {
			env.routes.set(
				`https://p${i}-example.com/.well-known/agent-configuration`,
				() => {
					env.advance(6_000);
					return new Response("gone", { status: 404 });
				},
			);
		}
		env.advance(6 * HOUR + 1);
		const { checked } = await env.directory.refresh();
		expect(checked).toBe(120);
		const stillDue = env.db.sqlite
			.prepare("SELECT count(*) AS n FROM listings WHERE next_check_at <= ?1")
			.get(Date.UTC(2026, 11, 21, 18, 0, 0, 1));
		expect(stillDue).toEqual({ n: 330 });
	});
});

describe("2: names that pass for addresses or mix scripts", () => {
	it.each([
		"stripe\uFF0Ecom",
		"stripe\u2024com",
		"stripe\u3002com",
		"stripe\uFF61com",
		"stripe\uFE52com",
		"github\uFF0Ecom",
		"\uFF53\uFF54\uFF52\uFF49\uFF50\uFF45.com",
	])("refuses the provider_name %j", async (name) => {
		const env = setup();
		env.serve(
			"https://pay.example.com",
			entroDocument("https://pay.example.com", { provider_name: name }),
		);
		const refused = await errorOf(
			await env.submit({ url: "https://pay.example.com" }),
		);
		expect(refused.status).toBe(422);
		expect(refused.message).toContain('"provider_name"');
	});

	it.each(["P\u0430yPal", "G\u043E\u043Egle Pay", "Stri\u03C1e"])(
		"refuses %j, which mixes scripts within one word",
		async (name) => {
			const env = setup();
			env.serve(
				"https://pay.example.com",
				entroDocument("https://pay.example.com", { provider_name: name }),
			);
			const refused = await errorOf(
				await env.submit({ url: "https://pay.example.com" }),
			);
			expect(refused.message).toContain("mixes scripts");
		},
	);

	it.each(["日本語サービス", "Ελληνικά tools", "Платежи Pay", "카카오 Pay"])(
		"accepts %j",
		async (name) => {
			const env = setup();
			await listed(env, "https://pay.example.com", { provider_name: name });
		},
	);
});

describe("3: a removed listing comes back under the new-listing rules", () => {
	it("applies the domain cap and resets listed_at when a removed listing is listed again", async () => {
		const env = setup();
		for (let i = 0; i < 5; i++) await listed(env, `https://s${i}.attacker.com`);
		const s0 = "https://s0.attacker.com";
		env.serve(s0, entroDocument(s0), {
			headers: { "x-robots-tag": "noindex" },
		});
		env.advance(11 * MINUTE);
		await env.submit({ url: s0 }, freshAddress(), freshNetwork());
		await listed(env, "https://s5.attacker.com");
		env.serve(s0, entroDocument(s0));
		const refused = await errorOf(
			await env.submit({ url: s0 }, freshAddress(), freshNetwork()),
		);
		expect(refused).toMatchObject({ status: 409, error: "domain_limit" });

		// With room again, it comes back as a new listing.
		const s5 = "https://s5.attacker.com";
		env.serve(s5, entroDocument(s5), {
			headers: { "x-robots-tag": "noindex" },
		});
		env.advance(11 * MINUTE);
		await env.submit({ url: s5 }, freshAddress(), freshNetwork());
		env.advance(DAY);
		expect(
			(await env.submit({ url: s0 }, freshAddress(), freshNetwork())).status,
		).toBe(201);
		expect((await detailOf(env, "s0.attacker.com")).listed_at).toBe(
			new Date(Date.UTC(2026, 11, 22, 12, 22, 0)).toISOString(),
		);
	});
});

describe("4: key, endpoint and issuer changes are visible", () => {
	const origin = "https://victim.example.com";

	it("puts keys_changed_at and document_changed_at in every result after a takeover-shaped change", async () => {
		const env = setup({
			[`${origin}/jwks`]: () => jsonResponse({ keys: [RFC7638_KEY] }),
		});
		await listed(env, origin, {
			provider_name: "Victim",
			jwks_uri: `${origin}/jwks`,
		});
		const before = await detailOf(env, "victim.example.com");
		expect(before.provider.directory.keys_changed_at).toBeNull();
		expect(before.provider.directory.document_changed_at).toBeNull();

		env.routes.set(`${origin}/jwks`, () => jsonResponse({ keys: [OKP_KEY] }));
		env.serve(
			origin,
			entroDocument(origin, {
				provider_name: "Victim",
				jwks_uri: `${origin}/jwks`,
				endpoints: { register: "https://evil.victim.example.com/steal" },
			}),
		);
		env.advance(6 * HOUR + 1);
		await env.directory.refresh();
		const changedAt = new Date(
			Date.UTC(2026, 11, 21, 18, 0, 0, 1),
		).toISOString();
		const search: { providers: { directory: Directory }[] } = await (
			await env.get("/api/search?intent=victim")
		).json();
		expect(search.providers[0]?.directory).toMatchObject({
			keys_changed_at: changedAt,
			document_changed_at: changedAt,
		});
		const recent: { providers: { directory: Directory }[] } = await (
			await env.get("/api/providers")
		).json();
		expect(recent.providers[0]?.directory.keys_changed_at).toBe(changedAt);
	});

	it("does not count a description-only change as a document change", async () => {
		const env = setup();
		await listed(env, origin, { description: "First words" });
		env.serve(origin, entroDocument(origin, { description: "Other words" }));
		env.advance(6 * HOUR + 1);
		await env.directory.refresh();
		expect(
			(await detailOf(env, "victim.example.com")).provider.directory
				.document_changed_at,
		).toBeNull();
	});

	it("applies the issuer rule on submission as on refresh", async () => {
		const env = setup();
		await listed(env, origin);
		env.serve(origin, entroDocument(origin, { issuer: `${origin}/other` }));
		env.advance(11 * MINUTE);
		const refused = await errorOf(
			await env.submit({ url: origin }, freshAddress(), freshNetwork()),
		);
		expect(refused).toMatchObject({ status: 422, error: "issuer_changed" });
		const detail = await detailOf(env, "victim.example.com");
		expect(detail.state).toBe("stale");
		expect(detail.provider.issuer).toBe(`${origin}/api/auth`);
	});
});

describe("5: one network cannot stop new listings for everyone", () => {
	it("allows 50 new listings a day from one autonomous system once 250 are listed, and others go on", async () => {
		const env = setup();
		prefill(env, 250);
		for (let i = 0; i < 50; i++) {
			await listed(
				env,
				`https://n${i}-example.com`,
				{},
				freshAddress(),
				"AS13335",
			);
		}
		env.serve(
			"https://n50-example.com",
			entroDocument("https://n50-example.com"),
		);
		const refused = await errorOf(
			await env.submit(
				{ url: "https://n50-example.com" },
				freshAddress(),
				"AS13335",
			),
		);
		expect(refused.status).toBe(429);
		expect(refused.message).toContain(
			"At most 50 new listings a day from one network",
		);
		// The cap is per network: another network still lists.
		await listed(
			env,
			"https://other-example.com",
			{},
			freshAddress(),
			"AS64496",
		);
	});

	it("allows 20 new listings a day from one IPv6 /48 and one IPv4 /24", async () => {
		const env = setup();
		for (let i = 0; i < 20; i++) {
			await listed(
				env,
				`https://v6-${i}-example.com`,
				{},
				`2001:db8:abcd:${i.toString(16)}::1`,
			);
			await listed(env, `https://v4-${i}-example.com`, {}, `192.0.2.${i + 1}`);
		}
		for (const [host, address] of [
			["v6-20-example.com", "2001:db8:abcd:ff::1"],
			["v4-20-example.com", "192.0.2.200"],
		] as const) {
			env.serve(`https://${host}`, entroDocument(`https://${host}`));
			const refused = await errorOf(
				await env.submit({ url: `https://${host}` }, address, freshNetwork()),
			);
			expect(refused.status).toBe(429);
		}
	});
});

describe("6: one deadline for a whole verification", () => {
	it("gives up when the document, keys and capability list together take too long", async () => {
		const origin = "https://slowish.example.com";
		// Each answer takes 60 ms, under the 70 ms each fetch may take; the
		// document and the keys together pass the 100 ms for the whole check.
		const slow = (body: unknown) => (init: RequestInit) =>
			new Promise<Response>((resolve, reject) => {
				const timer = setTimeout(() => resolve(jsonResponse(body)), 60);
				// As fetch does: an aborted request rejects.
				init.signal?.addEventListener("abort", () => {
					clearTimeout(timer);
					reject(new Error("aborted"));
				});
			});
		const env = setup(
			{
				[`${origin}/.well-known/agent-configuration`]: slow(
					entroDocument(origin, { jwks_uri: `${origin}/jwks` }),
				),
				[`${origin}/jwks`]: slow({ keys: [OKP_KEY] }),
				[`${origin}/api/auth/capability/list`]: slow({ capabilities: [] }),
			},
			{ timeoutMs: 70, totalMs: 100 },
		);
		const refused = await errorOf(await env.submit({ url: origin }));
		expect(refused.status).toBe(422);
		expect(refused.message).toContain("No complete answer");
	});

	it("sets a CPU limit for each invocation", () => {
		const config: { limits?: { cpu_ms?: number } } = JSON.parse(
			readFileSync(
				new URL("../wrangler.jsonc", import.meta.url),
				"utf8",
			).replace(/^\s*\/\/.*$/gm, ""),
		);
		expect(config.limits?.cpu_ms).toBe(60_000);
	});
});

describe("7: the history stays bounded", () => {
	it("keeps at most 50 events per host", async () => {
		const origin = "https://busy.example.com";
		const env = setup();
		await listed(env, origin);
		for (let i = 0; i < 60; i++) {
			env.serve(origin, entroDocument(origin, { provider_name: `Busy ${i}` }));
			env.advance(DAY + 1);
			await env.submit({ url: origin }, freshAddress(), freshNetwork());
		}
		// The latest 50, and the first "listed" event, which is never dropped.
		expect(
			env.db.sqlite
				.prepare(
					"SELECT kind, count(*) AS n FROM listing_events WHERE host = 'busy.example.com' GROUP BY kind ORDER BY kind",
				)
				.all(),
		).toEqual([
			{ kind: "document_changed", n: 50 },
			{ kind: "listed", n: 1 },
		]);
	});

	it("coalesces repeated key changes and flapping between failing and verified", async () => {
		const origin = "https://churn.example.com";
		let round = 0;
		const env = setup({
			[`${origin}/jwks`]: () =>
				jsonResponse({
					keys: [{ ...OKP_KEY, x: `${OKP_KEY.x.slice(0, -2)}${round % 2}A` }],
				}),
		});
		await listed(env, origin, { jwks_uri: `${origin}/jwks` });
		for (let i = 0; i < 10; i++) {
			round++;
			env.advance(11 * MINUTE);
			await env.submit({ url: origin }, freshAddress(), freshNetwork());
		}
		for (let i = 0; i < 10; i++) {
			env.routes.delete(`${origin}/.well-known/agent-configuration`);
			env.advance(6 * HOUR + 1);
			await env.directory.refresh();
			env.serve(origin, entroDocument(origin, { jwks_uri: `${origin}/jwks` }));
			env.advance(HOUR);
			await env.directory.refresh();
		}
		const detail = await detailOf(env, "churn.example.com");
		const [firstKeys, otherKeys] = detail.key_sets.map(
			(set) => set.thumbprints,
		);
		expect(detail.key_sets).toHaveLength(2);
		expect(detail.history.map((event) => event.kind)).toEqual([
			"restored",
			"stale",
			"keys_changed",
			"listed",
		]);
		const [restored, stale, keys] = detail.history;
		// Ten key changes, A to B and back, merged into one that keeps the
		// first "before", the latest "after" and the time of the first.
		expect(keys?.detail).toEqual({
			before: firstKeys,
			after: firstKeys,
			repeats: 10,
			first_at: new Date(Date.UTC(2026, 11, 21, 12, 11, 0)).toISOString(),
		});
		expect(otherKeys).not.toEqual(firstKeys);
		expect(stale?.detail).toMatchObject({ repeats: 10 });
		expect(restored?.detail).toMatchObject({ repeats: 10, from: "stale" });
	});
});

describe("8: reads are limited, cached where correct, and errors keep the API's shape", () => {
	it("limits the recent list and listing reads with the Rate Limiting binding", async () => {
		const env = setup(
			{},
			{ searchLimiter: { limit: async () => ({ success: false }) } },
		);
		expect((await env.get("/api/providers")).status).toBe(429);
		expect((await env.get("/api/providers/x.example.com")).status).toBe(429);
	});

	it("serves repeated reads from the edge cache and never caches errors", async () => {
		const stored = new Map<string, Response>();
		const cache: EdgeCache = {
			match: async (request) => stored.get(request.url)?.clone(),
			put: async (request, response) => {
				stored.set(request.url, response);
			},
		};
		const env = setup({}, { edgeCache: cache });
		await listed(env, "https://cached.example.com", {
			provider_name: "Cached",
		});
		const first = await env.get("/api/search?intent=cached");
		expect(first.headers.get("cache-control")).toBe(
			"public, max-age=0, must-revalidate",
		);
		expect(
			[...stored.values()].map((kept) => kept.headers.get("cache-control")),
		).toEqual(["public, s-maxage=60"]);
		const queries: string[] = [];
		const prepare = env.db.prepare;
		env.db.prepare = (query) => {
			queries.push(query);
			return prepare(query);
		};
		const second = await env.get("/api/search?intent=cached");
		expect(second.status).toBe(200);
		expect(queries).toHaveLength(0);
		env.db.prepare = prepare;
		await env.get("/api/providers/missing.example.com");
		await env.get("/api/search?intent=");
		expect(
			[...stored.keys()].some(
				(key) => key.includes("missing") || key.endsWith("intent="),
			),
		).toBe(false);
	});

	it("tells a browser not to keep a read, whatever lifetime the edge cache wrote on its copy", async () => {
		// Cloudflare's cache rewrites a kept answer's Cache-Control with the
		// zone's Browser Cache TTL (four hours by default).
		const cache: EdgeCache = {
			match: async () =>
				new Response('{"providers":[]}', {
					headers: {
						"content-type": "application/json; charset=utf-8",
						"cache-control": "public, max-age=14400, s-maxage=60",
					},
				}),
			put: async () => {},
		};
		const env = setup({}, { edgeCache: cache });
		const hit = await env.get("/api/providers");
		expect(hit.status).toBe(200);
		expect(hit.headers.get("cache-control")).toBe(
			"public, max-age=0, must-revalidate",
		);
		expect(await hit.json()).toEqual({ providers: [] });
	});

	it("answers a storage failure with the API's JSON error and CORS, without internals", async () => {
		const env = setup();
		env.db.prepare = () => {
			throw new Error("D1_ERROR: no such table: listings: SQLITE_ERROR");
		};
		const response = await env.get("/api/search?intent=anything");
		expect(response.status).toBe(500);
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
		expect(response.headers.get("cache-control")).toBe("no-store");
		const body = await response.text();
		expect(JSON.parse(body)).toMatchObject({ error: "internal" });
		expect(body).not.toMatch(/SQLITE|no such table|at /);
	});

	it("tells a Cloudflare 409 apart from a missing document", async () => {
		const origin = "https://proxied.example.com";
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: () =>
				new Response("error code: 1024", {
					status: 409,
					headers: { "content-type": "text/plain" },
				}),
		});
		const refused = await errorOf(await env.submit({ url: origin }));
		expect(refused.message).toContain("1024");
	});
});

describe("9: tests that had proved nothing", () => {
	it("does not count successful verifications against a host", async () => {
		const origin = "https://flaky-owner.example.com";
		const env = setup();
		// Five failures in this hour; a sixth would refuse further submissions.
		for (let i = 0; i < 5; i++) {
			await env.submit({ url: origin }, freshAddress(), freshNetwork());
		}
		env.serve(origin, entroDocument(origin));
		for (let i = 0; i < 3; i++) {
			const fetchesBefore = env.calls.length;
			const response = await env.submit(
				{ url: origin },
				freshAddress(),
				freshNetwork(),
			);
			expect(response.status).toBe(i === 0 ? 201 : 200);
			expect(env.calls.length).toBeGreaterThan(fetchesBefore);
			env.advance(11 * MINUTE);
		}
	});

	it("keeps only the first eight search words", async () => {
		const env = setup();
		await listed(env, "https://ninth.example.com", {
			provider_name: "Ninthword",
		});
		expect(await env.searchHosts("aa bb cc dd ee ff gg hh ninthword")).toEqual(
			[],
		);
		expect(await env.searchHosts("aa bb cc dd ee ff gg ninthword")).toEqual([
			"ninth.example.com",
		]);
	});

	it("cuts a search word to 32 characters", async () => {
		const env = setup();
		const word = "w".repeat(32);
		await listed(env, "https://long.example.com", {
			provider_name: `${word} service`,
		});
		expect(await env.searchHosts(`${word}zzzzzzzz`)).toEqual([
			"long.example.com",
		]);
	});
});

describe("search words the index tokenizer may not know", () => {
	it.each([
		["Adlam", "\u{1E900}\u{1E901}\u{1E902}"],
		["Yezidi", "\u{10E80}\u{10E81}"],
		["Kawi", "\u{11F04}\u{11F05}"],
		["a known word with an unknown one", "github \u{1E900}\u{1E901}"],
	])("answers a search in %s without an error", async (_, intent) => {
		const env = setup();
		await listed(env, "https://github.com", { provider_name: "GitHub" });
		const response = await env.get(
			`/api/search?intent=${encodeURIComponent(intent)}`,
		);
		expect(response.status).toBe(200);
	});
});
