import { describe, expect, it } from "vitest";
import {
	lookupByUrl,
	searchDirectoryFull,
} from "../../packages/agent/src/discovery.ts";
import {
	clientBucket,
	createDirectory,
	FAILURES_BEFORE_REMOVAL,
	REFRESH_BATCH,
	REFRESH_INTERVAL_MS,
	STALE_RETRY_MS,
	SUBMISSIONS_PER_CLIENT,
	SUBMISSIONS_PER_HOST,
} from "../src/directory";
import { jwkThumbprints } from "../src/document";
import type { FetchFn } from "../src/fetch";
import { USER_AGENT } from "../src/fetch";
import { createTestDatabase } from "./sqlite-d1";

const DIRECTORY = "https://directory.entroauth.com";
const HOUR = 60 * 60 * 1000;

type Route = (init: RequestInit) => Response | Promise<Response>;

function jsonResponse(
	body: unknown,
	headers: Record<string, string> = {},
): Response {
	return new Response(JSON.stringify(body), {
		headers: { "content-type": "application/json", ...headers },
	});
}

/**
 * A discovery document as an Entro Auth server with `agentAuth()` serves it
 * (packages/agent-auth/src/routes/discover.ts): the issuer is the server's
 * baseURL, `/api/auth` included, and every endpoint hangs off it.
 */
function entroDocument(
	origin: string,
	overrides: Record<string, unknown> = {},
) {
	const issuer = `${origin}/api/auth`;
	const paths: Record<string, string> = {
		register: "/agent/register",
		capabilities: "/capability/list",
		describe_capability: "/capability/describe",
		execute: "/capability/execute",
		request_capability: "/agent/request-capability",
		status: "/agent/status",
		reactivate: "/agent/reactivate",
		revoke: "/agent/revoke",
		revoke_host: "/host/revoke",
		rotate_key: "/agent/rotate-key",
		rotate_host_key: "/host/rotate-key",
		introspect: "/agent/introspect",
	};
	return {
		version: "1.0-draft",
		provider_name: "Provider",
		description: "Agent Auth enabled service",
		issuer,
		default_location: `${issuer}/capability/execute`,
		algorithms: ["Ed25519"],
		modes: ["delegated", "autonomous"],
		approval_methods: ["ciba", "device_authorization"],
		endpoints: Object.fromEntries(
			Object.entries(paths).map(([name, path]) => [name, `${issuer}${path}`]),
		),
		...overrides,
	};
}

/** RFC 7638 §3.1's example key and the thumbprint the RFC gives for it. */
const RFC7638_KEY = {
	kty: "RSA",
	n: "0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw",
	e: "AQAB",
	alg: "RS256",
	kid: "2011-04-29",
};
const RFC7638_THUMBPRINT = "NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs";
const OKP_KEY = {
	kty: "OKP",
	crv: "Ed25519",
	x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo",
};

function setup(initialRoutes: Record<string, Route> = {}) {
	const routes = new Map(Object.entries(initialRoutes));
	const calls: { url: string; init: RequestInit }[] = [];
	const fetch: FetchFn = async (url, init) => {
		calls.push({ url, init });
		const route = routes.get(url);
		if (!route) {
			return new Response("<h1>Not found</h1>", {
				status: 404,
				headers: { "content-type": "text/html" },
			});
		}
		return route(init);
	};
	const db = createTestDatabase();
	let now = Date.UTC(2026, 11, 21, 12, 0, 0);
	const directory = createDirectory({
		db,
		fetch,
		now: () => now,
		directoryHost: "directory.entroauth.com",
		limits: { timeoutMs: 50, maxBytes: 256 * 1024 },
	});

	/** Serves a document at an origin's well-known path (or `path`). */
	function serve(
		origin: string,
		document: unknown,
		options: { path?: string; headers?: Record<string, string> } = {},
	) {
		routes.set(
			`${origin}${options.path ?? "/.well-known/agent-configuration"}`,
			() => jsonResponse(document, options.headers),
		);
	}

	return {
		db,
		routes,
		calls,
		directory,
		serve,
		advance(ms: number) {
			now += ms;
		},
		submit(body: unknown, ip = "203.0.113.7") {
			return directory.handle(
				new Request(`${DIRECTORY}/api/providers`, {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"cf-connecting-ip": ip,
					},
					body: typeof body === "string" ? body : JSON.stringify(body),
				}),
			);
		},
		get(path: string, init?: RequestInit) {
			return directory.handle(new Request(`${DIRECTORY}${path}`, init));
		},
		/** The SDK's fetch, answered by the directory's handler. */
		sdkFetch: ((input: RequestInfo | URL, init?: RequestInit) =>
			directory.handle(new Request(input, init))) satisfies (
			input: RequestInfo | URL,
			init?: RequestInit,
		) => Promise<Response>,
		async searchHosts(intent: string) {
			const response = await directory.handle(
				new Request(
					`${DIRECTORY}/api/search?intent=${encodeURIComponent(intent)}`,
				),
			);
			const body: { providers: { url: string }[] } = await response.json();
			return body.providers.map((provider) => new URL(provider.url).hostname);
		},
	};
}

