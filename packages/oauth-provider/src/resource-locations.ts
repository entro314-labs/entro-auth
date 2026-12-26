import { isLoopbackIP } from "@entro-auth/core/utils/host";

// An absolute http(s) URL as written, without userinfo or fragment: the URL
// parser would drop, move, or repair what this leaves out.
const HTTP_URL = /^https?:\/\/([^/?#@\\]+)((?:\/[^?#]*)?)(?:\?[^#]*)?$/i;
const DEFAULT_PORTS: Record<string, string> = {
	"http:": ":80",
	"https:": ":443",
};
// Characters the URL parser removes or rewrites.
const REWRITTEN = /[\s\p{Cc}\\]/u;

/** Whether a path has a `.` or `..` segment, encoded or not. */
function hasDotSegment(path: string): boolean {
	let decoded: string;
	try {
		decoded = decodeURIComponent(path);
	} catch {
		// Malformed encoding is read differently by different servers.
		return true;
	}
	return decoded
		.split(/[\\/]/)
		.some((segment) => segment === "." || segment === "..");
}

/**
 * Parses a URL that every reader understands alike, or returns `undefined`.
 * It must use https, or http on a loopback host as redirect URIs may.
 */
function parseUnambiguousUrl(value: string): URL | undefined {
	const [, authority, path] = HTTP_URL.exec(value) ?? [];
	if (
		authority === undefined ||
		path === undefined ||
		REWRITTEN.test(value) ||
		hasDotSegment(path) ||
		!URL.canParse(value)
	) {
		return undefined;
	}
	const url = new URL(value);
	// The parser also decodes and maps hosts, such as `%2e` or a full-width dot
	// to `.`. Only letter case and the default port may differ.
	const host = authority.toLowerCase();
	if (host !== url.host && host !== url.host + DEFAULT_PORTS[url.protocol]) {
		return undefined;
	}
	const isLoopback = isLoopbackIP(url.hostname) || url.hostname === "localhost";
	return url.protocol === "https:" || isLoopback ? url : undefined;
}

/**
 * Whether `location` is the resource or lies under it: the same scheme, host
 * and port, and the resource's path followed by the end or a `/`. A resource
 * identifier with a query covers only itself.
 */
function covers(resource: URL, location: URL): boolean {
	if (resource.search) return resource.href === location.href;
	const directory = resource.pathname.endsWith("/")
		? resource.pathname
		: `${resource.pathname}/`;
	return (
		resource.origin === location.origin &&
		(location.pathname === resource.pathname ||
			location.pathname.startsWith(directory))
	);
}

/**
 * The resource identifier an RFC 9396 `locations` entry belongs to: the most
 * specific one that equals the location or that the location lies under.
 * `undefined` when there is none, or when the location is not an unambiguous
 * https URL.
 */
export function findCoveringResource(
	location: string,
	identifiers: readonly string[],
): string | undefined {
	const target = parseUnambiguousUrl(location);
	if (!target) return undefined;
	let found: { identifier: string; length: number } | undefined;
	for (const identifier of identifiers) {
		const resource = parseUnambiguousUrl(identifier);
		if (!resource || !covers(resource, target)) continue;
		const { length } = resource.href;
		if (!found || length > found.length) found = { identifier, length };
	}
	return found?.identifier;
}
