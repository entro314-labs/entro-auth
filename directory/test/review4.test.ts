/**
 * Regression tests for the directory's fourth review: decisions made before
 * a verification are not acted on after it unless the listing is still as
 * it was, and a host is only ever its exact self.
 */
import { describe, expect, it } from "vitest";
import {
	entroDocument,
	errorOf,
	freshAddress,
	freshNetwork,
	jsonResponse,
	listed,
	prefill,
	setup,
} from "./helpers";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Fetch limits far above the stalls below, so a loaded machine cannot turn a stall into a timeout. */
const SLOW = { timeoutMs: 5_000, totalMs: 10_000 };
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Env = ReturnType<typeof setup>;

/** The first request for the document stalls and then serves it; later ones carry `noindex`. */
function goodThenOptOut(env: Env, origin: string, stallMs = 40) {
	let calls = 0;
	env.routes.set(`${origin}/.well-known/agent-configuration`, () => {
		calls++;
		return calls === 1
			? new Promise<Response>((resolve) =>
					setTimeout(
						() => resolve(jsonResponse(entroDocument(origin))),
						stallMs,
					),
				)
			: jsonResponse(entroDocument(origin), { "x-robots-tag": "noindex" });
	});
}

function liveOn(env: Env, domain: string): number {
	const row = env.db.sqlite
		.prepare(
			"SELECT count(*) AS n FROM listings WHERE domain = ?1 AND state != 'removed'",
		)
		.get(domain);
	return Number(row?.n);
}

function stateOf(env: Env, host: string): unknown {
	return env.db.sqlite
		.prepare("SELECT state FROM listings WHERE host = ?1")
		.get(host)?.state;
}

describe("1: a check that finishes after a removal does not undo it", () => {
	it("refuses a stalled refresh of a listing removed meanwhile, so no domain passes its cap", async () => {
		const env = setup({}, SLOW);
		const address = "203.0.113.150";
		for (let i = 0; i < 5; i++) {
			await listed(env, `https://s${i}.growdom.com`, {}, address, "AS7");
		}
		env.advance(11 * MINUTE);
		const statuses: number[] = [];
		for (let i = 0; i < 5; i++) {
			const origin = `https://s${i}.growdom.com`;
			goodThenOptOut(env, origin);
			const stalled = env.submit({ url: origin }, address, "AS7");
			await sleep(5);
			// The opt-out removes it at once, freeing a slot on the domain.
			expect((await env.submit({ url: origin }, address, "AS7")).status).toBe(
				422,
			);
			const fresh = `https://t${i}.growdom.com`;
			env.serve(fresh, entroDocument(fresh));
			expect(
				(await env.submit({ url: fresh }, freshAddress(), freshNetwork()))
					.status,
			).toBe(201);
			statuses.push((await stalled).status);
			expect(stateOf(env, `s${i}.growdom.com`)).toBe("removed");
		}
		expect(statuses).toEqual([409, 409, 409, 409, 409]);
		expect(liveOn(env, "growdom.com")).toBe(5);
	});

	it("does not let a scheduled check that started before an opt-out bring the listing back", async () => {
		const env = setup({}, SLOW);
		const origin = "https://late.example.com";
		await listed(env, origin);
		env.advance(6 * 60 * MINUTE + 1);
		goodThenOptOut(env, origin);
		const run = env.directory.refresh();
		await sleep(5);
		expect(
			(await env.submit({ url: origin }, freshAddress(), freshNetwork()))
				.status,
		).toBe(422);
		await run;
		expect(stateOf(env, "late.example.com")).toBe("removed");
		const history: { history: { kind: string }[] } = await (
			await env.get("/api/providers/late.example.com")
		).json();
		expect(history.history.map((event) => event.kind)).toEqual([
			"opted_out",
			"listed",
		]);
	});

	it("does not let a failing check that ended after an opt-out make the removed listing stale", async () => {
		const env = setup({}, SLOW);
		const origin = "https://late-fail.example.com";
		await listed(env, origin);
		env.advance(6 * 60 * MINUTE + 1);
		let calls = 0;
		env.routes.set(`${origin}/.well-known/agent-configuration`, () => {
			calls++;
			return calls === 1
				? new Promise<Response>((resolve) =>
						setTimeout(
							() => resolve(new Response("gone", { status: 404 })),
							40,
						),
					)
				: jsonResponse(entroDocument(origin), { "x-robots-tag": "noindex" });
		});
		const run = env.directory.refresh();
		await sleep(5);
		await env.submit({ url: origin }, freshAddress(), freshNetwork());
		await run;
		// Still removed: a stale listing would be checked again and could return.
		expect(stateOf(env, "late-fail.example.com")).toBe("removed");
	});

	it("records one new listing when the same origin is submitted twice at once", async () => {
		const env = setup({}, SLOW);
		const origin = "https://twice.example.com";
		env.routes.set(
			`${origin}/.well-known/agent-configuration`,
			() =>
				new Promise<Response>((resolve) =>
					setTimeout(() => resolve(jsonResponse(entroDocument(origin))), 20),
				),
		);
		const statuses = (
			await Promise.all([
				env.submit({ url: origin }, "203.0.113.151", freshNetwork()),
				env.submit({ url: origin }, "203.0.113.151", freshNetwork()),
			])
		)
			.map((response) => response.status)
			.sort();
		expect(statuses).toEqual([201, 409]);
		const history: { history: { kind: string }[] } = await (
			await env.get("/api/providers/twice.example.com")
		).json();
		expect(history.history.map((event) => event.kind)).toEqual(["listed"]);
		// The losing submission gave its reservation back.
		expect(
			env.db.sqlite
				.prepare(
					"SELECT count FROM rate_limits WHERE key = 'new:client:203.0.113.151'",
				)
				.get(),
		).toEqual({ count: 1 });
	});

	it("fetches a host at most 6 times an hour for failures, also when submissions arrive together", async () => {
		const env = setup({}, SLOW);
		const origin = "https://down.example.com";
		const wellKnown = `${origin}/.well-known/agent-configuration`;
		env.routes.set(
			wellKnown,
			() =>
				new Promise<Response>((resolve) =>
					setTimeout(() => resolve(new Response("gone", { status: 404 })), 20),
				),
		);
		const statuses = (
			await Promise.all(
				Array.from({ length: 12 }, () =>
					env.submit({ url: origin }, freshAddress(), freshNetwork()),
				),
			)
		).map((response) => response.status);
		expect(env.calls.filter((call) => call.url === wellKnown)).toHaveLength(6);
		expect(statuses.filter((status) => status === 429)).toHaveLength(6);
	});
});

