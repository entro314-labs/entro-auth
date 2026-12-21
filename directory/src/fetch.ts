import { refuseHost } from "./hosts";

/** A `fetch` with the standard signature; injected so tests never reach the network. */
export type FetchFn = (input: string, init: RequestInit) => Promise<Response>;

/** Bounds on outgoing requests. */
export interface FetchLimits {
	/** One request: covers the whole exchange, body included. */
	timeoutMs: number;
	/**
	 * One verification: the document, the JWK Set and the capability list
	 * together. A check never takes longer than this, whatever each request
	 * takes.
	 */
	totalMs: number;
	/** The body is read as a stream and abandoned past this many bytes. */
	maxBytes: number;
}

export const DEFAULT_LIMITS: FetchLimits = {
	timeoutMs: 10_000,
	totalMs: 20_000,
	maxBytes: 256 * 1024,
};

export const USER_AGENT =
	"EntroAuthDirectory/1.0 (+https://directory.entroauth.com)";

/** Parsed JSON whose shape is not yet checked. */
export type JsonObject = Record<string, unknown>;

/**
 * Why a fetch produced no document. `status`, `redirect` and `content_type`
 * mean "nothing is served here" (a 404, a redirect to a login page, an HTML
 * catch-all); the others mean something is served but cannot be accepted.
 */
export type FetchFailure =
	| "url"
	| "status"
	| "redirect"
	| "content_type"
	| "network"
	| "timeout"
	| "too_large"
	| "invalid_json"
	| "not_object";

export type FetchResult =
	| { ok: true; json: JsonObject; headers: Headers }
	| { ok: false; reason: FetchFailure; message: string };

/**
 * Why a URL chosen by a submitter or by a fetched document may not be
 * fetched, or `null`: `https:` only, no credentials, the default port, and a
 * public DNS name (see {@link refuseHost}).
 */
export function refuseUrl(url: URL): string | null {
	if (url.protocol !== "https:") return "Only https URLs are accepted.";
	if (url.username !== "" || url.password !== "") {
		return "URLs with credentials are not accepted.";
	}
	// The WHATWG parser drops the scheme's default port, so `:443` reads as "".
	if (url.port !== "") return "Only the default https port (443) is accepted.";
	return refuseHost(url.hostname);
}

function isJsonMediaType(contentType: string | null): boolean {
	const mediaType = (contentType ?? "").split(";")[0]?.trim().toLowerCase();
	return (
		mediaType === "application/json" ||
		/^application\/[a-z0-9.+-]+\+json$/.test(mediaType ?? "")
	);
}

/**
 * Reads a body stream into memory, or returns `null` (and cancels the
 * stream) as soon as it passes `maxBytes`, without reading the rest.
 *
 * With a `signal`, each read races the signal: when it aborts, the reader is
 * cancelled and the read rejects with the signal's reason, so a body that
 * stops sending cannot hold the caller past its deadline.
 */
