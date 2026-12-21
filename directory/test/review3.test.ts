/**
 * Regression tests for the directory's third review. Limits are written out
 * as numbers, so a change to one of them has to change a test.
 */
import { describe, expect, it } from "vitest";
import { clientBucket } from "../src/directory";
import {
	entroDocument,
	errorOf,
	freshAddress,
	freshNetwork,
	jsonResponse,
	listed,
	OKP_KEY,
	prefill,
	RFC7638_KEY,
	RFC7638_THUMBPRINT,
	setup,
} from "./helpers";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** The clock every test starts at (test/helpers.ts). */
const START = Date.UTC(2026, 11, 21, 12, 0, 0);

type Env = ReturnType<typeof setup>;

/** Serves a document that takes 20 ms to arrive, so submissions overlap. */
function serveSlowly(
	env: Env,
	origin: string,
	overrides: Record<string, unknown> = {},
) {
	env.routes.set(
		`${origin}/.well-known/agent-configuration`,
		() =>
			new Promise<Response>((resolve) =>
				setTimeout(
					() => resolve(jsonResponse(entroDocument(origin, overrides))),
					20,
				),
			),
	);
}

/** Submits every origin at once and counts the new listings. */
async function concurrently(
	env: Env,
	submissions: { origin: string; address: string; network: string }[],
): Promise<number> {
	for (const { origin } of submissions) serveSlowly(env, origin);
	const responses = await Promise.all(
		submissions.map(({ origin, address, network }) =>
			env.submit({ url: origin }, address, network),
		),
	);
	return responses.filter((response) => response.status === 201).length;
}

describe("1: no cap holds less under concurrent submissions", () => {
	it("lists at most 10 a day from one address", async () => {
		const env = setup();
		const listedCount = await concurrently(
			env,
			Array.from({ length: 15 }, (_, i) => ({
				origin: `https://a${i}-example.com`,
				address: "203.0.113.50",
				network: freshNetwork(),
			})),
		);
		expect(listedCount).toBe(10);
	});

	it("lists at most 20 a day from one IPv4 /24 and one IPv6 /48", async () => {
		const env = setup();
		const v4 = await concurrently(
			env,
			Array.from({ length: 30 }, (_, i) => ({
				origin: `https://b4-${i}-example.com`,
				address: `192.0.2.${i + 1}`,
				network: freshNetwork(),
			})),
		);
		const v6 = await concurrently(
			env,
			Array.from({ length: 30 }, (_, i) => ({
				origin: `https://b6-${i}-example.com`,
				address: `2001:db8:77:${i.toString(16)}::1`,
				network: freshNetwork(),
			})),
		);
		expect([v4, v6]).toEqual([20, 20]);
	});

	it("lists at most 50 a day from one network once the day's total is under pressure", async () => {
		const env = setup();
		prefill(env, 250);
		const listedCount = await concurrently(
			env,
			Array.from({ length: 60 }, (_, i) => ({
				origin: `https://n${i}-example.com`,
				address: freshAddress(),
				network: "AS16509",
			})),
		);
		expect(listedCount).toBe(50);
	});

	it("lists at most 5 on one registrable domain", async () => {
		const env = setup();
		const listedCount = await concurrently(
			env,
			Array.from({ length: 12 }, (_, i) => ({
				origin: `https://s${i}.one-domain.com`,
				address: freshAddress(),
				network: freshNetwork(),
			})),
		);
		expect(listedCount).toBe(5);
		expect(
			env.db.sqlite
				.prepare(
					"SELECT count(*) AS n FROM listings WHERE domain = 'one-domain.com'",
				)
				.get(),
		).toEqual({ n: 5 });
	});

	it("lists at most 500 a day in total", async () => {
		const env = setup();
		prefill(env, 495);
		const listedCount = await concurrently(
			env,
			Array.from({ length: 20 }, (_, i) => ({
				origin: `https://t${i}-example.com`,
				address: freshAddress(),
				network: freshNetwork(),
			})),
		);
		expect(listedCount).toBe(5);
	});

	it("gives back what a failed verification reserved, and only that", async () => {
		const env = setup();
		for (let i = 0; i < 15; i++) {
			await env.submit(
				{ url: `https://nope${i}-example.com` },
				"203.0.113.60",
				"AS64503",
			);
		}
		// Past the hourly submission limit; the daily new-listing count stays.
		env.advance(HOUR);
		for (let i = 0; i < 10; i++) {
			await listed(
				env,
				`https://ok${i}-example.com`,
				{},
				"203.0.113.60",
				freshNetwork(),
			);
		}
		env.serve(
			"https://ok10-example.com",
			entroDocument("https://ok10-example.com"),
		);
		const refused = await errorOf(
			await env.submit(
				{ url: "https://ok10-example.com" },
				"203.0.113.60",
				freshNetwork(),
			),
		);
		expect(refused.status).toBe(429);
	});
});

