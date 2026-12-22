/**
 * Checks an origin the way the agent directory reads it, and submits it to
 * the directory only when asked.
 *
 * The directory fetches only `https://<origin>/.well-known/agent-configuration`
 * and lists the origin when that document verifies. This runs the checks
 * that can be made from here; the directory also applies the Public Suffix
 * List, its name rules, the JWK Set at `jwks_uri`, and its rate limits and
 * caps, so passing here does not promise a listing.
 */

import { publicHostOf } from "@entro-auth/agent";

const WELL_KNOWN_PATH = "/.well-known/agent-configuration";
const TIMEOUT_MS = 10_000;
const MAX_DOCUMENT_BYTES = 256 * 1024;
const IDENTIFIER = /^[\w.+-]{1,32}$/;
/** Directives whose colon is part of their value, not a robot scope. */
const SCOPE_FREE_DIRECTIVES =
	/^(max-snippet|max-image-preview|max-video-preview|unavailable_after)\s*:/;

/** What `directory check` prints. */
export interface ListabilityReport {
	origin: string;
	document_url: string;
	ok: boolean;
	problems: string[];
	note: string;
	submitted?: SubmissionResult;
}

/** What the directory answered to a submission. */
export interface SubmissionResult {
	status: number | null;
	listed: boolean;
	host?: string;
	state?: string;
	error?: string;
	message?: string;
}

/** The part of `fetch` these checks use. */
export type FetchLike = (
	input: string,
	init?: RequestInit,
) => Promise<Response>;

const NOTE =
	"Checks made here are a subset of the directory's: it also applies the Public Suffix List, its rules for names, the JWK Set at jwks_uri, and its rate limits. A listing proves only that the origin served this document; names are self-declared.";

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The origin as the directory takes it, or why it will not fetch it. */
function originOf(input: string): { origin: string } | { problem: string } {
	const trimmed = input.trim();
	if (/^http:\/\//i.test(trimmed)) {
		return { problem: "The directory fetches https origins only." };
	}
	// The host rule the SDK applies to directory listings.
	const host = publicHostOf(trimmed);
	if (!host) {
		return {
			problem: `${input} is not an https origin on a public DNS name, with no credentials and the default port, that the directory would fetch.`,
		};
	}
	return { origin: `https://${host}` };
}

/** Whether `url` is an https URL on `host` or a subdomain, as endpoints must be. */
function urlProblem(name: string, value: unknown, host: string): string | null {
	if (typeof value !== "string" || value.length > 256) {
		return `${name} must be an https URL of at most 256 characters.`;
	}
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return `${name} (${value}) is not a URL.`;
	}
	if (
		url.protocol !== "https:" ||
		url.username ||
		url.password ||
		url.port ||
		url.hash
	) {
		return `${name} (${value}) must be https, with no credentials, port or fragment.`;
	}
	if (url.hostname !== host && !url.hostname.endsWith(`.${host}`)) {
		return `${name} (${value}) must be on ${host} or a subdomain of it.`;
	}
	return null;
}

function identifiers(
	name: string,
	value: unknown,
	min: number,
	problems: string[],
): void {
	if (
		!Array.isArray(value) ||
		value.length < min ||
		value.length > 8 ||
		!value.every((item) => typeof item === "string" && IDENTIFIER.test(item))
	) {
		problems.push(
			`${name} must list ${min}–8 identifiers of at most 32 characters.`,
		);
	}
}

/**
 * The opt-out the directory honours: `X-Robots-Tag` with `noindex` or
 * `none`, unscoped or scoped to `entro-auth-directory`, each directive read
 * on its own as the directory reads it (a scope for another robot applies
 * to its own directive only).
 */
function optedOut(header: string | null): boolean {
	if (!header) return false;
	return header.split(",").some((raw) => {
		let directive = raw.trim().toLowerCase();
		let scope: string | null = null;
		const colon = directive.indexOf(":");
		if (colon !== -1 && !SCOPE_FREE_DIRECTIVES.test(directive)) {
			scope = directive.slice(0, colon).trim();
			directive = directive.slice(colon + 1).trim();
		}
		return (
			(directive === "noindex" || directive === "none") &&
			(scope === null || scope === "entro-auth-directory")
		);
	});
}