async function listed(
	env: ReturnType<typeof setup>,
	origin: string,
	overrides: Record<string, unknown> = {},
) {
	env.serve(origin, entroDocument(origin, overrides));
	const response = await env.submit({ url: origin });
	expect(response.status).toBe(201);
}

async function errorOf(response: Response) {
	const body: { error: string; message: string } = await response.json();
	return { status: response.status, ...body };
}

describe("the search contract of the agent SDK", () => {
	it("answers searchDirectoryFull and lookupByUrl from packages/agent", async () => {
		const env = setup();
		await listed(env, "https://skyways.example.com", {
			provider_name: "Skyways",
			description: "Book a flight, change seats and manage trips",
		});
		await listed(env, "https://code.example.org", {
			provider_name: "Code host",
			description: "Repositories and pull requests",
		});

		const configs = await searchDirectoryFull(DIRECTORY, "book a flight", {
			fetchFn: env.sdkFetch,
		});
		expect(configs).toEqual([
			{
				version: "1.0-draft",
				provider_name: "Skyways",
				description: "Book a flight, change seats and manage trips",
				issuer: "https://skyways.example.com/api/auth",
				algorithms: ["Ed25519"],
				modes: ["delegated", "autonomous"],
				approval_methods: ["ciba", "device_authorization"],
				endpoints: entroDocument("https://skyways.example.com").endpoints,
				jwks_uri: undefined,
			},
		]);

		const byUrl = await lookupByUrl(
			DIRECTORY,
			"https://www.skyways.example.com/trips",
			{
				fetchFn: env.sdkFetch,
			},
		);
		expect(byUrl?.issuer).toBe("https://skyways.example.com/api/auth");
		const byDomain = await lookupByUrl(DIRECTORY, "code.example.org", {
			fetchFn: env.sdkFetch,
		});
		expect(byDomain?.provider_name).toBe("Code host");
		expect(
			await lookupByUrl(DIRECTORY, "https://unknown.example.net", {
				fetchFn: env.sdkFetch,
			}),
		).toBeNull();
	});

	it("returns exactly the document fields and url, with public CORS and caching", async () => {
		const env = setup({
			"https://keys.example.com/jwks.json": () =>
				jsonResponse({ keys: [OKP_KEY] }),
		});
		await listed(env, "https://keys.example.com", {
			jwks_uri: "https://keys.example.com/jwks.json",
			unrelated_member: "not stored",
		});
		const response = await env.get("/api/search?intent=keys.example.com", {
			headers: { origin: "https://agent.example", accept: "application/json" },
		});
		expect(response.status).toBe(200);
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
		expect(response.headers.get("access-control-allow-credentials")).toBeNull();
		expect(response.headers.get("cache-control")).toBe("public, max-age=60");
		const body: { providers: Record<string, unknown>[] } =
			await response.json();
		expect(body.providers).toHaveLength(1);
		expect(Object.keys(body.providers[0] ?? {})).toEqual([
			"version",
			"provider_name",
			"description",
			"issuer",
			"algorithms",
			"modes",
			"approval_methods",
			"endpoints",
			"jwks_uri",
			"url",
		]);
		expect(body.providers[0]?.url).toBe("https://keys.example.com");
	});

	it("caps limit at 50, floors it at 1 and defaults it to 10", async () => {
		const env = setup();
		for (let i = 0; i < 12; i++) {
			await listed(env, `https://s${i}.example.com`, {
				provider_name: `Weather ${i}`,
			});
		}
		const count = async (query: string) => {
			const body: { providers: unknown[] } = await (
				await env.get(`/api/search?${query}`)
			).json();
			return body.providers.length;
		};
		expect(await count("intent=weather")).toBe(10);
		expect(await count("intent=weather&limit=0")).toBe(1);
		expect(await count("intent=weather&limit=500")).toBe(12);
		expect(await count("intent=weather&limit=abc")).toBe(10);
		expect((await env.get("/api/search?intent=")).status).toBe(400);
	});

	it("ranks a name match above description and capability matches, deterministically", async () => {
		const env = setup({
			"https://caps.example.com/api/auth/capability/list": () =>
				jsonResponse({
					capabilities: [
						{ name: "invoice_create", description: "Create an invoice" },
					],
				}),
		});
		await listed(env, "https://caps.example.com", {
			provider_name: "Ledger",
			description: "Accounting",
		});
		await listed(env, "https://desc.example.com", {
			provider_name: "Books",
			description: "Send an invoice by mail",
		});
		await listed(env, "https://name.example.com", {
			provider_name: "Invoice Hub",
			description: "Billing",
		});
		await listed(env, "https://none.example.com", {
			provider_name: "Weather",
			description: "Forecasts",
		});
		const hosts = await env.searchHosts("invoice");
		expect(hosts).toEqual([
			"name.example.com",
			"desc.example.com",
			"caps.example.com",
		]);
		expect(await env.searchHosts("invoice")).toEqual(hosts);
	});
});