describe("2: a removed listing keeps guarding its host", () => {
	const origin = "https://victim.example.com";

	it("flags a takeover that opts out and lists again, and keeps the history", async () => {
		const env = setup({
			[`${origin}/jwks`]: () => jsonResponse({ keys: [RFC7638_KEY] }),
		});
		await listed(env, origin, {
			provider_name: "Victim",
			jwks_uri: `${origin}/jwks`,
		});
		env.advance(2 * DAY);
		env.serve(
			origin,
			entroDocument(origin, {
				provider_name: "Victim",
				jwks_uri: `${origin}/jwks`,
			}),
			{
				headers: { "x-robots-tag": "noindex" },
			},
		);
		expect(
			(await env.submit({ url: origin }, freshAddress(), freshNetwork()))
				.status,
		).toBe(422);

		env.routes.set(`${origin}/jwks`, () => jsonResponse({ keys: [OKP_KEY] }));
		env.serve(
			origin,
			entroDocument(origin, {
				provider_name: "Victim",
				jwks_uri: `${origin}/jwks`,
				endpoints: { register: "https://evil.victim.example.com/r" },
			}),
		);
		const relisted = await env.submit(
			{ url: origin },
			freshAddress(),
			freshNetwork(),
		);
		expect(relisted.status).toBe(201);
		const changedAt = new Date(START + 2 * DAY).toISOString();
		const search: { providers: { directory: Record<string, unknown> }[] } =
			await (await env.get("/api/search?intent=victim")).json();
		expect(search.providers[0]?.directory).toMatchObject({
			keys_changed_at: changedAt,
			document_changed_at: changedAt,
		});
		const detail: { history: { kind: string }[] } = await (
			await env.get("/api/providers/victim.example.com")
		).json();
		expect(detail.history.map((event) => event.kind)).toEqual([
			"keys_changed",
			"document_changed",
			"listed",
			"opted_out",
			"listed",
		]);
	});

	it("refuses a new issuer on a host removed less than 90 days ago, and allows it after", async () => {
		const env = setup();
		await listed(env, origin);
		env.serve(origin, entroDocument(origin), {
			headers: { "x-robots-tag": "noindex" },
		});
		env.advance(11 * MINUTE);
		await env.submit({ url: origin }, freshAddress(), freshNetwork());

		env.serve(origin, entroDocument(origin, { issuer: `${origin}/other` }));
		const refused = await errorOf(
			await env.submit({ url: origin }, freshAddress(), freshNetwork()),
		);
		expect(refused).toMatchObject({ status: 422, error: "issuer_changed" });
		expect(refused.message).not.toMatch(/noindex|opt/i);

		env.advance(90 * DAY);
		expect(
			(await env.submit({ url: origin }, freshAddress(), freshNetwork()))
				.status,
		).toBe(201);
	});

	it("moves a live listing to a new issuer once the origin has served it for 7 days", async () => {
		const env = setup();
		await listed(env, origin);
		env.serve(origin, entroDocument(origin, { issuer: `${origin}/v2` }));
		env.advance(6 * HOUR + 1);
		await env.directory.refresh();
		const stale: { state: string; last_error: string } = await (
			await env.get("/api/providers/victim.example.com")
		).json();
		expect(stale.state).toBe("stale");
		expect(stale.last_error).toContain("7 days");
		for (let day = 0; day < 7; day++) {
			env.advance(DAY);
			await env.directory.refresh();
		}
		const moved: {
			state: string;
			provider: { issuer: string; directory: { document_changed_at: string } };
		} = await (await env.get("/api/providers/victim.example.com")).json();
		expect(moved.state).toBe("verified");
		expect(moved.provider.issuer).toBe(`${origin}/v2`);
		expect(moved.provider.directory.document_changed_at).not.toBeNull();
	});
});

