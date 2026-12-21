/**
 * Regression tests for the findings of the directory's security review. The
 * documented limits are written out as numbers here, so a change to one of
 * them has to change a test too.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lookupByUrl } from "../../packages/agent/src/discovery.ts";
import {
	DIRECTORY,
	entroDocument,
	errorOf,
	freshAddress,
	listed,
	setup,
} from "./helpers";
import { createTestDatabase } from "./sqlite-d1";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Detail = {
	state: string;
	last_error: string | null;
	provider: {
		provider_name: string;
		issuer: string;
		endpoints: Record<string, string>;
	};
	history: { kind: string }[];
};

async function detailOf(
	env: ReturnType<typeof setup>,
	host: string,
): Promise<Detail> {
	return (await env.get(`/api/providers/${host}`)).json();
}

describe("finding 1: a flood of listings cannot black out text search", () => {
	it("ranks in SQL over every match, so 550 look-alike listings do not push out the best match", async () => {
		const env = setup();
		await listed(env, "https://skyways.example.com", {
			provider_name: "Skyways flights",
			description: "Book a flight",
		});
		// Hosts that sort before the real one, each on its own domain, in
		// two days to stay under the daily growth limit.
		for (let i = 0; i < 550; i++) {
			if (i === 300) env.advance(DAY + 1);
			await listed(env, `https://a${String(i).padStart(3, "0")}-attacker.com`, {
				provider_name: `Deal ${i}`,
				description: "flight flight cheap flight",
			});
		}
		const hosts = await env.searchHosts("flight");
		expect(hosts).toHaveLength(10);
		expect(hosts[0]).toBe("skyways.example.com");
	}, 60_000);

	it("caps listings per registrable domain at five", async () => {
		const env = setup();
		for (let i = 0; i < 5; i++) {
			await listed(env, `https://s${i}.attacker.com`);
		}
		env.serve(
			"https://s5.attacker.com",
			entroDocument("https://s5.attacker.com"),
		);
		const refused = await errorOf(
			await env.submit({ url: "https://s5.attacker.com" }, freshAddress()),
		);
		expect(refused).toMatchObject({ status: 409, error: "domain_limit" });
		expect(env.calls.some((call) => call.url.startsWith("https://s5."))).toBe(
			false,
		);
	});

	it("caps new listings per client at ten a day", async () => {
		const env = setup();
		const address = "203.0.113.50";
		for (let i = 0; i < 10; i++) {
			await listed(env, `https://t${i}-example.com`, {}, address);
		}
		env.serve(
			"https://t10-example.com",
			entroDocument("https://t10-example.com"),
		);
		const refused = await errorOf(
			await env.submit({ url: "https://t10-example.com" }, address),
		);
		expect(refused.status).toBe(429);
		expect(refused.message).toContain("new listings a day");
		env.advance(DAY);
		expect(
			(await env.submit({ url: "https://t10-example.com" }, address)).status,
		).toBe(201);
	});

	it("raises an alarm and refuses new listings past 500 in a day, while refreshes go on", async () => {
		const alarms: string[] = [];
		const env = setup({}, { alarm: (message) => alarms.push(message) });
		for (let i = 0; i < 500; i++) {
			await listed(env, `https://g${i}-example.com`);
		}
		env.serve(
			"https://late-example.com",
			entroDocument("https://late-example.com"),
		);
		const refused = await errorOf(
			await env.submit({ url: "https://late-example.com" }, freshAddress()),
		);
		expect(refused).toMatchObject({ status: 503, error: "not_accepting" });
		expect(alarms).toHaveLength(1);
		expect(alarms[0]).toContain("growth alarm");
		env.advance(11 * MINUTE);
		expect(
			(await env.submit({ url: "https://g0-example.com" }, freshAddress()))
				.status,
		).toBe(200);
	}, 60_000);

	it("breaks ties by listing age, older first, not by host", async () => {
		const env = setup();
		await listed(env, "https://zeta.example.com", { provider_name: "Weather" });
		env.advance(1000);
		await listed(env, "https://alpha-example.com", {
			provider_name: "Weather",
		});
		expect(await env.searchHosts("weather")).toEqual([
			"zeta.example.com",
			"alpha-example.com",
		]);
	});
});

describe("finding 2: a listing cannot pass for another service by its name", () => {
	it.each([
		"https://stripe.com",
		"stripe.com",
		"Stripe (stripe.com)",
		"www.github.com",
		"https:stripe.com",
		"Pay at example.co.uk",
		"evil.pages.dev",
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
		expect(refused.message).toContain('"provider_name" must be a name');
	});

	it.each(["GitHub", "Node.js tools", "Stripe", "Flights v2.1"])(
		"accepts the provider_name %j",
		async (name) => {
			const env = setup();
			await listed(env, "https://pay.example.com", { provider_name: name });
		},
	);

	it("gives no brand rank to a name chosen under a platform suffix or in the directory's zone", async () => {
		const env = setup();
		await listed(env, "https://github.pages.dev", { provider_name: "GitHub" });
		await listed(env, "https://github.entroauth.com", {
			provider_name: "GitHub",
		});
		env.advance(1000);
		await listed(env, "https://github.com", { provider_name: "GitHub" });
		expect((await env.searchHosts("github"))[0]).toBe("github.com");
	});

	it("reads a single word starting with http as words, not as a host", async () => {
		const env = setup();
		await listed(env, "https://mirror.example.com", {
			provider_name: "Httpbin mirror",
		});
		expect(await env.searchHosts("httpbin")).toEqual(["mirror.example.com"]);
	});

	it("ranks the listing whose domain is named by the intent above a listing that only uses the name", async () => {
		const env = setup();
		await listed(env, "https://0.attacker.com", {
			provider_name: "GitHub",
			description: "GitHub GitHub GitHub",
		});
		env.advance(1000);
		await listed(env, "https://github.com", { provider_name: "GitHub" });
		expect(await env.searchHosts("github")).toEqual([
			"github.com",
			"0.attacker.com",
		]);
		expect(await env.searchHosts("GitHub repositories")).toEqual([
			"github.com",
			"0.attacker.com",
		]);
	});
});

describe("finding 3: search words cannot exceed what D1 accepts", () => {
	it("the test database refuses what D1 refuses", () => {
		const db = createTestDatabase();
		expect(() =>
			db.sqlite.prepare("SELECT 'a' LIKE ?1").get(`%${"x".repeat(49)}%`),
		).toThrow(/LIKE or GLOB pattern too complex/);
		const params = Array.from({ length: 101 }, (_, i) => `?${i + 1}`).join(
			", ",
		);
		expect(() => db.sqlite.prepare(`SELECT ${params}`)).toThrow();
		expect(() =>
			db.sqlite.prepare(`SELECT '${"x".repeat(100_001)}'`),
		).toThrow();
	});

	it.each([
		["a 49-byte word", "x".repeat(49)],
		["17 CJK characters", "航".repeat(17)],
		[
			"many long words",
			Array.from({ length: 30 }, (_, i) => `${"w".repeat(60)}${i}`).join(" "),
		],
	])("answers a search with %s", async (_, intent) => {
		const env = setup();
		await listed(env, "https://service.example.com");
		const response = await env.get(
			`/api/search?intent=${encodeURIComponent(intent.slice(0, 200))}`,
		);
		expect(response.status).toBe(200);
	});
});

describe("finding 4: the refresh job keeps up and cannot get stuck", () => {
	it("gives up on a body that never finishes", async () => {
		const origin = "https://drip.example.com";
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: () =>
				new Response(
					new ReadableStream<Uint8Array>({
						start(controller) {
							controller.enqueue(new TextEncoder().encode("{"));
						},
						// Never closes and ignores cancellation.
					}),
					{ headers: { "content-type": "application/json" } },
				),
		});
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure.status).toBe(422);
		expect(failure.message).toContain("No complete answer within");
	}, 3_000);

	it("does not keep retrying first the listings whose checks failed, and finishes the run", async () => {
		const alarms: string[] = [];
		const env = setup({}, { alarm: (message) => alarms.push(message) });
		await listed(env, "https://one.example.com");
		await listed(env, "https://two.example.com");
		await listed(env, "https://three.example.com");
		env.advance(6 * HOUR);
		// Saving one listing's result fails; the run goes on with the others.
		const batch = env.db.batch;
		let failed = false;
		env.db.batch = async (statements) => {
			if (!failed) {
				failed = true;
				throw new Error("D1 was unavailable.");
			}
			return batch(statements);
		};
		expect(await env.directory.refresh()).toEqual({ checked: 2 });
		expect(alarms).toHaveLength(1);
		expect(alarms[0]).toContain("D1 was unavailable");
		env.db.batch = batch;

		// The listing whose save failed stays claimed: not checked again at once.
		env.calls.length = 0;
		env.advance(MINUTE);
		expect(await env.directory.refresh()).toEqual({ checked: 0 });
		expect(env.calls).toHaveLength(0);

		env.advance(HOUR);
		expect(await env.directory.refresh()).toEqual({ checked: 1 });
	});

	it("retries a failing listing after 30 minutes, then backs off", async () => {
		const origin = "https://flaky.example.com";
		const wellKnown = `${origin}/.well-known/agent-configuration`;
		const env = setup();
		await listed(env, origin);
		env.routes.delete(wellKnown);
		env.advance(6 * HOUR + 1);
		await env.directory.refresh();
		expect((await detailOf(env, "flaky.example.com")).state).toBe("stale");
		const checks = () =>
			env.calls.filter((call) => call.url === wellKnown).length;
		const before = checks();

		env.advance(30 * MINUTE);
		await env.directory.refresh();
		expect(checks()).toBe(before + 1);

		env.advance(30 * MINUTE);
		await env.directory.refresh();
		expect(checks()).toBe(before + 1);

		env.advance(30 * MINUTE);
		await env.directory.refresh();
		expect(checks()).toBe(before + 2);
		expect((await detailOf(env, "flaky.example.com")).state).toBe("stale");
	});
});

describe("finding 5: the directory's own zone", () => {
	it.each([
		"https://entroauth.com",
		"https://www.entroauth.com",
		"https://dash.entroauth.com",
		"https://mcp.entroauth.com",
		"https://demo.entroauth.com",
		"https://directory.entroauth.com",
		"https://customers.entroauth.com",
		"https://kv.entroauth.com",
		"https://auth.entroauth.com",
		"https://api.entroauth.com",
		"https://eu.api.entroauth.com",
	])("refuses %s without fetching", async (url) => {
		const env = setup();
		const refused = await errorOf(await env.submit({ url }));
		expect(refused).toMatchObject({ status: 400, error: "invalid_url" });
		expect(env.calls).toHaveLength(0);
	});

	it("lists a tenant, which never answers for the zone or a sibling", async () => {
		const env = setup();
		await listed(env, "https://evil.entroauth.com", {
			provider_name: "Entro Auth",
		});
		expect(await env.searchHosts("entroauth.com")).toEqual([]);
		expect(await env.searchHosts("acme.entroauth.com")).toEqual([]);
		expect(
			await lookupByUrl(DIRECTORY, "https://www.entroauth.com", {
				fetchFn: env.sdkFetch,
			}),
		).toBeNull();
		expect(await env.searchHosts("evil.entroauth.com")).toEqual([
			"evil.entroauth.com",
		]);
	});
});

describe("finding 6: invisible characters and raw URLs", () => {
	it("strips format characters, variation selectors and fillers from names", async () => {
		const env = setup();
		await listed(env, "https://clean.example.com", {
			provider_name:
				"Pay\u{E0041}\u{E0042}ments\uFE0F Hub\u00AD\u3164\u115F\uFFA0",
			description: "Fast\u200D\u2060\u034F payouts",
		});
		const detail = await detailOf(env, "clean.example.com");
		expect(detail.provider.provider_name).toBe("Payments Hub");
		expect((detail.provider as { description?: string }).description).toBe(
			"Fast payouts",
		);
	});

	it.each([
		[
			"an issuer path with U+202E",
			{ issuer: "https://u.example.com/api/\u202Eauth" },
			'"issuer"',
		],
		[
			"an endpoint path with U+202E",
			{ endpoints: { register: "https://u.example.com/api/\u202Eregister" } },
			'Endpoint "register"',
		],
		[
			"an endpoint with a space",
			{ endpoints: { register: "https://u.example.com/api/a b" } },
			'Endpoint "register"',
		],
	])("refuses %s", async (_, overrides, message) => {
		const env = setup();
		env.serve(
			"https://u.example.com",
			entroDocument("https://u.example.com", overrides),
		);
		const refused = await errorOf(
			await env.submit({ url: "https://u.example.com" }),
		);
		expect(refused.status).toBe(422);
		expect(refused.message).toContain(message);
	});

	it("stores URLs in their normalized form", async () => {
		const env = setup();
		await listed(env, "https://n.example.com", {
			issuer: "HTTPS://N.Example.com:443/api/auth",
			endpoints: { register: "https://N.EXAMPLE.com/api/auth/agent/register" },
		});
		const detail = await detailOf(env, "n.example.com");
		expect(detail.provider.issuer).toBe("https://n.example.com/api/auth");
		expect(detail.provider.endpoints.register).toBe(
			"https://n.example.com/api/auth/agent/register",
		);
	});

	it("cleans and caps origin-supplied text in last_error", async () => {
		const origin = "https://noisy.example.com";
		const env = setup();
		await listed(env, origin);
		env.routes.set(`${origin}/.well-known/agent-configuration`, () => {
			throw new Error(`boom\u202E\u0000${"x".repeat(5000)}`);
		});
		env.advance(6 * HOUR);
		await env.directory.refresh();
		const detail = await detailOf(env, "noisy.example.com");
		// oxlint-disable-next-line no-control-regex -- checking that the NUL is gone
		expect(detail.last_error).not.toMatch(/[\u202E\u0000]/);
		expect(Array.from(detail.last_error ?? "").length).toBeLessThanOrEqual(500);
	});
});

describe("finding 7: opting out", () => {
	it("honors a noindex on its own header line after a line scoped to another robot", async () => {
		const origin = "https://two-lines.example.com";
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: () => {
				const headers = new Headers({ "content-type": "application/json" });
				headers.append("x-robots-tag", "googlebot: nofollow");
				headers.append("x-robots-tag", "noindex");
				return new Response(JSON.stringify(entroDocument(origin)), { headers });
			},
		});
		const refused = await errorOf(await env.submit({ url: origin }));
		expect(refused).toMatchObject({ status: 422, error: "opted_out" });
	});

	it("removes an existing listing at once when a submission finds the opt-out", async () => {
		const origin = "https://leaving.example.com";
		const env = setup();
		await listed(env, origin);
		env.serve(origin, entroDocument(origin), {
			headers: { "x-robots-tag": "noindex" },
		});
		env.advance(11 * MINUTE);
		await env.submit({ url: origin }, freshAddress());
		const detail = await detailOf(env, "leaving.example.com");
		expect(detail.state).toBe("removed");
		expect(detail.history[0]?.kind).toBe("opted_out");
	});
});

describe("finding 8: rate limits and cost", () => {
	it("does not let third parties lock a live host out", async () => {
		const origin = "https://live.example.com";
		const env = setup();
		await listed(env, origin);
		// Eight submissions in eight minutes from eight addresses.
		for (let i = 0; i < 8; i++) {
			env.advance(MINUTE);
			const response = await env.submit({ url: origin }, freshAddress());
			expect(response.status).toBe(200);
		}
	});

	it("returns a listing verified in the last ten minutes without fetching again", async () => {
		const origin = "https://recent.example.com";
		const env = setup();
		await listed(env, origin);
		env.calls.length = 0;
		env.advance(9 * MINUTE);
		expect((await env.submit({ url: origin }, freshAddress())).status).toBe(
			200,
		);
		expect(env.calls).toHaveLength(0);
	});

	it("uses the Rate Limiting binding for submissions and writes nothing to D1 when it refuses", async () => {
		const env = setup(
			{},
			{ submitLimiter: { limit: async () => ({ success: false }) } },
		);
		const refused = await errorOf(
			await env.submit({ url: "https://x.example.com" }),
		);
		expect(refused.status).toBe(429);
		expect(
			env.db.sqlite.prepare("SELECT count(*) AS n FROM rate_limits").get(),
		).toEqual({
			n: 0,
		});
		expect(env.calls).toHaveLength(0);
	});

	it("limits searches with the Rate Limiting binding", async () => {
		const keys: string[] = [];
		const env = setup(
			{},
			{
				searchLimiter: {
					limit: async ({ key }) => {
						keys.push(key);
						return { success: false };
					},
				},
			},
		);
		const response = await env.get("/api/search?intent=x", {
			headers: { "cf-connecting-ip": "203.0.113.9" },
		});
		expect(response.status).toBe(429);
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
		expect(keys).toEqual(["search:203.0.113.9"]);
	});

	it("selects only the columns search returns", async () => {
		const env = setup();
		await listed(env, "https://cols.example.com", { provider_name: "Columns" });
		const queries: string[] = [];
		const prepare = env.db.prepare;
		env.db.prepare = (query) => {
			queries.push(query);
			return prepare(query);
		};
		await env.searchHosts("columns");
		await env.searchHosts("cols.example.com");
		await env.get("/api/providers");
		expect(queries.length).toBeGreaterThan(0);
		for (const query of queries) expect(query).not.toMatch(/SELECT \*/);
	});

	it("turns off workers.dev and preview URLs, sets the fetch flag and routes only the API to the Worker", () => {
		const raw = readFileSync(
			new URL("../wrangler.jsonc", import.meta.url),
			"utf8",
		);
		const config: {
			workers_dev?: boolean;
			preview_urls?: boolean;
			compatibility_flags?: string[];
			assets?: { run_worker_first?: string[]; not_found_handling?: string };
		} = JSON.parse(raw.replace(/^\s*\/\/.*$/gm, ""));
		expect(config.workers_dev).toBe(false);
		expect(config.preview_urls).toBe(false);
		expect(config.compatibility_flags).toContain(
			"global_fetch_strictly_public",
		);
		expect(config.assets?.run_worker_first).toEqual(["/api/*", "/healthz"]);
		expect(config.assets?.not_found_handling).toBe("single-page-application");
	});
});

describe("the D1 test database", () => {
	it("keeps the full-text index in step with listings", async () => {
		const env = setup();
		await listed(env, "https://fts.example.com", {
			provider_name: "Aurora maps",
		});
		expect(await env.searchHosts("aurora")).toEqual(["fts.example.com"]);
		env.serve(
			"https://fts.example.com",
			entroDocument("https://fts.example.com", {
				provider_name: "Borealis maps",
			}),
		);
		env.advance(11 * MINUTE);
		await env.submit({ url: "https://fts.example.com" }, freshAddress());
		expect(await env.searchHosts("aurora")).toEqual([]);
		expect(await env.searchHosts("borealis")).toEqual(["fts.example.com"]);
	});
});