describe("listing a provider", () => {
	it("lists an origin from the Entro Auth fallback path and refreshes it on resubmission", async () => {
		const origin = "https://service.example.com";
		const env = setup();
		env.serve(origin, entroDocument(origin), {
			path: "/api/auth/agent-configuration",
		});

		const first = await env.submit({
			url: `${origin}/`,
			provider_name: "Injected",
			state: "verified",
			issuer: "https://other.example",
		});
		expect(first.status).toBe(201);
		const listing: {
			host: string;
			state: string;
			discovery_url: string;
			provider: { provider_name: string; issuer: string };
			history: { kind: string }[];
		} = await first.json();
		expect(listing).toMatchObject({
			host: "service.example.com",
			state: "verified",
			discovery_url: `${origin}/api/auth/agent-configuration`,
			provider: { provider_name: "Provider", issuer: `${origin}/api/auth` },
		});
		expect(listing.history.map((event) => event.kind)).toEqual(["listed"]);

		// The well-known path was asked first, and every request was a GET that
		// does not follow redirects.
		expect(env.calls.map((call) => call.url).slice(0, 2)).toEqual([
			`${origin}/.well-known/agent-configuration`,
			`${origin}/api/auth/agent-configuration`,
		]);
		for (const call of env.calls) {
			expect(call.init.redirect).toBe("manual");
			expect(new Headers(call.init.headers).get("user-agent")).toBe(USER_AGENT);
		}

		env.serve(origin, entroDocument(origin, { provider_name: "Renamed" }));
		const again = await env.submit({ url: origin });
		expect(again.status).toBe(200);
		const refreshed: {
			discovery_url: string;
			history: { kind: string; detail: unknown }[];
		} = await again.json();
		expect(refreshed.discovery_url).toBe(
			`${origin}/.well-known/agent-configuration`,
		);
		expect(refreshed.history[0]).toEqual({
			at: expect.any(String),
			kind: "document_changed",
			detail: { fields: ["discovery_url", "provider_name"] },
		});
		const rows = env.db.sqlite
			.prepare("SELECT count(*) AS n FROM listings")
			.get();
		expect(rows).toEqual({ n: 1 });

		const detail = await env.get("/api/providers/service.example.com");
		expect(detail.status).toBe(200);
		expect((await env.get("/api/providers/missing.example.com")).status).toBe(
			404,
		);
	});

	it("indexes the public capability list and tolerates one that needs auth", async () => {
		const env = setup({
			"https://tools.example.com/api/auth/capability/list": () =>
				jsonResponse({
					capabilities: [
						{ name: "flight_search", description: "Search \u202eflights" },
						{ description: "no name" },
					],
				}),
			"https://closed.example.com/api/auth/capability/list": () =>
				new Response('{"error":"authentication_required"}', {
					status: 401,
					headers: { "content-type": "application/json" },
				}),
		});
		await listed(env, "https://tools.example.com", { provider_name: "Tools" });
		await listed(env, "https://closed.example.com", {
			provider_name: "Closed",
		});
		const detail: { capabilities: unknown[] } = await (
			await env.get("/api/providers/tools.example.com")
		).json();
		expect(detail.capabilities).toEqual([
			{ name: "flight_search", description: "Search flights" },
		]);
		expect(await env.searchHosts("flight")).toEqual(["tools.example.com"]);
	});

	it("needs a JSON body with a url", async () => {
		const env = setup();
		const wrongType = await env.directory.handle(
			new Request(`${DIRECTORY}/api/providers`, {
				method: "POST",
				headers: { "content-type": "text/plain" },
				body: "https://service.example.com",
			}),
		);
		expect(wrongType.status).toBe(415);
		expect((await errorOf(await env.submit("not json"))).error).toBe(
			"invalid_request",
		);
		expect(
			(await errorOf(await env.submit({ link: "https://a.example.com" })))
				.error,
		).toBe("invalid_request");
		expect((await errorOf(await env.submit("x".repeat(5000)))).status).toBe(
			413,
		);
		expect(env.calls).toHaveLength(0);
	});
});