export async function readCapped(
	body: ReadableStream<Uint8Array> | null,
	maxBytes: number,
	signal?: AbortSignal,
): Promise<Uint8Array | null> {
	const chunks: Uint8Array[] = [];
	let size = 0;
	if (body) {
		const reader = body.getReader();
		let onAbort: (() => void) | undefined;
		const aborted = new Promise<never>((_, reject) => {
			if (!signal) return;
			onAbort = () => reject(signal.reason ?? new Error("Aborted."));
			if (signal.aborted) onAbort();
			else signal.addEventListener("abort", onAbort, { once: true });
		});
		// The race below observes the rejection; this keeps a late abort, after
		// the body has been read, from surfacing as an unhandled rejection.
		aborted.catch(() => undefined);
		try {
			for (;;) {
				const { done, value } = await Promise.race([reader.read(), aborted]);
				if (done) break;
				size += value.byteLength;
				if (size > maxBytes) {
					await reader.cancel();
					return null;
				}
				chunks.push(value);
			}
		} catch (error) {
			// Not awaited: a source that has stopped sending may never settle
			// its cancellation, and the caller is already past its deadline.
			reader.cancel(error).catch(() => undefined);
			throw error;
		} finally {
			if (signal && onAbort) signal.removeEventListener("abort", onAbort);
		}
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return bytes;
}

async function discard(response: Response): Promise<void> {
	try {
		await response.body?.cancel();
	} catch {
		// The body is not wanted; failing to cancel it leaves nothing to undo.
	}
}

/**
 * GET a JSON object from a public https URL under the directory's
 * outgoing-request rules: the URL is checked with {@link refuseUrl},
 * redirects are not followed and count as failure, only status 200 with a
 * JSON content type is read, the body is read as a stream up to
 * `limits.maxBytes`, and the whole exchange is aborted after
 * `limits.timeoutMs`. The parsed value must be a JSON object.
 *
 * Workers cannot resolve DNS before a fetch, so a public name that resolves
 * to a private address is not caught here; Cloudflare's network does not
 * route Worker subrequests to private address space.
 */
export async function fetchJson(
	url: URL,
	options: { fetch: FetchFn; limits: FetchLimits; deadline?: AbortSignal },
): Promise<FetchResult> {
	const refused = refuseUrl(url);
	if (refused) return { ok: false, reason: "url", message: refused };

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), options.limits.timeoutMs);
	// The whole verification's deadline ends this request too.
	const onDeadline = () => controller.abort();
	if (options.deadline?.aborted) controller.abort();
	options.deadline?.addEventListener("abort", onDeadline, { once: true });
	const timedOut = (): FetchResult => ({
		ok: false,
		reason: "timeout",
		message: options.deadline?.aborted
			? `No complete answer within ${options.limits.totalMs / 1000} seconds for the whole check (document, keys and capability list).`
			: `No complete answer within ${options.limits.timeoutMs / 1000} seconds.`,
	});
	try {
		let response: Response;
		try {
			response = await options.fetch(url.href, {
				method: "GET",
				redirect: "manual",
				signal: controller.signal,
				headers: { accept: "application/json", "user-agent": USER_AGENT },
			});
		} catch (error) {
			if (controller.signal.aborted) return timedOut();
			return {
				ok: false,
				reason: "network",
				message: `The request failed: ${error instanceof Error ? error.message : String(error)}`,
			};
		}

		if (
			response.type === "opaqueredirect" ||
			(response.status >= 300 && response.status < 400)
		) {
			await discard(response);
			return {
				ok: false,
				reason: "redirect",
				message: `Answered with a redirect (${response.status}); redirects are not followed.`,
			};
		}
		if (response.status !== 200) {
			await discard(response);
			return {
				ok: false,
				reason: "status",
				message:
					response.status === 409
						? "Answered with status 409. For an origin behind Cloudflare this is usually Cloudflare refusing a request from a Worker (error 1024), not the origin's own answer, so the directory cannot read the document there."
						: `Answered with status ${response.status}.`,
			};
		}
		if (!isJsonMediaType(response.headers.get("content-type"))) {
			await discard(response);
			return {
				ok: false,
				reason: "content_type",
				message: `Answered with content type "${response.headers.get("content-type") ?? "none"}", not JSON.`,
			};
		}
		const tooLarge: FetchResult = {
			ok: false,
			reason: "too_large",
			message: `The body is larger than ${options.limits.maxBytes} bytes.`,
		};
		const declared = Number(response.headers.get("content-length"));
		if (Number.isFinite(declared) && declared > options.limits.maxBytes) {
			await discard(response);
			return tooLarge;
		}

		let bytes: Uint8Array | null;
		try {
			bytes = await readCapped(
				response.body,
				options.limits.maxBytes,
				controller.signal,
			);
		} catch (error) {
			if (controller.signal.aborted) return timedOut();
			return {
				ok: false,
				reason: "network",
				message: `Reading the body failed: ${error instanceof Error ? error.message : String(error)}`,
			};
		}
		if (bytes === null) return tooLarge;

		let value: unknown;
		try {
			value = JSON.parse(
				new TextDecoder("utf-8", { fatal: true }).decode(bytes),
			);
		} catch {
			return {
				ok: false,
				reason: "invalid_json",
				message: "The body is not valid UTF-8 JSON.",
			};
		}
		if (typeof value !== "object" || value === null || Array.isArray(value)) {
			return {
				ok: false,
				reason: "not_object",
				message: "The body is not a JSON object.",
			};
		}
		return { ok: true, json: { ...value }, headers: response.headers };
	} finally {
		clearTimeout(timer);
		options.deadline?.removeEventListener("abort", onDeadline);
	}
}