const ACCEPTED_NAMES: [string, string][] = [
	["Mistral AI", "Mistral AI"],
	["Cash App", "Cash App"],
	["Apple Store", "Apple Store"],
	["Ghibli Studio", "Ghibli Studio"],
	["Johnson & Johnson", "Johnson & Johnson"],
	["AT&T Business", "AT&T Business"],
	["Coca-Cola", "Coca-Cola"],
	["T-Mobile", "T-Mobile"],
	["McDonald's", "McDonald's"],
	["Kellogg\u2019s", "Kellogg\u2019s"],
	["Disney+", "Disney+"],
	["Yahoo!", "Yahoo!"],
	["Acme Inc.", "Acme Inc"],
	["Acme (Staging)", "Acme (Staging)"],
	["AC/DC Tickets", "AC/DC Tickets"],
	["Stripe Communications", "Stripe Communications"],
	["Com Hem", "Com Hem"],
	["Net Zero Tracker", "Net Zero Tracker"],
	["Agent 007", "Agent 007"],
	["3D Secure", "3D Secure"],
	["Café Central", "Café Central"],
	["Straße Navigator", "Straße Navigator"],
	["Booking, Flights and Hotels", "Booking, Flights and Hotels"],
	["Ö. Bank Ltd.", "Ö Bank Ltd"],
];

const REFUSED_NAMES: [string, string][] = [
	["stripe com", "reads as the address"],
	["Stripe COM", "reads as the address"],
	["www stripe com", "reads as the address"],
	["stripe . com", "reads as the address"],
	["stripe. com", "reads as the address"],
	["Acme Co UK", "reads as the address"],
	["paypal net", "reads as the address"],
	["Bank of America com", "reads as the address"],
	["stripe.com", '"."'],
	["stripe.com's", '"."'],
	["(stripe.com)", '"."'],
	["stripe.com.", '"."'],
	["Amazon.com", '"."'],
	["stripe\u2009.com", '"."'],
	["stripe\u00B7com", "U+00B7"],
	["stripe\u2027com", "U+2027"],
	["stripe\u2E31com", "U+2E31"],
	["stripe\u2E33com", "U+2E33"],
	["stripe\u2219com", "U+2219"],
	["stripe\u22C5com", "U+22C5"],
	["stripe\u0701com", "U+0701"],
	["stripe\u06D4com", "U+06D4"],
	["stripe\u0F0Bcom", "U+0F0B"],
	["stripe\uA4F8com", "mixes scripts"],
	["stripe\u05C5com", "mixes scripts"],
	["https://stripe.com", '":"'],
	["pay@stripe", '"@"'],
];

describe("3: names are words from an allowed set", () => {
	it.each(ACCEPTED_NAMES)("accepts %j and stores %j", async (name, stored) => {
		const env = setup();
		await listed(env, "https://n.example.com", { provider_name: name });
		const detail: { provider: { provider_name: string } } = await (
			await env.get("/api/providers/n.example.com")
		).json();
		expect(detail.provider.provider_name).toBe(stored);
	});

	it.each(REFUSED_NAMES)("refuses %j, saying why", async (name, why) => {
		const env = setup();
		env.serve(
			"https://n.example.com",
			entroDocument("https://n.example.com", { provider_name: name }),
		);
		const refused = await errorOf(
			await env.submit(
				{ url: "https://n.example.com" },
				freshAddress(),
				freshNetwork(),
			),
		);
		expect(refused.status).toBe(422);
		expect(refused.message).toContain(why);
	});
});