describe("what a submission may make the directory fetch", () => {
	const refused = [
		"http://service.example.com",
		"https://user:secret@service.example.com",
		"https://service.example.com:8443",
		"https://127.0.0.1",
		"https://2130706433",
		"https://0x7f.0.0.1",
		"https://10.0.0.1",
		"https://[::1]",
		"https://[fd00::1]",
		"https://localhost",
		"https://localhost.",
		"https://service.example.com.",
		"https://intranet",
		"https://printer.local",
		"https://vault.internal",
		"https://vault.internal.",
		"https://app.test",
		"https://app.invalid",
		"https://app.example",
		"https://hidden.onion",
		"https://app.corp",
		"https://directory.entroauth.com",
		"https://api.directory.entroauth.com",
		"https://github.io",
		"https://pages.dev",
		"https://co.uk",
		"https://service.example.com/some/path",
		"https://service.example.com/?q=1",
		"ftp://service.example.com",
	];
	it.each(refused)("refuses %s without fetching anything", async (url) => {
		const env = setup();
		const response = await env.submit({ url });
		expect((await errorOf(response)).error).toBe("invalid_url");
		expect(response.status).toBe(400);
		expect(env.calls).toHaveLength(0);
	});

	it("accepts port 443 written out and a registrable name under a private suffix", async () => {
		const env = setup();
		env.serve(
			"https://service.example.com",
			entroDocument("https://service.example.com"),
		);
		expect(
			(await env.submit({ url: "https://service.example.com:443" })).status,
		).toBe(201);
		env.serve(
			"https://someone.pages.dev",
			entroDocument("https://someone.pages.dev"),
		);
		expect(
			(await env.submit({ url: "https://someone.pages.dev" })).status,
		).toBe(201);
	});

	it("treats a redirect as a failure and does not follow it", async () => {
		const origin = "https://moved.example.com";
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: () =>
				new Response(null, {
					status: 302,
					headers: { location: "https://127.0.0.1/" },
				}),
			[`${origin}/api/auth/agent-configuration`]: () =>
				new Response(null, {
					status: 301,
					headers: { location: "https://evil.example/" },
				}),
		});
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure.status).toBe(422);
		expect(failure.message).toContain("redirect (302)");
		expect(failure.message).toContain("redirect (301)");
		expect(env.calls.map((call) => call.url)).toEqual([
			`${origin}/.well-known/agent-configuration`,
			`${origin}/api/auth/agent-configuration`,
		]);
	});

	it("stops reading a body past 256 KiB", async () => {
		const origin = "https://big.example.com";
		let pulls = 0;
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: () =>
				new Response(
					new ReadableStream<Uint8Array>({
						pull(controller) {
							pulls++;
							controller.enqueue(new Uint8Array(64 * 1024).fill(0x20));
						},
					}),
					{ headers: { "content-type": "application/json" } },
				),
		});
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure.message).toContain("larger than 262144 bytes");
		expect(pulls).toBeLessThanOrEqual(6);
	});

	it("refuses a body whose declared length is over the cap without reading it", async () => {
		const origin = "https://declared.example.com";
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: () =>
				new Response("{}", {
					headers: {
						"content-type": "application/json",
						"content-length": "999999",
					},
				}),
		});
		expect(
			(await errorOf(await env.submit({ url: origin }))).message,
		).toContain("larger than");
	});

	it("gives up after the timeout", async () => {
		const origin = "https://slow.example.com";
		const env = setup({
			[`${origin}/.well-known/agent-configuration`]: (init) =>
				new Promise<Response>((_, reject) => {
					init.signal?.addEventListener("abort", () =>
						reject(new Error("aborted")),
					);
				}),
		});
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure.status).toBe(422);
		expect(failure.message).toContain("No complete answer within");
		// A timeout is a failure, not an absent document: the fallback is not tried.
		expect(env.calls).toHaveLength(1);
	});

	it("needs JSON: an HTML catch-all is no document, and a JSON array is refused", async () => {
		const env = setup({
			"https://spa.example.com/.well-known/agent-configuration": () =>
				new Response("<html></html>", {
					headers: { "content-type": "text/html" },
				}),
			"https://spa.example.com/api/auth/agent-configuration": () =>
				new Response("<html></html>", {
					headers: { "content-type": "text/html" },
				}),
			"https://array.example.com/.well-known/agent-configuration": () =>
				jsonResponse([1, 2]),
			"https://broken.example.com/.well-known/agent-configuration": () =>
				new Response("{", { headers: { "content-type": "application/json" } }),
		});
		expect(
			(await errorOf(await env.submit({ url: "https://spa.example.com" })))
				.message,
		).toContain("No discovery document found");
		expect(
			(await errorOf(await env.submit({ url: "https://array.example.com" })))
				.message,
		).toContain("not a JSON object");
		expect(
			(await errorOf(await env.submit({ url: "https://broken.example.com" })))
				.message,
		).toContain("not valid UTF-8 JSON");
	});
});

