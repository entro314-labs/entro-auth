/** Largest metadata document accepted: the validator's metadata cap too (D-065). */
export const MAX_METADATA_BYTES = 1024 * 1024;
export const METADATA_FETCH_TIMEOUT_MS = 5000;

/** Read at most `max` bytes of a body (a server may omit or lie about Content-Length). */
export async function readLimited(res: Response, max: number): Promise<string> {
	if (!res.body) return "";
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > max) {
			await reader.cancel().catch(() => {});
			throw new Error(`larger than ${max} bytes`);
		}
		chunks.push(value);
	}
	const all = new Uint8Array(total);
	let at = 0;
	for (const c of chunks) {
		all.set(c, at);
		at += c.byteLength;
	}
	return new TextDecoder("utf-8", { fatal: true }).decode(all);
}

/**
 * Fetch a SAML metadata document: within 5 seconds, at most 1 MiB, and never through a redirect.
 * Throws an `Error` that says what was wrong. The document is not parsed or checked here.
 *
 * @param url - The caller decides which URLs are acceptable; this fetches any.
 * @param fetchImpl - What sends the request, e.g. one that refuses private addresses.
 */
export async function fetchMetadata(
	url: string,
	fetchImpl: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<{ xml: string; headers: Headers }> {
	// Redirects are not followed: "manual" returns the 3xx, which fails the status check below.
	// (workerd rejects redirect: "error" outright; found by the live test, D-026.)
	const res = await fetchImpl(url, {
		redirect: "manual",
		headers: {
			accept:
				"application/samlmetadata+xml, application/xml;q=0.9, text/xml;q=0.8",
		},
		signal: AbortSignal.timeout(METADATA_FETCH_TIMEOUT_MS),
	});
	if (res.status !== 200) {
		// Nobody reads the body; an unread one can hold its connection open.
		await res.body?.cancel().catch(() => {});
		throw new Error(
			res.status >= 300 && res.status < 400
				? `HTTP ${res.status} redirect (not followed)`
				: `HTTP ${res.status}`,
		);
	}
	const declared = Number(res.headers.get("content-length") ?? 0);
	if (declared > MAX_METADATA_BYTES)
		throw new Error(`larger than ${MAX_METADATA_BYTES} bytes`);
	return {
		xml: await readLimited(res, MAX_METADATA_BYTES),
		headers: res.headers,
	};
}
