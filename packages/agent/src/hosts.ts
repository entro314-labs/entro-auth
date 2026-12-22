/**
 * Host and URL rules the SDK and the agent CLI share: which hosts a
 * directory may list, which origins the SDK fetches, and where it may send
 * credentials or arguments.
 */

/** Hosts that are this machine: allowed for local development only, never listed. */
export function isLoopbackHostname(hostname: string): boolean {
	return (
		hostname === "localhost" ||
		hostname.endsWith(".localhost") ||
		hostname === "127.0.0.1" ||
		hostname === "[::1]"
	);
}

/**
 * The host a URL or bare domain names, as the URL parser reads it (lowercase,
 * punycode, `www.` kept), when it is a public DNS name a directory would
 * list: no credentials or port, at least two labels, no empty label or
 * trailing dot, not an IP literal, not `localhost` or `*.localhost`. `null`
 * otherwise. The SDK and the CLI share this rule; the directory itself also
 * refuses public suffixes and special-use names.
 */
export function publicHostOf(input: string): string | null {
	const trimmed = input.trim();
	if (!trimmed || /\s/.test(trimmed)) return null;
	let url: URL;
	try {
		url = new URL(
			/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
		);
	} catch {
		return null;
	}
	const host = url.hostname;
	if (url.username || url.password || url.port) return null;
	if (
		!host.includes(".") ||
		host.startsWith(".") ||
		host.endsWith(".") ||
		host.includes("..") ||
		host.startsWith("[") ||
		/^\d+(\.\d+){3}$/.test(host) ||
		isLoopbackHostname(host)
	) {
		return null;
	}
	return host;
}

/**
 * Whether the SDK may fetch from or send to `url`: https, or http on a
 * loopback host for local development, with no credentials in the URL.
 */
export function isSecureUrl(url: string): boolean {
	try {
		const parsed = new URL(url);
		if (parsed.username || parsed.password) return false;
		return (
			parsed.protocol === "https:" ||
			(parsed.protocol === "http:" && isLoopbackHostname(parsed.hostname))
		);
	} catch {
		return false;
	}
}