/** Reads a body as it arrives, abandoning it past `max` bytes (`null`). */
async function readCapped(
	res: Response,
	max = MAX_DOCUMENT_BYTES,
): Promise<string | null> {
	const length = Number(res.headers.get("content-length"));
	if (Number.isFinite(length) && length > max) return null;
	if (!res.body) return "";
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > max) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		return null;
	}
}

/** Checks `input` as the directory would read it. */
export async function checkListable(
	input: string,
	fetchFn: FetchLike,
): Promise<ListabilityReport> {
	const parsed = originOf(input);
	if ("problem" in parsed) {
		return {
			origin: input,
			document_url: "",
			ok: false,
			problems: [parsed.problem],
			note: NOTE,
		};
	}
	const { origin } = parsed;
	const documentUrl = `${origin}${WELL_KNOWN_PATH}`;
	const problems: string[] = [];
	const report = (): ListabilityReport => ({
		origin,
		document_url: documentUrl,
		ok: problems.length === 0,
		problems,
		note: NOTE,
	});

	let res: Response;
	try {
		res = await fetchFn(documentUrl, {
			headers: { accept: "application/json" },
			redirect: "manual",
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
	} catch (error) {
		problems.push(
			`${documentUrl} could not be fetched: ${error instanceof Error ? error.message : String(error)}`,
		);
		return report();
	}
	if (res.status !== 200) {
		problems.push(
			res.status >= 300 && res.status < 400
				? `${documentUrl} redirects; the directory follows no redirects.`
				: `${documentUrl} answered ${res.status}; the directory needs 200.`,
		);
		return report();
	}
	if (optedOut(res.headers.get("x-robots-tag"))) {
		problems.push(
			"The document is served with X-Robots-Tag noindex (or none): the directory treats that as a request not to be listed.",
		);
	}
	const type = res.headers.get("content-type") ?? "";
	if (!/^application\/([\w.+-]+\+)?json\b/i.test(type)) {
		problems.push(
			`The document's content type is ${type || "missing"}; the directory reads application/json only.`,
		);
		return report();
	}
	const text = await readCapped(res);
	if (text === null) {
		problems.push("The document is larger than 256 KiB.");
		return report();
	}
	let document: unknown;
	try {
		document = JSON.parse(text);
	} catch {
		problems.push("The document is not JSON.");
		return report();
	}
	if (!isRecord(document)) {
		problems.push("The document is not a JSON object.");
		return report();
	}

	if (
		typeof document.version !== "string" ||
		!IDENTIFIER.test(document.version)
	) {
		problems.push("version must be a short identifier.");
	}
	let issuerHost: string | null = null;
	try {
		const issuer = new URL(String(document.issuer));
		if (
			issuer.origin !== origin ||
			issuer.username ||
			issuer.password ||
			issuer.search ||
			issuer.hash
		) {
			problems.push(
				`issuer (${String(document.issuer)}) must be on ${origin}, with no credentials, query or fragment.`,
			);
		} else {
			issuerHost = issuer.hostname;
		}
	} catch {
		problems.push("issuer must be an https URL on the origin.");
	}
	const name = document.provider_name;
	if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
		problems.push("provider_name must be a name of 1–100 characters.");
	}
	if (
		document.description !== undefined &&
		(typeof document.description !== "string" ||
			document.description.length > 500)
	) {
		problems.push("description must be text of at most 500 characters.");
	}
	identifiers("algorithms", document.algorithms, 1, problems);
	identifiers("modes", document.modes, 1, problems);
	if (document.approval_methods !== undefined) {
		identifiers("approval_methods", document.approval_methods, 0, problems);
	}
	const host = issuerHost ?? new URL(origin).hostname;
	if (!isRecord(document.endpoints)) {
		problems.push("endpoints must be an object of 1–24 URLs.");
	} else {
		const entries = Object.entries(document.endpoints);
		if (entries.length < 1 || entries.length > 24) {
			problems.push("endpoints must name 1–24 URLs.");
		}
		for (const [key, value] of entries) {
			if (!/^[a-z][a-z0-9_]*$/.test(key)) {
				problems.push(`endpoints.${key} is not a snake_case name.`);
			}
			const problem = urlProblem(`endpoints.${key}`, value, host);
			if (problem) problems.push(problem);
		}
	}
	if (document.jwks_uri !== undefined) {
		const problem = urlProblem("jwks_uri", document.jwks_uri, host);
		if (problem) problems.push(problem);
	}
	return report();
}

/**
 * Whether `base` answers `GET /api/providers?limit=1` as an agent directory
 * does: 200, JSON, `{ providers: [...] }`, each with a `directory` record
 * naming its host.
 */
async function answersAsDirectory(
	base: URL,
	fetchFn: FetchLike,
): Promise<boolean> {
	try {
		const res = await fetchFn(
			new URL("/api/providers?limit=1", base).toString(),
			{
				headers: { accept: "application/json" },
				redirect: "manual",
				signal: AbortSignal.timeout(TIMEOUT_MS),
			},
		);
		const type = res.headers.get("content-type") ?? "";
		if (
			res.status !== 200 ||
			!/^application\/([\w.+-]+\+)?json\b/i.test(type)
		) {
			return false;
		}
		const text = await readCapped(res, 512 * 1024);
		if (text === null) return false;
		const body: unknown = JSON.parse(text);
		return (
			isRecord(body) &&
			Array.isArray(body.providers) &&
			body.providers.every(
				(provider) =>
					isRecord(provider) &&
					isRecord(provider.directory) &&
					typeof provider.directory.host === "string",
			)
		);
	} catch {
		return false;
	}
}

/**
 * Asks the directory to list `origin` (`POST /api/providers`) and reads its
 * answer. A success is reported only when the directory answers with a
 * listing for that origin's host; anything else is not a listing.
 */
export async function submitToDirectory(
	directoryUrl: string,
	origin: string,
	fetchFn: FetchLike,
): Promise<SubmissionResult> {
	const unavailable = (status: number | null): SubmissionResult => ({
		status,
		listed: false,
		message: `The directory at ${directoryUrl} did not answer as an agent directory.`,
	});
	let base: URL;
	try {
		base = new URL(directoryUrl);
	} catch {
		return unavailable(null);
	}
	if (
		base.protocol !== "https:" &&
		!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)
	) {
		return {
			status: null,
			listed: false,
			message: "The directory URL must be https.",
		};
	}
	// Nothing is sent until the host answers as an agent directory: its list
	// of recent listings, in the directory's own shape.
	if (!(await answersAsDirectory(base, fetchFn))) {
		return {
			status: null,
			listed: false,
			message: `${base.origin}: this host is not answering as an agent directory, so nothing was submitted.`,
		};
	}
	let res: Response;
	try {
		res = await fetchFn(new URL("/api/providers", base).toString(), {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json",
			},
			body: JSON.stringify({ url: origin }),
			redirect: "manual",
			signal: AbortSignal.timeout(30_000),
		});
	} catch {
		return unavailable(null);
	}
	const type = res.headers.get("content-type") ?? "";
	if (!/^application\/([\w.+-]+\+)?json\b/i.test(type))
		return unavailable(res.status);
	let body: unknown;
	try {
		body = await res.json();
	} catch {
		return unavailable(res.status);
	}
	if (!isRecord(body)) return unavailable(res.status);
	const host = new URL(origin).host;
	if (res.status === 200 || res.status === 201) {
		if (body.host !== host || typeof body.state !== "string") {
			return unavailable(res.status);
		}
		return { status: res.status, listed: true, host, state: body.state };
	}
	if (typeof body.error === "string") {
		return {
			status: res.status,
			listed: false,
			error: body.error,
			message: typeof body.message === "string" ? body.message : undefined,
		};
	}
	return unavailable(res.status);
}
