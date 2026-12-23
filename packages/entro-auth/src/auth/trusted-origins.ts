import { isAllowedIPv4Host } from "../utils/ipv4-pattern";
import { getHost, getOrigin, getProtocol } from "../utils/url";
import { wildcardMatch } from "../utils/wildcard";

// oxlint-disable-next-line no-control-regex -- matches control characters in order to reject them
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f-\u009f]/;
const RELATIVE_URL_PARSER_ORIGIN = "https://entro-auth.invalid";
const ENCODED_PATH_SEPARATOR_PATTERN = /%2[fF]|%5[cC]/;
/**
 * Resolves `.` and `..` segments in a path after percent-decoding so a
 * path-pinned pattern cannot be bypassed with traversal: e.g.
 * `myapp://host/cb/../evil` must not satisfy pattern `myapp://host/cb`.
 * Returns "" for an empty or root path.
 */
const normalizePath = (path: string): string => {
	let decoded = path;
	try {
		decoded = decodeURIComponent(path);
	} catch {
		// Not valid percent-encoding; fall back to the raw path.
	}
	const segments: string[] = [];
	for (const segment of decoded.split("/")) {
		if (segment === "..") {
			segments.pop();
		} else if (segment !== "." && segment !== "") {
			segments.push(segment);
		}
	}
	return segments.length > 0 ? `/${segments.join("/")}` : "";
};

/**
 * Splits a custom-scheme origin into its scheme, authority and path using
 * plain string operations.
 *
 * `new URL()` is deliberately avoided here: its parsing of non-special schemes
 * (e.g. `myapp://`, `exp://`) is not consistent across the runtimes Entro Auth
 * targets (Node, Bun, Deno, Cloudflare Workers), and the result of an origin
 * check must not depend on which engine extracts the authority.
 *
 * Scheme and authority are lower-cased (matching how a URL canonicalizes its
 * host); the path is percent-decoded and resolved so traversal cannot bypass
 * a path-pinned pattern.
 */
