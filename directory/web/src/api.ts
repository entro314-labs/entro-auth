/**
 * The directory's API, as the front end reads it. Responses are checked
 * before use: every string in them is untrusted text from a listed service,
 * rendered as text only.
 */

export type ListingState = "verified" | "stale" | "removed";

export interface Provider {
	version: string;
	provider_name: string;
	description: string;
	issuer: string;
	algorithms: string[];
	modes: string[];
	approval_methods: string[];
	endpoints: Record<string, string>;
	jwks_uri?: string;
	url: string;
	directory: {
		host: string;
		state: ListingState;
		listed_at: string;
		verified_at: string;
		checked_at: string;
		/** When the key thumbprints last changed; `null`: not since it was listed. */
		keys_changed_at: string | null;
		/** When where or how to connect last changed; `null`: not since it was listed. */
		document_changed_at: string | null;
	};
}

export interface HistoryEvent {
	at: string;
	kind: string;
	detail: unknown;
}

export interface Listing {
	host: string;
	url: string;
	state: ListingState;
	discovery_url: string;
	listed_at: string;
	verified_at: string;
	checked_at: string;
	next_check_at: string;
	consecutive_failures: number;
	failing_since: string | null;
	last_error: string | null;
	provider: Provider;
	capabilities: { name: string; description: string }[];
	jwk_thumbprints: string[];
	history: HistoryEvent[];
}

/** An error the API answered with, or one on the way to it. */
export interface ApiError {
	status: number;
	error: string;
	message: string;
	/** Seconds, from `Retry-After`, when the API asked to wait. */
	retryAfter?: number;
}

export type ApiResult<T> =
	| { ok: true; status: number; value: T }
	| { ok: false; problem: ApiError };

type Json = Record<string, unknown>;

function object(value: unknown): Json | null {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? { ...value }
		: null;
}

function str(value: unknown): string | null {
	return typeof value === "string" ? value : null;
}

function strings(value: unknown): string[] | null {
	return Array.isArray(value) && value.every((item) => typeof item === "string")
		? value.map(String)
		: null;
}

function state(value: unknown): ListingState | null {
	return value === "verified" || value === "stale" || value === "removed"
		? value
		: null;
}

function readProvider(value: unknown): Provider | null {
	const p = object(value);
	const d = object(p?.directory);
	const endpointsObject = object(p?.endpoints);
	if (!p || !d || !endpointsObject) return null;
	const endpoints: Record<string, string> = {};
	for (const [name, url] of Object.entries(endpointsObject)) {
		if (typeof url === "string") endpoints[name] = url;
	}
	const fields = {
		version: str(p.version),
		provider_name: str(p.provider_name),
		description: str(p.description),
		issuer: str(p.issuer),
		algorithms: strings(p.algorithms),
		modes: strings(p.modes),
		approval_methods: strings(p.approval_methods),
		url: str(p.url),
		host: str(d.host),
		state: state(d.state),
		listed_at: str(d.listed_at),
		verified_at: str(d.verified_at),
		checked_at: str(d.checked_at),
	};
	if (Object.values(fields).some((field) => field === null)) return null;
	const provider: Provider = {
		version: fields.version ?? "",
		provider_name: fields.provider_name ?? "",
		description: fields.description ?? "",
		issuer: fields.issuer ?? "",
		algorithms: fields.algorithms ?? [],
		modes: fields.modes ?? [],
		approval_methods: fields.approval_methods ?? [],
		endpoints,
		url: fields.url ?? "",
		directory: {
			host: fields.host ?? "",
			state: fields.state ?? "verified",
			listed_at: fields.listed_at ?? "",
			verified_at: fields.verified_at ?? "",
			checked_at: fields.checked_at ?? "",
			keys_changed_at: str(d.keys_changed_at),
			document_changed_at: str(d.document_changed_at),
		},
	};
	const jwksUri = str(p.jwks_uri);
	if (jwksUri !== null) provider.jwks_uri = jwksUri;
	return provider;
}

function readProviders(value: unknown): Provider[] | null {
	const body = object(value);
	if (!body || !Array.isArray(body.providers)) return null;
	const providers = body.providers.map(readProvider);
	return providers.every((p): p is Provider => p !== null) ? providers : null;
}