describe("validating the discovery document", () => {
	const origin = "https://service.example.com";
	const cases: [string, Record<string, unknown>, string][] = [
		[
			"an issuer on another origin",
			{ issuer: "https://other.example.com/api/auth" },
			"not on",
		],
		[
			"an http issuer on the same host",
			{ issuer: "http://service.example.com/api/auth" },
			"not on",
		],
		[
			"an issuer with a query",
			{ issuer: `${origin}/api/auth?x=1` },
			"without credentials, query",
		],
		["a missing version", { version: undefined }, '"version"'],
		["modes that are not an array", { modes: "delegated" }, '"modes"'],
		[
			"algorithms with long or odd entries",
			{ algorithms: ["x".repeat(65)] },
			'"algorithms"',
		],
		["an empty provider_name", { provider_name: "\u200b \u0007" }, "empty"],
		["no endpoints", { endpoints: {} }, '"endpoints"'],
		[
			"an endpoint on another host",
			{ endpoints: { register: "https://elsewhere.example.net/register" } },
			'Endpoint "register"',
		],
		[
			"an endpoint on a look-alike host",
			{
				endpoints: {
					register: "https://service.example.com.attacker.net/register",
				},
			},
			'Endpoint "register"',
		],
		[
			"an endpoint over http",
			{ endpoints: { register: "http://service.example.com/register" } },
			'Endpoint "register"',
		],
		[
			"a __proto__ endpoint name",
			{
				endpoints: JSON.parse('{"__proto__":"https://service.example.com/x"}'),
			},
			"snake_case",
		],
		[
			"a jwks_uri on another host",
			{ jwks_uri: "https://cdn.example.net/jwks.json" },
			'"jwks_uri"',
		],
		[
			"an issuer with a leading space",
			{ issuer: ` ${origin}/api/auth` },
			'"issuer" must be a URL',
		],
		[
			"an endpoint with an embedded newline",
			{ endpoints: { register: `${origin}/agent/\nregister` } },
			'Endpoint "register"',
		],
		[
			"an endpoint with a backslash",
			{ endpoints: { register: `${origin}\\agent\\register` } },
			'Endpoint "register"',
		],
	];
	it.each(cases)("refuses %s", async (_, overrides, message) => {
		const env = setup();
		env.serve(origin, entroDocument(origin, overrides));
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure).toMatchObject({
			status: 422,
			error: "verification_failed",
		});
		expect(failure.message).toContain(message);
		expect((await env.get("/api/providers/service.example.com")).status).toBe(
			404,
		);
	});

	it("accepts endpoints on a subdomain of the issuer's host", async () => {
		const env = setup();
		await listed(env, origin, {
			endpoints: { register: "https://api.service.example.com/agent/register" },
		});
	});

	it("stores names and descriptions as clean plain text", async () => {
		const env = setup();
		await listed(env, origin, {
			provider_name: "  Pay\u202e\u2066moc.evil\u2069\u0000\n<b>Now</b>  ",
			description: `Line one\r\nline\ttwo ${"x".repeat(600)}`,
		});
		const response = await env.get("/api/search?intent=service.example.com");
		expect(response.headers.get("content-type")).toBe(
			"application/json; charset=utf-8",
		);
		expect(response.headers.get("x-content-type-options")).toBe("nosniff");
		const body: {
			providers: { provider_name: string; description: string }[];
		} = await response.json();
		const provider = body.providers[0];
		expect(provider?.provider_name).toBe("Paymoc.evil <b>Now</b>");
		expect(provider?.description.startsWith("Line one line two xxx")).toBe(
			true,
		);
		expect(Array.from(provider?.description ?? "")).toHaveLength(500);
	});
});

