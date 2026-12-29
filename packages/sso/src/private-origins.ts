import { isDevelopment } from "@entro-auth/core/env";
import { isLoopbackHost } from "@entro-auth/core/utils/host";
import type { AuthContext } from "entro-auth";
import { getPublicSuffix } from "tldts";
import { DiscoveryError } from "./oidc";
import type { SSOOptions } from "./types";

/**
 * Reads a list of URL origins given to an option as a set.
 *
 * @param option The option's name, for the error.
 * @throws {TypeError} If an entry is not a plain `http` or `https` origin. A
 * path or a wildcard would otherwise look like it narrows or widens the entry
 * while it does neither.
 */
function resolveOrigins(
	origins: readonly string[],
	option: string,
): ReadonlySet<string> {
	return new Set(
		origins.map((entry) => {
			const url = URL.canParse(entry) ? new URL(entry) : undefined;
			if (
				!url ||
				!["http:", "https:"].includes(url.protocol) ||
				url.href !== `${url.origin}/` ||
				url.hostname.includes("*")
			) {
				throw new TypeError(
					`Each entry of ${option} must be an origin, such as "https://idp.internal.example.com", without a path or a wildcard.`,
				);
			}
			return url.origin;
		}),
	);
}

/**
 * Reads a list of origins in which an entry may open its host with `*.`, such
 * as `https://*.okta.com`, and returns what tells whether a URL is on one of
 * them. `*.` stands for one label or more, as it does in `trustedOrigins`:
 * the entry matches `https://acme.okta.com` and `https://eu.acme.okta.com`,
 * and not `https://okta.com`. Scheme and port are matched exactly.
 *
 * @param option The option's name, for the error.
 * @throws {TypeError} If an entry is neither a plain origin nor one with `*.`
 * in front of its host.
 */
export function resolveOriginPatterns(
	origins: readonly string[],
	option: string,
): (url: string) => boolean {
	const exact: string[] = [];
	const under: { protocol: string; port: string; suffix: string }[] = [];
	for (const entry of origins) {
		const [, scheme, rest] = /^(https?):\/\/\*\.(.+)$/.exec(entry) ?? [];
		if (!scheme || !rest) {
			exact.push(entry);
			continue;
		}
		// Parsed with a label in the star's place, the rest has to be an origin.
		const [origin] = resolveOrigins([`${scheme}://x.${rest}`], option);
		const url = new URL(origin ?? "");
		// A name that anybody can register under allows the whole internet's
		// worth of hosts: `https://*.com`, `https://*.co.uk`, or no name at all.
		// The same goes for a name a host gives its customers' sites under,
		// such as `workers.dev` or `herokuapp.com`: the suffix list's private
		// names are counted too.
		const name = url.hostname.slice(2);
		if (
			!name ||
			name.endsWith(".") ||
			getPublicSuffix(name, { allowPrivateDomains: true }) === name
		) {
			throw new TypeError(
				`${option} cannot take "${entry}": the part after "*." has to be a name of your identity provider's, not an ending that anybody can register under.`,
			);
		}
		under.push({
			protocol: url.protocol,
			port: url.port,
			suffix: url.hostname.slice(1),
		});
	}
	const listed = resolveOrigins(exact, option);
	return (value) => {
		if (!URL.canParse(value)) return false;
		const url = new URL(value);
		// The origin of a `blob:` or `filesystem:` URL is that of what it
		// wraps, and no browser is sent to one of those by a sign-in.
		if (url.protocol !== "https:" && url.protocol !== "http:") return false;
		return (
			listed.has(url.origin) ||
			under.some(
				(pattern) =>
					url.protocol === pattern.protocol &&
					url.port === pattern.port &&
					url.hostname.endsWith(pattern.suffix),
			)
		);
	};
}

/** Reads `allowedPrivateOrigins` as a set of URL origins. */
export function resolveAllowedPrivateOrigins(
	origins: readonly string[] = [],
): ReadonlySet<string> {
	return resolveOrigins(origins, "allowedPrivateOrigins");
}

/**
 * Tells whether the server may request a URL on a private network: one whose
 * origin `allowedPrivateOrigins` lists.
 *
 * In development, a loopback URL is also allowed when `trustedOrigins` covers
 * it, so an identity provider on the developer's machine needs no option.
 * `trustedOrigins` allows nothing else here. It can hold the origin a request
 * arrived on and values a tenant had a hand in, and it says which sites the
 * browser may come from, not what the server may call.
 */
export function createPrivateOriginCheck(
	context: Pick<AuthContext, "isTrustedOrigin">,
	options: SSOOptions | undefined,
): (url: string) => boolean {
	const allowed = resolveAllowedPrivateOrigins(options?.allowedPrivateOrigins);
	return (url) => {
		const { origin, hostname } = new URL(url);
		return (
			allowed.has(origin) ||
			(isDevelopment() &&
				isLoopbackHost(hostname) &&
				context.isTrustedOrigin(url))
		);
	};
}

/**
 * Tells whoever runs the server that a provider's address was refused for being
 * on a private network, and what allows it. The answer to the caller leaves out
 * what is said here. Only the origin is logged, because a URL can carry
 * credentials.
 *
 * @returns Whether that is what the error is. Nothing is logged otherwise.
 */
export function warnIfPrivateAddress(
	logger: AuthContext["logger"],
	providerId: string,
	error: unknown,
): boolean {
	if (
		!(error instanceof DiscoveryError) ||
		error.code !== "discovery_private_host"
	) {
		return false;
	}
	const { endpoint, url, resolved } = error.details ?? {};
	const { origin } = new URL(String(url));
	const reason = resolved
		? `resolves to the non-public address ${String(resolved)}`
		: "is not a public address";
	logger.warn(
		`SSO provider "${providerId}" was refused: its ${String(endpoint)} is on ${origin}, which ${reason}. If this identity provider belongs on your private network, add "${origin}" to allowedPrivateOrigins in sso().`,
	);
	return true;
}
