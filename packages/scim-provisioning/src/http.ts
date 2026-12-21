/**
 * A fetch function: the global one, or your own (a proxy's, a test's). Narrower than
 * `typeof fetch`, whose Bun declaration adds members a plain function does not have.
 */
export type FetchLike = (
	input: RequestInfo | URL,
	init?: RequestInit,
) => Promise<Response>;

/** The most of a response body that is read from a target: 1 MiB. */
export const MAX_RESPONSE_BYTES = 1024 * 1024;

/**
 * The most of a list's body that is read (a page of users, a group's members): 16 MiB. A page of
 * 1,000 SCIM users, 500 Google users or a large group's members can pass 1 MiB.
 * @internal
 */
export const MAX_LIST_RESPONSE_BYTES = 16 * 1024 * 1024;

/** How much of the answer to this request is read: a list's cap for a GET with a query, else the 1 MiB one. */
export const responseCap = (method: string, path: string) =>
	method === "GET" && path.includes("?")
		? MAX_LIST_RESPONSE_BYTES
		: MAX_RESPONSE_BYTES;

/** Says, in an error, that a target's answer was too large to read. */
export const tooLarge = (max: number) =>
	`the response is larger than ${max} bytes, so it wasn't read`;

/**
 * A response's body as text, read a chunk at a time and given up on past `max` bytes: null then,
 * with the rest of the body cancelled. A target (or whatever answers for it) can't make the server
 * hold an endless body in memory.
 */
export async function readLimited(
	res: Response,
	max = MAX_RESPONSE_BYTES,
): Promise<string | null> {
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
			return null;
		}
		chunks.push(value);
	}
	const all = new Uint8Array(total);
	let at = 0;
	for (const chunk of chunks) {
		all.set(chunk, at);
		at += chunk.byteLength;
	}
	return new TextDecoder().decode(all);
}

/**
 * C0 and C1 control characters, the Unicode line and paragraph separators, and the bidirectional
 * controls: ALM (U+061C), LRM and RLM (U+200E, U+200F), the embeddings and overrides (U+202A to
 * U+202E) and the isolates (U+2066 to U+2069).
 */
const UNSAFE =
	// oxlint-disable-next-line no-control-regex -- matching control characters is the point
	/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;

/**
 * Text that came from a target (an error's detail, a redirect's `Location`), made safe to log and
 * store: control characters, line and paragraph separators and bidirectional controls removed, so
 * it can't start a forged log line, move a terminal's cursor or reorder what's shown around it,
 * then cut to `max` characters (code points: a character outside the BMP is never split in two).
 */
export function targetText(text: string, max: number): string {
	let out = "";
	let n = 0;
	for (const c of text.replace(UNSAFE, "")) {
		if (n++ >= max) break;
		out += c;
	}
	return out;
}
