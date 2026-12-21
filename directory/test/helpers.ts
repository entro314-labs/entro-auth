// cspell:ignore AQAB Papi Mlrw
import { expect } from "vitest";
import type { EdgeCache, RateLimiter } from "../src/directory";
import { createDirectory } from "../src/directory";
import type { FetchFn } from "../src/fetch";
import { createTestDatabase } from "./sqlite-d1";

export const DIRECTORY = "https://directory.entroauth.com";
export const HOUR = 60 * 60 * 1000;

export type Route = (init: RequestInit) => Response | Promise<Response>;

export function jsonResponse(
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
export function entroDocument(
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
export const RFC7638_KEY = {
	kty: "RSA",
	n: "0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw",
	e: "AQAB",
	alg: "RS256",
	kid: "2011-04-29",
};
export const RFC7638_THUMBPRINT = "NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs";
export const OKP_KEY = {
	kty: "OKP",
	crv: "Ed25519",
	x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo",
};

export interface SetupOptions {
	submitLimiter?: RateLimiter;
	searchLimiter?: RateLimiter;
	alarm?: (message: string) => void;
	timeoutMs?: number;
	/** The deadline across one whole verification (document, keys, capabilities). */
	totalMs?: number;
	edgeCache?: EdgeCache;
}

export function setup(
	initialRoutes: Record<string, Route> = {},
	options: SetupOptions = {},
) {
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
		limits: {
			timeoutMs: options.timeoutMs ?? 50,
			totalMs: options.totalMs ?? 500,
			maxBytes: 256 * 1024,
		},
		// Requests in tests carry their network in a header; on Workers it is
		// request.cf.asn, which a client cannot set.
		networkOf: (request) => request.headers.get("x-test-asn"),
		edgeCache: options.edgeCache,
		submitLimiter: options.submitLimiter,
		searchLimiter: options.searchLimiter,
		alarm: options.alarm,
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
		submit(body: unknown, ip = "203.0.113.7", asn = "AS64500") {
			return directory.handle(
				new Request(`${DIRECTORY}/api/providers`, {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"cf-connecting-ip": ip,
						"x-test-asn": asn,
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

let nextAddress = 0;

/**
 * A fresh client address, in a fresh /24, for each call, so tests about
 * other rules are not held up by the per-client and per-network caps.
 */
export function freshAddress(): string {
	nextAddress++;
	return `198.${18 + Math.floor(nextAddress / 62_500)}.${nextAddress % 250}.${Math.floor(nextAddress / 250) % 250}`;
}

let nextNetwork = 0;

/** A fresh network (autonomous system number) for each call. */
export function freshNetwork(): string {
	nextNetwork++;
	return `AS${65_000 + nextNetwork}`;
}

export async function listed(
	env: ReturnType<typeof setup>,
	origin: string,
	overrides: Record<string, unknown> = {},
	address = freshAddress(),
	network = freshNetwork(),
) {
	env.serve(origin, entroDocument(origin, overrides));
	const response = await env.submit({ url: origin }, address, network);
	expect(response.status).toBe(201);
}

export async function errorOf(response: Response) {
	const body: { error: string; message: string } = await response.json();
	return { status: response.status, ...body };
}

/**
 * Adds `count` listings first listed at the start time straight to the
 * database: pressure on the day's total without going through submissions.
 */
export function prefill(env: ReturnType<typeof setup>, count: number) {
	const insert = env.db.sqlite.prepare(
		`INSERT INTO listings (host, origin, domain, state, discovery_url, version, provider_name, description,
			issuer, algorithms, modes, approval_methods, endpoints, jwk_thumbprints, capabilities, name_search,
			name_phrase, description_search, capability_search, listed_at, verified_at, checked_at, next_check_at, write_id)
		VALUES (?1, ?2, ?1, 'verified', ?3, '1.0-draft', 'Filler', '', ?4, '["Ed25519"]', '["delegated"]', '[]',
			?5, '[]', '[]', 'filler', 'filler', '', '', ?6, ?6, ?6, ?7, 'prefill-' || ?1)`,
	);
	for (let i = 0; i < count; i++) {
		const origin = `https://p${i}-example.com`;
		insert.run(
			`p${i}-example.com`,
			origin,
			`${origin}/.well-known/agent-configuration`,
			`${origin}/api/auth`,
			JSON.stringify({ register: `${origin}/api/auth/agent/register` }),
			Date.UTC(2026, 11, 21, 12, 0, 0),
			Date.UTC(2026, 11, 21, 12, 0, 0) + 6 * HOUR,
		);
	}
}
