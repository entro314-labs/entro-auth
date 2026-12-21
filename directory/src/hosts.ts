import { parse } from "tldts";

/** The Public Suffix List with its private section: `github.io` and `pages.dev` count as suffixes. */
const PSL = { allowPrivateDomains: true } as const;

/**
 * Top-level names reserved for special use (RFC 6761, RFC 6762, RFC 7686,
 * RFC 9476, ICANN's `.internal`). Most of them are not in the Public Suffix
 * List and are refused as unknown suffixes anyway; `onion` and `arpa` are
 * in it, so the list is checked first.
 */
const RESERVED_NAMES = new Set([
	"alt",
	"arpa",
	"example",
	"internal",
	"invalid",
	"local",
	"localhost",
	"onion",
	"test",
]);

/**
 * Why the directory will not fetch from or list a hostname, or `null` when
 * it is a public DNS name under a known public suffix.
 *
 * `hostname` must come from a parsed `URL`: the WHATWG parser lowercases it,
 * converts it to punycode and rewrites every IPv4 spelling (`2130706433`,
 * `0x7f.1`) to dotted decimal, so the checks below see one form.
 */
export function refuseHost(
	hostname: string,
	directoryHost: string,
): string | null {
	if (hostname.length === 0 || hostname.length > 253) {
		return "The hostname is empty or too long.";
	}
	if (hostname.startsWith("[") || /^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
		return "IP addresses cannot be listed; use a DNS name.";
	}
	if (hostname.endsWith(".")) {
		return "The hostname must not end with a dot.";
	}
	const labels = hostname.split(".");
	if (labels.length < 2) {
		return "Single-label hostnames cannot be listed.";
	}
	if (RESERVED_NAMES.has(labels.at(-1) ?? "")) {
		return "Hostnames under a special-use name (.local, .internal, .test, .onion and similar) cannot be listed.";
	}
	if (hostname === directoryHost || hostname.endsWith(`.${directoryHost}`)) {
		return "The directory does not list itself.";
	}
	const parsed = parse(hostname, PSL);
	if (parsed.isIp) {
		return "IP addresses cannot be listed; use a DNS name.";
	}
	if (!parsed.isIcann && !parsed.isPrivate) {
		return "The hostname is not under a known public suffix.";
	}
	if (parsed.domain === null) {
		return "A public suffix (such as github.io or co.uk) cannot be listed itself.";
	}
	return null;
}

/**
 * The hostname an intent names, derived like the agent SDK's
 * `extractHostname` (`packages/agent/src/discovery.ts`), which `lookupByUrl`
 * sends to the directory and compares issuers against: lowercased, `www.`
 * dropped. One difference: only a leading `http://` or `https://` is read as
 * a scheme. The SDK reads any input starting with `http` as a URL, so a
 * hostname such as `http-gateway.example.com` would fail to parse and slip
 * past the host rules into text search.
 */
export function queryHostname(input: string): string | null {
	try {
		const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
		return new URL(normalized).hostname.replace(/^www\./, "");
	} catch {
		return null;
	}
}

/**
 * Whether the SDK's `lookupByUrl` would accept a listing on `listingHost` as
 * the provider for `queried`: equal, either one a suffix of the other at a
 * label boundary. Knows nothing of public suffixes.
 */
export function sdkWouldAccept(listingHost: string, queried: string): boolean {
	const host = listingHost.replace(/^www\./, "");
	return (
		host === queried ||
		host.endsWith(`.${queried}`) ||
		queried.endsWith(`.${host}`)
	);
}

/**
 * The directory's own rule for answering a hostname query: the listing's host
 * equals the queried host, or is a subdomain of it inside the same registrable
 * domain, and the queried host is not a public suffix.
 *
 * So `pages.dev` matches nothing (it is a public suffix), `example.com`
 * matches `api.example.com`, and `amazonaws.com` does not match
 * `bucket.s3.amazonaws.com` (whose registrable domain is the bucket's own).
 * A parent is never returned for a child: `example.com` is not an answer for
 * `api.example.com`.
 */
export function hostMatch(
	listingHost: string,
	queried: string,
): "exact" | "subdomain" | null {
	const query = parse(queried, PSL);
	if (query.isIp || query.domain === null) return null;
	const host = listingHost.replace(/^www\./, "");
	if (host === queried) return "exact";
	if (
		host.endsWith(`.${queried}`) &&
		parse(host, PSL).domain === query.domain
	) {
		return "subdomain";
	}
	return null;
}