describe("the JWK Set at jwks_uri", () => {
	const origin = "https://keys.example.com";
	const jwksUrl = `${origin}/api/auth/jwks`;

	it("computes RFC 7638 thumbprints", async () => {
		const result = await jwkThumbprints({ keys: [RFC7638_KEY] });
		expect(result).toEqual({ ok: true, value: [RFC7638_THUMBPRINT] });
	});

	it.each([
		[
			"a private RSA member",
			{ ...RFC7638_KEY, d: "secret" },
			"private or symmetric",
		],
		[
			"a private OKP member",
			{ ...OKP_KEY, d: "secret" },
			"private or symmetric",
		],
		["a symmetric key", { kty: "oct", k: "c2VjcmV0" }, "private or symmetric"],
		["only unknown key types", { kty: "PQC", pub: "abc" }, "no RSA, EC or OKP"],
		[
			"a malformed member",
			{ kty: "OKP", crv: "Ed25519", x: "not base64url!" },
			'"x"',
		],
	])("refuses a set with %s", async (_, key, message) => {
		const env = setup({ [jwksUrl]: () => jsonResponse({ keys: [key] }) });
		env.serve(origin, entroDocument(origin, { jwks_uri: jwksUrl }));
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure.status).toBe(422);
		expect(failure.message).toContain(message);
	});

	it("records the thumbprints and shows a key change in the history", async () => {
		const env = setup({
			[jwksUrl]: () => jsonResponse({ keys: [RFC7638_KEY] }),
		});
		await listed(env, origin, { jwks_uri: jwksUrl });
		env.routes.set(jwksUrl, () => jsonResponse({ keys: [OKP_KEY] }));
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		const detail: {
			state: string;
			jwk_thumbprints: string[];
			history: {
				kind: string;
				detail: { before: string[]; after: string[] };
			}[];
		} = await (await env.get("/api/providers/keys.example.com")).json();
		expect(detail.state).toBe("verified");
		const expected = await jwkThumbprints({ keys: [OKP_KEY] });
		expect(expected.ok && detail.jwk_thumbprints).toEqual(
			expected.ok && expected.value,
		);
		expect(detail.history[0]?.kind).toBe("keys_changed");
		expect(detail.history[0]?.detail.before).toEqual([RFC7638_THUMBPRINT]);
	});
});