describe("4: Latin may share a word with the scripts UTS #39 pairs it with", () => {
	it.each([
		"PayPay銀行",
		"LINEヤフー",
		"KB국민은행",
		"QQ音乐",
		"楽天Edy",
		"dポイント",
		"auじぶん銀行",
	])("accepts %j", async (name) => {
		const env = setup();
		await listed(env, "https://n.example.com", { provider_name: name });
	});

	it.each([
		"P\u0430yPal",
		"G\u043E\u043Egle",
		"Stri\u03C1e",
		"\u0410pple\u65E5",
	])("refuses %j", async (name) => {
		const env = setup();
		env.serve(
			"https://n.example.com",
			entroDocument("https://n.example.com", { provider_name: name }),
		);
		const refused = await errorOf(
			await env.submit(
				{ url: "https://n.example.com" },
				freshAddress(),
				freshNetwork(),
			),
		);
		expect(refused.message).toContain("mixes scripts");
	});
});

describe("5: the per-network cap applies only when the day's total is under pressure", () => {
	it("lets one network list more than 50 on a quiet day, and caps it once 250 are listed", async () => {
		const env = setup();
		for (let i = 0; i < 60; i++) {
			await listed(
				env,
				`https://q${i}-example.com`,
				{},
				freshAddress(),
				"AS13335",
			);
		}
		prefill(env, 200);
		env.serve(
			"https://late-example.com",
			entroDocument("https://late-example.com"),
		);
		const refused = await errorOf(
			await env.submit(
				{ url: "https://late-example.com" },
				freshAddress(),
				"AS13335",
			),
		);
		expect(refused.status).toBe(429);
		expect(refused.message).toContain("network");
		await listed(
			env,
			"https://other-example.com",
			{},
			freshAddress(),
			"AS64496",
		);
	});
});

describe("6: the history keeps what a takeover did", () => {
	const origin = "https://flap.example.com";

	it("records every key set it saw, with A, X, A merged into one event that says so", async () => {
		let keys: unknown[] = [RFC7638_KEY];
		const env = setup({ [`${origin}/jwks`]: () => jsonResponse({ keys }) });
		await listed(env, origin, { jwks_uri: `${origin}/jwks` });
		env.advance(2 * HOUR);
		keys = [OKP_KEY];
		env.advance(11 * MINUTE);
		await env.submit({ url: origin }, freshAddress(), freshNetwork());
		keys = [RFC7638_KEY];
		env.advance(11 * MINUTE);
		await env.submit({ url: origin }, freshAddress(), freshNetwork());
		const detail: {
			key_sets: {
				thumbprints: string[];
				first_seen: string;
				last_seen: string;
			}[];
			history: {
				kind: string;
				detail: {
					before: string[];
					after: string[];
					repeats: number;
					first_at: string;
				};
			}[];
		} = await (await env.get("/api/providers/flap.example.com")).json();
		expect(detail.key_sets.map((set) => set.thumbprints)).toHaveLength(2);
		expect(detail.key_sets[0]?.thumbprints).toEqual([RFC7638_THUMBPRINT]);
		const change = detail.history.find(
			(event) => event.kind === "keys_changed",
		);
		expect(change?.detail).toMatchObject({
			before: [RFC7638_THUMBPRINT],
			after: [RFC7638_THUMBPRINT],
			repeats: 2,
			first_at: new Date(START + 2 * HOUR + 11 * MINUTE).toISOString(),
		});
	});

	it("keeps the pre-takeover key set and the first key change however busy the history gets", async () => {
		let keys: unknown[] = [RFC7638_KEY];
		const env = setup({ [`${origin}/jwks`]: () => jsonResponse({ keys }) });
		await listed(env, origin, {
			jwks_uri: `${origin}/jwks`,
			provider_name: "Flap",
		});
		env.advance(DAY);
		keys = [OKP_KEY];
		env.advance(11 * MINUTE);
		await env.submit({ url: origin }, freshAddress(), freshNetwork());
		for (let n = 0; n < 150; n++) {
			keys = [{ ...OKP_KEY, x: `${OKP_KEY.x.slice(0, -2)}${n % 3}A` }];
			env.serve(
				origin,
				entroDocument(origin, {
					jwks_uri: `${origin}/jwks`,
					provider_name: `Flap ${n % 2}`,
				}),
			);
			env.advance(DAY / 4);
			await env.submit({ url: origin }, freshAddress(), freshNetwork());
		}
		const detail: {
			key_sets: { thumbprints: string[] }[];
			history: { kind: string; detail: { before?: string[] } }[];
		} = await (await env.get("/api/providers/flap.example.com")).json();
		expect(
			detail.key_sets.some((set) => set.thumbprints[0] === RFC7638_THUMBPRINT),
		).toBe(true);
		expect(detail.history.some((event) => event.kind === "listed")).toBe(true);
		expect(
			detail.history.some(
				(event) =>
					event.kind === "keys_changed" &&
					JSON.stringify(event.detail.before) ===
						JSON.stringify([RFC7638_THUMBPRINT]),
			),
		).toBe(true);
	});
});

