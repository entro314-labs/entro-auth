// cspell:ignore workerd
import type { EntroFetchOption } from "@entro-auth/fetch";
import { entroFetch } from "@entro-auth/fetch";
import { EntroAuthError } from "../error";

const httpRedirectStatuses = new Set([301, 302, 303, 307, 308]);

/**
 * Default deadline (ms) for a server-side OAuth fetch: discovery, token
 * exchange and refresh, client credentials, pushed authorization requests,
 * key sets, and profile and userinfo requests.
 * @internal
 */
export const DEFAULT_OAUTH_FETCH_TIMEOUT_MS = 10_000;
// setTimeout fires at once for a delay above a signed 32-bit integer.
const MAX_SET_TIMEOUT_MS = 2_147_483_647;

/**
 * Whether a response from a `redirect: "manual"` fetch is a redirect.
 *
 * Node/undici exposes the real 3xx status. Spec-compliant runtimes (Cloudflare
 * Workers, Deno, browsers) return an opaque-redirect filtered response with
 * status 0 and type `"opaqueredirect"`, so the status alone is not enough.
 */
function isRedirectResponse(response: Response): boolean {
	return (
		response.type === "opaqueredirect" ||
		httpRedirectStatuses.has(response.status)
	);
}

function redirectRefused(endpoint: string): EntroAuthError {
	return new EntroAuthError(
		`The OAuth endpoint "${endpoint}" returned an HTTP redirect. Server-side OAuth fetches refuse redirects to prevent SSRF; configure the final endpoint URL.`,
	);
}

/**
 * Runs `run` under a deadline that covers the response headers and the whole
 * body. `timeoutMs` of 0 sets no deadline; a missing, negative or NaN value
 * means {@link DEFAULT_OAUTH_FETCH_TIMEOUT_MS}. A caller's signal still aborts.
 */
async function withOAuthTimeout<T>(
	timeoutMs: number | undefined,
	callerSignal: AbortSignal | null | undefined,
	run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
	const effectiveTimeout =
		timeoutMs === undefined || Number.isNaN(timeoutMs) || timeoutMs < 0
			? DEFAULT_OAUTH_FETCH_TIMEOUT_MS
			: Math.min(timeoutMs, MAX_SET_TIMEOUT_MS);
	const controller = new AbortController();
	const timer =
		effectiveTimeout > 0
			? setTimeout(() => {
					controller.abort(
						new DOMException(
							`OAuth request timed out after ${effectiveTimeout}ms`,
							"TimeoutError",
						),
					);
				}, effectiveTimeout)
			: undefined;

	let onCallerAbort: (() => void) | undefined;
	if (callerSignal) {
		if (callerSignal.aborted) {
			controller.abort(callerSignal.reason);
		} else {
			onCallerAbort = () => controller.abort(callerSignal.reason);
			callerSignal.addEventListener("abort", onCallerAbort, { once: true });
		}
	}

	try {
		return await run(controller.signal);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
		if (callerSignal && onCallerAbort) {
			callerSignal.removeEventListener("abort", onCallerAbort);
		}
	}
}

/**
 * `entroFetch` under a deadline that covers the response headers and the
 * whole body, for a server-side request to an identity provider (discovery,
 * profile and userinfo requests). Redirects are followed as `entroFetch`
 * follows them.
 *
 * `options.timeout` is the deadline in milliseconds: `0` sets none, and a
 * missing, negative or NaN value means {@link DEFAULT_OAUTH_FETCH_TIMEOUT_MS}
 * (10 seconds). A signal in `options.signal` still aborts the request. At the
 * deadline the request is aborted and the returned promise rejects; an error
 * status resolves as `entroFetch`'s `{ error }` result.
 *
 * @example
 * ```ts
 * const { data, error } = await fetchWithDeadline<Profile>(userInfoUrl, {
 *   headers: { authorization: `Bearer ${accessToken}` },
 * });
 * ```
 */
export async function fetchWithDeadline<T>(
	url: string,
	options?: EntroFetchOption,
) {
	const { timeout, signal: callerSignal, ...rest } = options ?? {};
	return withOAuthTimeout(timeout, callerSignal, (signal) =>
		entroFetch<T>(url, { ...rest, signal }),
	);
}

/**
 * entroFetch that refuses HTTP redirects on a server-side OAuth fetch.
 *
 * Returns the entroFetch result and throws if the endpoint redirected, on both
 * undici (real 3xx status) and spec-compliant runtimes (opaque redirect, where
 * the error status is 0). The redirect is never followed on any runtime.
 */
export async function fetchRefusingRedirects<T>(
	url: string,
	options?: EntroFetchOption,
) {
	let redirected = false;
	const onError = options?.onError;
	const {
		timeout: timeoutMs,
		signal: callerSignal,
		...restOptions
	} = options ?? {};
	const result = await withOAuthTimeout(timeoutMs, callerSignal, (signal) =>
		entroFetch<T>(url, {
			...restOptions,
			signal,
			redirect: "manual",
			async onError(context) {
				if (isRedirectResponse(context.response)) redirected = true;
				await onError?.(context);
			},
		}),
	).catch((error) => {
		if (redirected) throw redirectRefused(url);
		throw error;
	});
	if (redirected) throw redirectRefused(url);
	return result;
}