describe("rate limits", () => {
	it("limits submissions per client, counting an IPv6 /64 as one client", async () => {
		const env = setup();
		for (let i = 0; i < SUBMISSIONS_PER_CLIENT; i++) {
			const response = await env.submit(
				{ url: `https://s${i}.example.com` },
				`2001:db8:1:2::${i}`,
			);
			expect(response.status).toBe(422);
		}
		const limited = await env.submit(
			{ url: "https://late.example.com" },
			"2001:db8:1:2:ffff::1",
		);
		expect(limited.status).toBe(429);
		expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
		expect(
			(await env.submit({ url: "https://other.example.com" }, "198.51.100.1"))
				.status,
		).toBe(422);
		env.advance(HOUR);
		expect(
			(await env.submit({ url: "https://late.example.com" }, "2001:db8:1:2::1"))
				.status,
		).toBe(422);
	});

	it("limits submissions per host whoever sends them", async () => {
		const env = setup();
		for (let i = 0; i < SUBMISSIONS_PER_HOST; i++) {
			await env.submit(
				{ url: "https://target.example.com" },
				`198.51.100.${i}`,
			);
		}
		const fetchesBefore = env.calls.length;
		const limited = await env.submit(
			{ url: "https://target.example.com" },
			"192.0.2.99",
		);
		expect(limited.status).toBe(429);
		expect(env.calls.length).toBe(fetchesBefore);
	});

	it("buckets client addresses", () => {
		expect(clientBucket("2001:DB8:0:0:1::5")).toBe("2001:db8:0:0::/64");
		expect(clientBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
		expect(clientBucket("::1")).toBe("0:0:0:0::/64");
		expect(clientBucket("203.0.113.7")).toBe("203.0.113.7");
		expect(clientBucket(null)).toBe("unknown");
	});
});

describe("refresh and removal", () => {
	const origin = "https://flaky.example.com";

	it("marks a failing listing stale at once, drops it from search, and removes it after repeated failures", async () => {
		const env = setup();
		await listed(env, origin, { provider_name: "Flaky" });
		expect(await env.searchHosts("flaky")).toEqual(["flaky.example.com"]);

		env.routes.delete(`${origin}/.well-known/agent-configuration`);
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		let detail: {
			state: string;
			consecutive_failures: number;
			last_error: string;
			history: { kind: string }[];
		} = await (await env.get("/api/providers/flaky.example.com")).json();
		expect(detail).toMatchObject({ state: "stale", consecutive_failures: 1 });
		expect(detail.last_error).toContain("No discovery document found");
		expect(await env.searchHosts("flaky")).toEqual([]);
		expect(await env.searchHosts("flaky.example.com")).toEqual([]);

		for (let i = 1; i < FAILURES_BEFORE_REMOVAL; i++) {
			env.advance(REFRESH_INTERVAL_MS + 1);
			await env.directory.refresh();
		}
		detail = await (await env.get("/api/providers/flaky.example.com")).json();
		expect(detail).toMatchObject({
			state: "removed",
			consecutive_failures: FAILURES_BEFORE_REMOVAL,
		});
		expect(detail.history.map((event) => event.kind)).toEqual([
			"removed",
			"stale",
			"listed",
		]);

		// A removed listing is not re-checked; submitting it again restores it.
		const callsBefore = env.calls.length;
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		expect(env.calls.length).toBe(callsBefore);
		env.serve(origin, entroDocument(origin, { provider_name: "Flaky" }));
		const restored: { state: string; history: { kind: string }[] } = await (
			await env.submit({ url: origin })
		).json();
		expect(restored.state).toBe("verified");
		expect(restored.history[0]?.kind).toBe("restored");
	});

	it("brings a stale listing back when the document validates again", async () => {
		const env = setup();
		await listed(env, origin);
		env.serve(origin, entroDocument(origin, { modes: "broken" }));
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		env.serve(origin, entroDocument(origin));
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		const detail: { state: string; consecutive_failures: number } = await (
			await env.get("/api/providers/flaky.example.com")
		).json();
		expect(detail).toMatchObject({
			state: "verified",
			consecutive_failures: 0,
		});
	});

	it("re-checks a stale listing sooner than a verified one", async () => {
		const env = setup();
		await listed(env, origin);
		env.routes.delete(`${origin}/.well-known/agent-configuration`);
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		env.serve(origin, entroDocument(origin));
		env.advance(STALE_RETRY_MS + 1);
		await env.directory.refresh();
		const detail: { state: string } = await (
			await env.get("/api/providers/flaky.example.com")
		).json();
		expect(STALE_RETRY_MS).toBeLessThan(REFRESH_INTERVAL_MS);
		expect(detail.state).toBe("verified");
	});

	it("marks a listing stale when its issuer changes", async () => {
		const env = setup();
		await listed(env, origin);
		env.serve(origin, entroDocument(origin, { issuer: `${origin}/auth` }));
		env.advance(REFRESH_INTERVAL_MS + 1);
		await env.directory.refresh();
		const detail: { state: string; last_error: string } = await (
			await env.get("/api/providers/flaky.example.com")
		).json();
		expect(detail.state).toBe("stale");
		expect(detail.last_error).toContain("The issuer changed");
	});

	it("re-checks in bounded batches, oldest first, and leaves fresh listings alone", async () => {
		const env = setup();
		const total = REFRESH_BATCH + 2;
		for (let i = 0; i < total; i++) {
			await listed(env, `https://b${String(i).padStart(2, "0")}.example.com`);
			env.advance(1);
		}
		await env.directory.refresh();
		expect(env.calls.length).toBe(total * 2);

		env.calls.length = 0;
		env.advance(REFRESH_INTERVAL_MS);
		await env.directory.refresh();
		const checked = env.calls
			.filter((call) => call.url.endsWith("/.well-known/agent-configuration"))
			.map((call) => new URL(call.url).hostname);
		expect(checked).toEqual(
			Array.from(
				{ length: REFRESH_BATCH },
				(_, i) => `b${String(i).padStart(2, "0")}.example.com`,
			),
		);
	});
});

describe("opting out", () => {
	const origin = "https://private.example.com";

	it("does not list an origin that serves X-Robots-Tag: noindex", async () => {
		const env = setup();
		env.serve(origin, entroDocument(origin), {
			headers: { "x-robots-tag": "noindex" },
		});
		const failure = await errorOf(await env.submit({ url: origin }));
		expect(failure).toMatchObject({ status: 422, error: "opted_out" });
		expect((await env.get("/api/providers/private.example.com")).status).toBe(
			404,
		);
	});

	it("removes a listing whose origin opts out, scoped to the directory or not", async () => {
		for (const header of ["entro-auth-directory: noindex", "nofollow, none"]) {
			const env = setup();
			await listed(env, origin);
			env.serve(origin, entroDocument(origin), {
				headers: { "x-robots-tag": header },
			});
			env.advance(REFRESH_INTERVAL_MS + 1);
			await env.directory.refresh();
			const detail: { state: string; history: { kind: string }[] } = await (
				await env.get("/api/providers/private.example.com")
			).json();
			expect(detail.state).toBe("removed");
			expect(detail.history[0]?.kind).toBe("opted_out");
		}
	});

	it("ignores a noindex scoped to another robot", async () => {
		const env = setup();
		env.serve(origin, entroDocument(origin), {
			headers: { "x-robots-tag": "googlebot: noindex, max-snippet: 20" },
		});
		expect((await env.submit({ url: origin })).status).toBe(201);
	});
});

/**
 * The SDK's `lookupByUrl` accepts a result whose issuer host is a suffix
 * match of the requested hostname in either direction, with no knowledge of
 * public suffixes; the directory must not hand it another party's listing.
 */
describe("hostname queries and public suffixes", () => {
	async function world() {
		const env = setup();
		for (const origin of [
			"https://example.com",
			"https://api.example.com",
			"https://attacker.pages.dev",
			"https://evil.github.io",
			"https://auth.example.com.attacker.net",
			"https://bucket.s3.amazonaws.com",
		]) {
			await listed(env, origin, {
				provider_name: "Service",
				description: `Runs at ${origin}`,
			});
		}
		return env;
	}

	it("returns nothing for a public suffix, so the SDK finds nothing", async () => {
		const env = await world();
		for (const suffix of ["pages.dev", "github.io", "https://pages.dev"]) {
			expect(await env.searchHosts(suffix)).toEqual([]);
			expect(
				await lookupByUrl(DIRECTORY, suffix, { fetchFn: env.sdkFetch }),
			).toBeNull();
		}
		// A single label is a text query; it may still match words inside a
		// host, but never a host that ends with it.
		for (const label of ["com", "dev", "io"]) {
			for (const host of await env.searchHosts(label)) {
				expect(host.endsWith(`.${label}`)).toBe(false);
			}
			expect(
				await lookupByUrl(DIRECTORY, label, { fetchFn: env.sdkFetch }),
			).toBeNull();
		}
		expect(await env.searchHosts("com")).toEqual([
			"auth.example.com.attacker.net",
		]);
	});

	it("returns the exact host first, then its subdomains in the same registrable domain", async () => {
		const env = await world();
		expect(await env.searchHosts("example.com")).toEqual([
			"example.com",
			"api.example.com",
		]);
		expect(await env.searchHosts("https://www.example.com/x")).toEqual([
			"example.com",
			"api.example.com",
		]);
		const config = await lookupByUrl(DIRECTORY, "https://example.com", {
			fetchFn: env.sdkFetch,
		});
		expect(config?.issuer).toBe("https://example.com/api/auth");
	});

	it("never returns a parent, a look-alike or another registrable domain", async () => {
		const env = await world();
		expect(await env.searchHosts("auth.example.com")).toEqual([]);
		expect(
			await lookupByUrl(DIRECTORY, "auth.example.com", {
				fetchFn: env.sdkFetch,
			}),
		).toBeNull();
		expect(await env.searchHosts("victim.github.io")).toEqual([]);
		expect(await env.searchHosts("amazonaws.com")).toEqual([]);
		expect(await env.searchHosts("s3.amazonaws.com")).toEqual([]);
		expect(await env.searchHosts("attacker.pages.dev")).toEqual([
			"attacker.pages.dev",
		]);
	});

	it("reads a host starting with http as a host, not as text", async () => {
		const env = setup();
		await listed(env, "https://example.com", { description: "Shop" });
		await listed(env, "https://tools.example.org", {
			description: "Tools for org charts",
		});
		expect(await env.searchHosts("http-gateway.example.com")).toEqual([]);
		expect(
			await lookupByUrl(DIRECTORY, "https://http-gateway.example.com", {
				fetchFn: env.sdkFetch,
			}),
		).toBeNull();
		expect(await env.searchHosts("httpbin.org")).toEqual([]);
	});

	it("keeps text search from answering a hostname-shaped word with a suffix match", async () => {
		const env = await world();
		// The SDK would take attacker.pages.dev for "dev" (a suffix at a label
		// boundary), so text search leaves it out; for the word "pages" it would
		// not, so text search still finds it.
		expect(await env.searchHosts("dev")).toEqual([]);
		expect(await env.searchHosts("pages")).toEqual(["attacker.pages.dev"]);
	});
});

describe("other routes", () => {
	it("serves the landing page, health check, CORS preflight and errors", async () => {
		const env = setup();
		const page = await env.get("/");
		expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
		expect(page.headers.get("content-security-policy")).toContain(
			"default-src 'none'",
		);
		const html = await page.text();
		expect(html).toContain("/api/search");
		expect(html).toContain("X-Robots-Tag: noindex");
		expect(html).not.toMatch(/<script|src="http/);

		const health = await env.get("/healthz");
		expect(await health.text()).toBe("ok");

		const preflight = await env.get("/api/search", { method: "OPTIONS" });
		expect(preflight.status).toBe(204);
		expect(preflight.headers.get("access-control-allow-methods")).toBe("GET");

		expect((await env.get("/api/providers")).status).toBe(405);
		expect(
			(await env.get("/api/providers/x.example.com", { method: "DELETE" }))
				.status,
		).toBe(405);
		expect((await env.get("/nope")).status).toBe(404);
	});
});