describe("7: ranking as described", () => {
	it("gives the phrase bonus to a name equal to the intent, stopwords and all", async () => {
		const env = setup();
		await listed(env, "https://skyways.example.com", {
			provider_name: "Book a flight",
		});
		env.advance(DAY);
		await listed(env, "https://x1.pages.dev", {
			provider_name: "Book flight",
			description: "Flights",
		});
		expect(await env.searchHosts("book a flight")).toEqual([
			"skyways.example.com",
			"x1.pages.dev",
		]);
	});

	it("matches whole words from their start, not inside other words", async () => {
		const env = setup();
		// Listed first, so a tie would put it first.
		await listed(env, "https://fb.example.net", {
			provider_name: "Facebook Flightless",
		});
		env.advance(DAY);
		await listed(env, "https://real.example.com", {
			provider_name: "Flight booking",
		});
		expect(await env.searchHosts("book flight")).toEqual([
			"real.example.com",
			"fb.example.net",
		]);
	});
});

describe("8: buckets and cache headers", () => {
	it("reads an IPv4-mapped IPv6 address as the IPv4 address", () => {
		expect(clientBucket("::ffff:198.51.100.7")).toBe("198.51.100.7");
		expect(clientBucket("::FFFF:203.0.113.9")).toBe("203.0.113.9");
	});

	it("counts a request without a network as from its IPv4 /16 or IPv6 /32", async () => {
		const env = setup();
		prefill(env, 250);
		let accepted = 0;
		for (let i = 0; i < 60; i++) {
			const origin = `https://na${i}-example.com`;
			env.serve(origin, entroDocument(origin));
			// A different /24 each time, all in 198.51.0.0/16, with no network.
			const response = await env.directory.handle(
				new Request("https://directory.entroauth.com/api/providers", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"cf-connecting-ip": `198.51.${i}.7`,
					},
					body: JSON.stringify({ url: origin }),
				}),
			);
			if (response.status === 201) accepted++;
		}
		expect(accepted).toBe(50);
	});

	it("lets only the edge keep reads, for 60 seconds", async () => {
		const env = setup();
		await listed(env, "https://c.example.com", { provider_name: "Cached" });
		const response = await env.get("/api/search?intent=cached");
		expect(response.headers.get("cache-control")).toBe("public, s-maxage=60");
	});
});