function readListing(value: unknown): Listing | null {
	const l = object(value);
	const provider = readProvider(l?.provider);
	if (!l || !provider) return null;
	const capabilities = Array.isArray(l.capabilities)
		? l.capabilities
				.map(object)
				.filter((c): c is Json => c !== null)
				.map((c) => ({
					name: str(c.name) ?? "",
					description: str(c.description) ?? "",
				}))
		: null;
	const history = Array.isArray(l.history)
		? l.history
				.map(object)
				.filter((e): e is Json => e !== null)
				.map((e) => ({
					at: str(e.at) ?? "",
					kind: str(e.kind) ?? "",
					detail: e.detail,
				}))
		: null;
	const thumbprints = strings(l.jwk_thumbprints);
	const listingState = state(l.state);
	const required = [
		l.host,
		l.url,
		l.discovery_url,
		l.listed_at,
		l.verified_at,
		l.checked_at,
		l.next_check_at,
	].map(str);
	if (
		!capabilities ||
		!history ||
		!thumbprints ||
		!listingState ||
		typeof l.consecutive_failures !== "number" ||
		required.some((field) => field === null)
	) {
		return null;
	}
	const [
		host,
		url,
		discoveryUrl,
		listedAt,
		verifiedAt,
		checkedAt,
		nextCheckAt,
	] = required.map((v) => v ?? "");
	return {
		host: host ?? "",
		url: url ?? "",
		state: listingState,
		discovery_url: discoveryUrl ?? "",
		listed_at: listedAt ?? "",
		verified_at: verifiedAt ?? "",
		checked_at: checkedAt ?? "",
		next_check_at: nextCheckAt ?? "",
		consecutive_failures: l.consecutive_failures,
		failing_since: str(l.failing_since),
		last_error: str(l.last_error),
		provider,
		capabilities,
		jwk_thumbprints: thumbprints,
		history,
	};
}

async function request<T>(
	path: string,
	read: (body: unknown) => T | null,
	init: RequestInit = {},
): Promise<ApiResult<T>> {
	let response: Response;
	try {
		response = await fetch(path, {
			...init,
			headers: { accept: "application/json", ...init.headers },
		});
	} catch (error) {
		if (error instanceof DOMException && error.name === "AbortError")
			throw error;
		return {
			ok: false,
			problem: {
				status: 0,
				error: "network",
				message:
					"The directory could not be reached. Check the connection and try again.",
			},
		};
	}
	let body: unknown = null;
	try {
		body = await response.json();
	} catch {
		// Not JSON: handled below as an unexpected answer.
	}
	if (!response.ok) {
		const problem = object(body);
		const retryAfter = Number(response.headers.get("retry-after"));
		return {
			ok: false,
			problem: {
				status: response.status,
				error: str(problem?.error) ?? "unexpected",
				message:
					str(problem?.message) ?? `The directory answered ${response.status}.`,
				...(Number.isFinite(retryAfter) && retryAfter > 0
					? { retryAfter }
					: {}),
			},
		};
	}
	const value = read(body);
	if (value === null) {
		return {
			ok: false,
			problem: {
				status: response.status,
				error: "unexpected",
				message: "The directory's answer was not in the expected shape.",
			},
		};
	}
	return { ok: true, status: response.status, value };
}

export function searchProviders(
	intent: string,
	limit: number,
	signal?: AbortSignal,
) {
	const params = new URLSearchParams({ intent, limit: String(limit) });
	return request(`/api/search?${params}`, readProviders, { signal });
}

export function recentProviders(limit: number, signal?: AbortSignal) {
	return request(`/api/providers?limit=${limit}`, readProviders, { signal });
}

export function getListing(host: string, signal?: AbortSignal) {
	return request(`/api/providers/${encodeURIComponent(host)}`, readListing, {
		signal,
	});
}

/** Asks the directory to verify an origin and list it (or refresh its listing). */
export function submitOrigin(origin: string) {
	return request("/api/providers", readListing, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ url: origin }),
	});
}