describe("2: a host is its exact self", () => {
	it("does not answer for the apex with a www. listing, or the other way round", async () => {
		const env = setup();
		await listed(env, "https://www.only-www.com", { provider_name: "Victim" });
		await listed(env, "https://only-apex.com", { provider_name: "Apex" });
		expect(await env.searchHosts("only-www.com")).toEqual([]);
		expect(await env.searchHosts("www.only-www.com")).toEqual([
			"www.only-www.com",
		]);
		expect(await env.searchHosts("https://www.only-www.com/x")).toEqual([
			"www.only-www.com",
		]);
		expect(await env.searchHosts("www.only-apex.com")).toEqual([]);
		expect(await env.searchHosts("https://www.only-apex.com")).toEqual([]);
		expect(await env.searchHosts("only-apex.com")).toEqual(["only-apex.com"]);
	});

	it("keeps a takeover's www. listing from answering for the stale or removed apex", async () => {
		const env = setup();
		const apex = "https://g3victim.com";
		await listed(env, apex, { provider_name: "Victim" });
		env.serve(apex, entroDocument(apex, { issuer: `${apex}/evil` }));
		env.advance(11 * MINUTE);
		expect(
			(
				await errorOf(
					await env.submit({ url: apex }, freshAddress(), freshNetwork()),
				)
			).error,
		).toBe("issuer_changed");
		const www = "https://www.g3victim.com";
		await listed(env, www, { provider_name: "Victim" });
		expect(await env.searchHosts("g3victim.com")).toEqual([]);
		expect(await env.searchHosts("https://g3victim.com")).toEqual([]);
	});
});

describe("3: held reservations are told apart from settled listings", () => {
	it("tells an honest submitter to retry after the checks in progress, not tomorrow", async () => {
		const env = setup({}, SLOW);
		prefill(env, 250);
		const origins = Array.from(
			{ length: 50 },
			(_, i) => `https://hold${i}-ex.com`,
		);
		for (const origin of origins) {
			env.routes.set(
				`${origin}/.well-known/agent-configuration`,
				() =>
					new Promise<Response>((resolve) =>
						setTimeout(() => resolve(new Response("x", { status: 404 })), 100),
					),
			);
		}
		const addresses = [
			"192.0.2.1",
			"192.0.2.2",
			"198.51.100.1",
			"198.51.100.2",
			"203.0.113.200",
		];
		const attack = origins.map((origin, i) =>
			env.submit({ url: origin }, addresses[i % 5], "AS16509"),
		);
		await sleep(15);
		const honest = "https://honest-ex.com";
		env.serve(honest, entroDocument(honest));
		const during = await env.submit({ url: honest }, "100.64.9.9", "AS16509");
		expect(during.status).toBe(429);
		expect(Number(during.headers.get("retry-after"))).toBeLessThanOrEqual(10);
		expect((await errorOf(during)).message).toContain("checks in progress");
		await Promise.all(attack);
		expect(
			(await env.submit({ url: honest }, "100.64.9.9", "AS16509")).status,
		).toBe(201);
	});

	it("tells a network whose settled listings fill its allowance to retry the next day", async () => {
		const env = setup();
		prefill(env, 250);
		for (let i = 0; i < 50; i++) {
			await listed(
				env,
				`https://full${i}-ex.com`,
				{},
				freshAddress(),
				"AS13335",
			);
		}
		env.serve("https://late-ex.com", entroDocument("https://late-ex.com"));
		const refused = await env.submit(
			{ url: "https://late-ex.com" },
			freshAddress(),
			"AS13335",
		);
		expect(refused.status).toBe(429);
		// The window ends at midnight UTC; the clock starts at noon.
		expect(Number(refused.headers.get("retry-after"))).toBe(DAY / 1000 / 2);
		expect((await errorOf(refused)).message).not.toContain(
			"checks in progress",
		);
	});
});
