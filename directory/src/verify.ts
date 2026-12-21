import type { CapabilitySummary } from "./document";
import {
	capabilitySummaries,
	cleanText,
	jwkThumbprints,
	validateDocument,
} from "./document";
import type { FetchFn, FetchLimits } from "./fetch";
import { fetchJson } from "./fetch";
import type { VerifiedListing } from "./store";

/**
 * Where an origin's discovery document is read from: the protocol's
 * origin-level path, and nowhere else. A path under the origin such as
 * `/api/auth/...` can belong to someone other than the origin's owner on a
 * shared host (a storage bucket named `api`), so it cannot speak for the
 * whole origin.
 */
const DISCOVERY_PATH = "/.well-known/agent-configuration";

/** The robots token the opt-out may be scoped to. */
const ROBOT_NAME = "entro-auth-directory";

const SCOPE_FREE_DIRECTIVES =
	/^(max-snippet|max-image-preview|max-video-preview|unavailable_after)\s*:/;

/**
 * Whether a response opts its origin out of the directory: an
 * `X-Robots-Tag` header with `noindex` or `none`, unscoped or scoped to
 * `entro-auth-directory` (`X-Robots-Tag: entro-auth-directory: noindex`).
 * This is the header's existing meaning ("do not list this in an index"),
 * so the protocol needs no new field.
 *
 * A robot scope (`googlebot: nofollow`) applies to its own directive only.
 * Several header lines reach a Worker joined with ", ", so a scope cannot
 * be told apart from a separate line that follows it; reading each
 * directive on its own means a later unscoped `noindex` is always honored.
 * The cost is that `googlebot: nofollow, noindex` also opts out of the
 * directory, which errs on the side of the owner's wish not to be listed.
 */
function optedOut(headers: Headers): boolean {
	const value = headers.get("x-robots-tag");
	if (!value) return false;
	for (const raw of value.split(",")) {
		let directive = raw.trim().toLowerCase();
		let scope: string | null = null;
		const colon = directive.indexOf(":");
		if (colon !== -1 && !SCOPE_FREE_DIRECTIVES.test(directive)) {
			scope = directive.slice(0, colon).trim();
			directive = directive.slice(colon + 1).trim();
		}
		if (
			(directive === "noindex" || directive === "none") &&
			(scope === null || scope === ROBOT_NAME)
		) {
			return true;
		}
	}
	return false;
}

/** Error messages carry origin-supplied text (headers, exception messages, URLs). */
const MAX_ERROR = 500;

function failed(message: string): Verification {
	return { kind: "failed", message: cleanText(message, MAX_ERROR) };
}

export type Verification =
	| { kind: "verified"; listing: VerifiedListing }
	| { kind: "opted_out"; discoveryUrl: string }
	| { kind: "failed"; message: string };

/**
 * Reads and checks an origin's discovery document, its JWK Set when it names
 * one, and the first page of its public capability list.
 *
 * Verified means: at this moment, `origin` served over https a discovery
 * document whose `issuer` is on `origin`, whose endpoints are on its host or
 * subdomains, and whose `jwks_uri`, if any, served public keys only. The
 * capability list is optional: when it cannot be read, the listing has no
 * capabilities to search.
 */
export async function verifyOrigin(
	origin: string,
	options: { fetch: FetchFn; limits: FetchLimits },
): Promise<Verification> {
	// One deadline for the whole check, whatever each request takes.
	const deadline = new AbortController();
	const timer = setTimeout(() => deadline.abort(), options.limits.totalMs);
	const fetchOptions = { ...options, deadline: deadline.signal };
	try {
		const discoveryUrl = `${origin}${DISCOVERY_PATH}`;
		const fetched = await fetchJson(new URL(discoveryUrl), fetchOptions);
		if (!fetched.ok) {
			return failed(
				fetched.reason === "status" ||
					fetched.reason === "redirect" ||
					fetched.reason === "content_type"
					? `No discovery document found. ${discoveryUrl}: ${fetched.message}`
					: `${discoveryUrl}: ${fetched.message}`,
			);
		}
		if (optedOut(fetched.headers)) return { kind: "opted_out", discoveryUrl };

		const checked = validateDocument(fetched.json, origin);
		if (!checked.ok) {
			return failed(`${discoveryUrl}: ${checked.message}`);
		}
		const provider = checked.value;

		let thumbprints: string[] = [];
		if (provider.jwks_uri !== undefined) {
			const jwks = await fetchJson(new URL(provider.jwks_uri), fetchOptions);
			if (!jwks.ok) {
				return failed(`${provider.jwks_uri}: ${jwks.message}`);
			}
			const keys = await jwkThumbprints(jwks.json);
			if (!keys.ok) {
				return failed(`${provider.jwks_uri}: ${keys.message}`);
			}
			thumbprints = keys.value;
		}

		// Best effort, within what is left of the deadline.
		let capabilities: CapabilitySummary[] = [];
		const capabilitiesUrl = provider.endpoints.capabilities;
		if (capabilitiesUrl !== undefined) {
			const list = await fetchJson(new URL(capabilitiesUrl), fetchOptions);
			if (list.ok) capabilities = capabilitySummaries(list.json);
		}

		return {
			kind: "verified",
			listing: {
				host: new URL(origin).hostname,
				origin,
				discoveryUrl,
				provider,
				jwkThumbprints: thumbprints,
				capabilities,
			},
		};
	} finally {
		clearTimeout(timer);
	}
}
