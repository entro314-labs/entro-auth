import type { CapabilitySummary } from "./document";
import {
	capabilitySummaries,
	jwkThumbprints,
	validateDocument,
} from "./document";
import type { FetchFailure, FetchFn, FetchLimits } from "./fetch";
import { fetchJson } from "./fetch";
import type { VerifiedListing } from "./store";

/**
 * Where an origin's discovery document is read from, in order. The first is
 * the protocol's origin-level path. The second is where an Entro Auth server
 * with `agentAuth()` answers without any route added by the app (its default
 * `basePath` is `/api/auth`); it is tried only when the first serves nothing.
 * Either way the document's `issuer` must be on the submitted origin.
 */
const DISCOVERY_PATHS = [
	"/.well-known/agent-configuration",
	"/api/auth/agent-configuration",
] as const;

/** Outcomes that mean "no document is served at this path". */
const ABSENT = new Set<FetchFailure>(["status", "redirect", "content_type"]);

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
 */
function optedOut(headers: Headers): boolean {
	const value = headers.get("x-robots-tag");
	if (!value) return false;
	let scope: string | null = null;
	for (const raw of value.split(",")) {
		let directive = raw.trim().toLowerCase();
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
	options: { fetch: FetchFn; limits: FetchLimits; directoryHost: string },
): Promise<Verification> {
	const absent: string[] = [];
	for (const path of DISCOVERY_PATHS) {
		const discoveryUrl = `${origin}${path}`;
		const fetched = await fetchJson(new URL(discoveryUrl), options);
		if (!fetched.ok) {
			if (ABSENT.has(fetched.reason)) {
				absent.push(`${discoveryUrl}: ${fetched.message}`);
				continue;
			}
			return { kind: "failed", message: `${discoveryUrl}: ${fetched.message}` };
		}
		if (optedOut(fetched.headers)) return { kind: "opted_out", discoveryUrl };

		const checked = validateDocument(fetched.json, origin);
		if (!checked.ok) {
			return { kind: "failed", message: `${discoveryUrl}: ${checked.message}` };
		}
		const provider = checked.value;

		let thumbprints: string[] = [];
		if (provider.jwks_uri !== undefined) {
			const jwks = await fetchJson(new URL(provider.jwks_uri), options);
			if (!jwks.ok) {
				return {
					kind: "failed",
					message: `${provider.jwks_uri}: ${jwks.message}`,
				};
			}
			const keys = await jwkThumbprints(jwks.json);
			if (!keys.ok) {
				return {
					kind: "failed",
					message: `${provider.jwks_uri}: ${keys.message}`,
				};
			}
			thumbprints = keys.value;
		}

		let capabilities: CapabilitySummary[] = [];
		const capabilitiesUrl = provider.endpoints.capabilities;
		if (capabilitiesUrl !== undefined) {
			const list = await fetchJson(new URL(capabilitiesUrl), options);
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
	}
	return {
		kind: "failed",
		message: `No discovery document found. ${absent.join(" ")}`,
	};
}
