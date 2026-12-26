import type { AuthContext } from "@entro-auth/core";
import { isLoopbackIP } from "@entro-auth/core/utils/host";

// An http(s) URL in printable ASCII without userinfo, fragment or backslash.
const HTTP_URL = /^https?:\/\/([^/?#@\\]+)((?:\/[^?#\\]*)?)(?:\?[^#\\]*)?$/i;
const PRINTABLE_ASCII = /^[\x21-\x7e]+$/;
const DEFAULT_PORTS: Record<string, string> = {
	"http:": ":80",
	"https:": ":443",
};

// RFC 3986 §3.3 without `;`, which some servers cut a segment at. No segment
// is empty; one `/` may end the path.
const PATH = /^(?:\/(?:[\w.~!$&'()*+,=:@-]|%[\da-f]{2})+)*\/?$/i;
// Encoded characters that servers disagree on: the unreserved ones, which have
// a plain spelling (RFC 3986 §2.3), delimiters (`#`, `/`, `;`, `?`, `\`),
// control characters, and a percent sign that starts another encoding.
const AMBIGUOUS_ENCODING =
	/%(?:2d|2e|3[\dbf]|4[1-9a-f]|5[0-9af]|6[1-9a-f]|7[0-9aef]|23|2f|5c|[01][\da-f]|25[\da-f]{2})/i;

/**
 * Whether a server could read a path's segments as others than written. Some
 * drop the dots and spaces a segment ends in, resolve `.` and `..`, or do so
 * after replacing similar characters, such as a full-width dot. Bytes that are no valid
 * UTF-8 can be read as a delimiter, such as `%c0%af` as `/`.
 */
function hasUnstableSegment(path: string): boolean {
	try {
		return decodeURIComponent(path)
			.normalize("NFKC")
			.split(/[\\/]/)
			.some((segment) => /[.\s]$/.test(segment));
	} catch {
		return true;
	}
}

interface CanonicalUrl {
	origin: string;
	path: string;
	search: string;
}

/**
 * Reads a URL in its canonical form, or returns `undefined` for one that has a
 * second reading: two servers must not disagree on what it names. It must use
 * https, or http on a loopback host as redirect URIs may.
 */
function parseCanonicalUrl(value: string): CanonicalUrl | undefined {
	const [, authority, path] = HTTP_URL.exec(value) ?? [];
	if (
		authority === undefined ||
		path === undefined ||
		!PRINTABLE_ASCII.test(value) ||
		!PATH.test(path) ||
		AMBIGUOUS_ENCODING.test(path) ||
		hasUnstableSegment(path) ||
		!URL.canParse(value)
	) {
		return undefined;
	}
	const url = new URL(value);
	// The parser also decodes and repairs hosts, such as `%2e` to `.`. Only
	// letter case and the default port may differ.
	const host = authority.toLowerCase();
	if (host !== url.host && host !== url.host + DEFAULT_PORTS[url.protocol]) {
		return undefined;
	}
	const isLoopback = isLoopbackIP(url.hostname) || url.hostname === "localhost";
	if (url.protocol !== "https:" && !isLoopback) return undefined;
	return {
		origin: url.origin,
		path: (path || "/").replace(/%../g, (encoded) => encoded.toUpperCase()),
		search: url.search,
	};
}

/**
 * Whether `location` is the resource or lies under it: the same scheme, host
 * and port, and the resource's path followed by the end or a `/`. A resource
 * identifier with a query covers only itself.
 */
function covers(resource: CanonicalUrl, location: CanonicalUrl): boolean {
	if (resource.origin !== location.origin) return false;
	if (resource.search) {
		return (
			resource.path === location.path && resource.search === location.search
		);
	}
	const directory = resource.path.endsWith("/")
		? resource.path
		: `${resource.path}/`;
	return location.path === resource.path || location.path.startsWith(directory);
}

/**
 * The segments of a path as the most lenient server could read them: decoded
 * twice, without path parameters, trailing dots and spaces, and empty segments,
 * in one letter case and one form of each Unicode character.
 */
function looseSegments(path: string): string[] {
	let decoded = path;
	for (let round = 0; round < 2; round++) {
		try {
			decoded = decodeURIComponent(decoded);
		} catch {
			// Not an encoding any more: compared as it is.
			break;
		}
	}
	return decoded
		.normalize("NFKC")
		.toLowerCase()
		.split(/[\\/]/)
		.map((segment) => segment.replace(/;.*/s, "").replace(/[.\s]+$/, ""))
		.filter(Boolean);
}

/**
 * Pairs of identifiers that differ only by a trailing slash, letter case, a
 * query on one of them, or an encoding. {@link findCoveringResource} refuses a
 * location it cannot tell apart between them.
 *
 * @internal
 */
export function findConfusableResources(
	identifiers: readonly string[],
): [string, string][] {
	const places = new Map<string, { identifier: string; search: string }[]>();
	const pairs: [string, string][] = [];
	for (const identifier of identifiers) {
		if (!URL.canParse(identifier)) continue;
		const { origin, protocol, pathname, search } = new URL(identifier);
		if (!Object.hasOwn(DEFAULT_PORTS, protocol)) continue;
		const place = `${origin}/${looseSegments(pathname).join("/")}`;
		const others = places.get(place) ?? [];
		const other = others.find(
			(entry) => !entry.search || !search || entry.search === search,
		);
		if (other) pairs.push([other.identifier, identifier]);
		places.set(place, [...others, { identifier, search }]);
	}
	return pairs;
}

const warnedPairs = new WeakMap<object, Set<string>>();

/**
 * Logs each pair of confusable resources once per `owner`, the options object
 * they are read for. `source` names where the identifiers come from.
 */
export function warnConfusableResources(
	logger: Pick<AuthContext["logger"], "warn">,
	owner: object,
	source: string,
	identifiers: readonly string[],
) {
	const warned = warnedPairs.get(owner) ?? new Set<string>();
	warnedPairs.set(owner, warned);
	for (const pair of findConfusableResources(identifiers)) {
		// Sorted, as rows can come in another order on the next read.
		const names = pair
			.sort()
			.map((identifier) => `"${identifier}"`)
			.join(" and ");
		if (warned.has(names)) continue;
		warned.add(names);
		logger.warn(
			`${source}: the resources ${names} differ only by a trailing slash, letter case or query. authorization_details locations under them that could belong to either are refused until one is removed.`,
		);
	}
}

/**
 * The resource an RFC 9396 `locations` entry belongs to: the most specific of
 * `registered` that equals the location or that the location lies under.
 *
 * Pass every registered resource, not only those a request may use: a place
 * under a nested resource must be held to that resource's rules, never to its
 * parent's. For the same reason the answer is `undefined`, which refuses the
 * location, when it is not a canonical https URL, or when a resource at least
 * as specific matches only loosely: by letter case, a trailing slash, a query,
 * or an identifier that has no canonical form itself.
 */
export function findCoveringResource(
	location: string,
	registered: readonly string[],
): string | undefined {
	const target = parseCanonicalUrl(location);
	if (!target) return undefined;
	if (registered.includes(location)) return location;
	const segments = looseSegments(target.path);
	let best: { identifier?: string; depth: number; path: string } | undefined;
	for (const identifier of registered) {
		if (!URL.canParse(identifier)) continue;
		const { origin, pathname, search } = new URL(identifier);
		if (origin !== target.origin || (search && !target.search)) continue;
		const loose = looseSegments(pathname);
		if (!loose.every((segment, index) => segment === segments[index])) continue;
		const resource = parseCanonicalUrl(identifier);
		const matches = resource !== undefined && covers(resource, target);
		const candidate = {
			identifier: matches ? identifier : undefined,
			depth: loose.length,
			path: resource?.path ?? "",
		};
		if (!best || candidate.depth > best.depth) {
			best = candidate;
		} else if (candidate.depth === best.depth) {
			// Two resources for one place: `/v1/` is more specific than `/v1`, and
			// between any others there is no telling.
			if (!best.identifier || !matches || candidate.path === best.path) {
				best = { ...best, identifier: undefined };
			} else if (candidate.path.length > best.path.length) {
				best = candidate;
			}
		}
	}
	return best?.identifier;
}
