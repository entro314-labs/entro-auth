import { isSecureUrl } from "./hosts";
import type { FetchFn } from "./types";
import { AgentAuthSDKError } from "./types";

/** Same-origin redirects followed for one provider GET or HEAD. */
const MAX_REDIRECTS = 3;

/**
 * Sends one request to a provider: discovery, capability lists and
 * descriptions, registration, status, execution, rotation, approval flows,
 * anything carrying a host or agent JWT or capability arguments. Every
 * provider request goes through here.
 *
 * Redirects are handled here, never by `fetch`: a GET or HEAD follows one
 * within the same origin over https (http only on loopback hosts), at most
 * {@link MAX_REDIRECTS} times. A redirect to another origin or to http, a
 * redirect of any other request (it carries a body), or one past the limit
 * throws `provider_redirect`, naming the endpoint and the target's origin.
 * A JWT the SDK signs is bound to its request and useless elsewhere, but a
 * request's body and a capability's arguments are not.
 */
export async function fetchProvider(
	fetchFn: FetchFn,
	url: string,
	init: RequestInit = {},
): Promise<Response> {
	const method = (init.method ?? "GET").toUpperCase();
	const origin = new URL(url).origin;
	let target = url;
	for (let hops = 0; ; hops++) {
		const res = await fetchFn(target, { ...init, redirect: "manual" });
		if (res.type === "opaqueredirect") {
			throw redirectError(
				url,
				"an unreadable location",
				"it cannot be checked",
			);
		}
		if (res.status < 300 || res.status >= 400 || res.status === 304) {
			return res;
		}
		const location = res.headers.get("location");
		let next: URL | null = null;
		try {
			next = location ? new URL(location, target) : null;
		} catch {
			next = null;
		}
		if (!next) {
			throw redirectError(url, "nowhere", "it names no valid location");
		}
		if (next.origin !== origin) {
			throw redirectError(url, next.origin, "it is another origin");
		}
		if (!isSecureUrl(next.toString())) {
			throw redirectError(url, next.origin, "it is not https");
		}
		if (method !== "GET" && method !== "HEAD") {
			throw redirectError(
				url,
				next.origin,
				`a ${method} request is never redirected, as it carries a body`,
			);
		}
		if (hops >= MAX_REDIRECTS) {
			throw redirectError(
				url,
				next.origin,
				`more than ${MAX_REDIRECTS} redirects are not followed`,
			);
		}
		target = next.toString();
	}
}

function redirectError(
	endpoint: string,
	targetOrigin: string,
	reason: string,
): AgentAuthSDKError {
	return new AgentAuthSDKError(
		"provider_redirect",
		`${endpoint} redirected to ${targetOrigin}, which was not followed: ${reason}.`,
	);
}