const parseCustomSchemeOrigin = (value: string, wildcardPattern = false) => {
	if (CONTROL_CHARACTER_PATTERN.test(value)) {
		return null;
	}

	const schemeEnd = value.indexOf(":");
	if (schemeEnd <= 0) {
		return null;
	}
	const scheme = value.slice(0, schemeEnd).toLowerCase();
	let rest = value.slice(schemeEnd + 1);
	let authority = "";
	if (rest.startsWith("//")) {
		rest = rest.slice(2);
		// In a pattern, "?" is a wildcard rather than a query delimiter.
		const authorityEnd = rest.search(wildcardPattern ? /[/#]/ : /[/?#]/);
		if (authorityEnd === -1) {
			authority = rest;
			rest = "";
		} else {
			authority = rest.slice(0, authorityEnd);
			rest = rest.slice(authorityEnd);
		}
	}
	const pathEnd = rest.search(wildcardPattern ? /#/ : /[?#]/);
	const path = normalizePath(pathEnd === -1 ? rest : rest.slice(0, pathEnd));
	return { scheme, authority: authority.toLowerCase(), path };
};
/**
 * Validates root-relative redirects against ambiguous browser and router parsing.
 *
 * @see https://www.rfc-editor.org/rfc/rfc3986.html#section-4.2
 * @see https://url.spec.whatwg.org/#concept-basic-url-parser
 */
const isSafeRelativeURL = (value: string): boolean => {
	if (
		!value.startsWith("/") ||
		value.startsWith("//") ||
		value.includes("\\") ||
		CONTROL_CHARACTER_PATTERN.test(value)
	) {
		return false;
	}

	const pathEnd = value.search(/[?#]/);
	const path = pathEnd === -1 ? value : value.slice(0, pathEnd);
	if (ENCODED_PATH_SEPARATOR_PATTERN.test(path)) {
		return false;
	}

	try {
		// Recheck authority after web-platform URL normalization. It also removes
		// dot segments: `/..//host/` becomes the path `//host/`, which names
		// another origin once it is sent back as a relative URL.
		const normalized = new URL(value, RELATIVE_URL_PARSER_ORIGIN);
		return (
			normalized.origin === RELATIVE_URL_PARSER_ORIGIN &&
			!normalized.pathname.startsWith("//")
		);
	} catch {
		return false;
	}
};

const isWellFormedText = (value: string): boolean => {
	try {
		encodeURIComponent(value);
		return true;
	} catch {
		return false;
	}
};

/**
 * Matches the given url against an origin or origin pattern
 * See "options.trustedOrigins" for details of supported patterns
 *
 * @param url The url to test
 * @param pattern The origin pattern
 * @param [settings] Specify supported pattern matching settings
 * @returns {boolean} true if the URL matches the origin pattern, false otherwise.
 */
export const matchesOriginPattern = (
	url: string,
	pattern: string,
	settings?: { allowRelativePaths: boolean },
): boolean => {
	// Half of a surrogate pair cannot be percent-encoded, so such a string can
	// never be sent back in a URL. Refused here, a callback address is turned
	// down before a route looks anything up, the same way for every account.
	if (!isWellFormedText(url)) {
		return false;
	}
	if (url.startsWith("/")) {
		return settings?.allowRelativePaths === true && isSafeRelativeURL(url);
	}

	// Check if pattern contains wildcard characters (*, **, or ?)
	const hasWildcard = pattern.includes("*") || pattern.includes("?");
	if (hasWildcard && !pattern.includes("://")) {
		const host = getHost(url);
		if (!host) {
			return false;
		}
		// For host-only wildcards, match just the host. A path in the pattern
		// is not part of a host, so it is left out.
		const patternHost = pattern.split("/")[0] ?? "";
		return (
			wildcardMatch(patternHost)(host) && isAllowedIPv4Host(patternHost, host)
		);
	}
	const protocol = getProtocol(url);
	if (protocol === "http:" || protocol === "https:" || !protocol) {
		if (!hasWildcard) {
			return pattern === getOrigin(url);
		}
		// An origin is a scheme and an authority, so those are what a wildcard
		// pattern is matched against, one at a time. A path in the pattern is
		// left out: matched against the whole origin, `https://example.com/**`
		// also stood for `https://example.com.other.test`. A URL without an
		// origin is never matched as a raw string.
		const origin = getOrigin(url);
		if (origin === null) {
			return false;
		}
		const patternSchemeEnd = pattern.indexOf("://");
		const patternAuthority =
			pattern.slice(patternSchemeEnd + 3).split("/")[0] ?? "";
		const originSchemeEnd = origin.indexOf("://");
		const authority = origin.slice(originSchemeEnd + 3);
		return (
			wildcardMatch(pattern.slice(0, patternSchemeEnd))(
				origin.slice(0, originSchemeEnd),
			) &&
			wildcardMatch(patternAuthority)(authority) &&
			isAllowedIPv4Host(patternAuthority, authority)
		);
	}
	// Custom schemes (e.g. myapp://, exp://). A pattern matches by scheme and,
	// when it pins a host, by exact authority, so "myapp://callback" is not
	// satisfied by "myapp://callback.attacker.tld". A host-less pattern
	// ("myapp://", "exp://", "myapp:/") trusts every host of the scheme, since
	// for custom schemes the OS-registered scheme is the trust boundary.
	const parsed = parseCustomSchemeOrigin(url);
	const parsedPattern = parseCustomSchemeOrigin(pattern, hasWildcard);
	if (!parsed || !parsedPattern || parsed.scheme !== parsedPattern.scheme) {
		return false;
	}
	if (hasWildcard) {
		// Userinfo is never part of an app origin. A wildcard must not reach
		// past it to match the real host.
		if (parsed.authority.includes("@")) {
			return false;
		}
		if (
			parsedPattern.authority &&
			!(
				wildcardMatch(parsedPattern.authority)(parsed.authority) &&
				isAllowedIPv4Host(parsedPattern.authority, parsed.authority)
			)
		) {
			return false;
		}
		return (
			!parsedPattern.path ||
			wildcardMatch(parsedPattern.path)(parsed.path || "/")
		);
	}
	if (parsedPattern.authority && parsed.authority !== parsedPattern.authority) {
		return false;
	}
	// A pattern without a path trusts every path; otherwise the url path must
	// equal the pattern path or be nested beneath it.
	if (!parsedPattern.path) {
		return true;
	}
	return (
		parsed.path === parsedPattern.path ||
		parsed.path.startsWith(`${parsedPattern.path}/`)
	);
};
