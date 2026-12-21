import { parse } from "tldts";

/** The Public Suffix List with its private section: `github.io` and `pages.dev` count as suffixes. */
const PSL = { allowPrivateDomains: true } as const;

/**
 * The directory's own zone. Inside the directory it counts as a public
 * suffix: each `<slug>.entroauth.com` is its own registrable domain (the
 * hosted service gives every tenant one), so a tenant never answers for the
 * zone or for a sibling, and the zone itself cannot be listed.
 */
const OWN_ZONE = "entroauth.com";

/**
 * Hosts in the directory's zone that belong to Entro Auth itself, with
 * everything under them. They are never listed, so no tenant or outsider can
 * appear as one of them.
 */
const RESERVED_ZONE_LABELS = [
	"api",
	"auth",
	"customers",
	"dash",
	"demo",
	"directory",
	"kv",
	"mcp",
	"www",
] as const;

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
 * The registrable domain of a hostname: the Public Suffix List's (with its
 * private section), except that {@link OWN_ZONE} counts as a suffix. `null`
 * for a public suffix, an IP address or an unparsable name.
 */
export function registrableDomain(hostname: string): string | null {
	if (hostname === OWN_ZONE) return null;
	if (hostname.endsWith(`.${OWN_ZONE}`)) {
		const labels = hostname.slice(0, -(OWN_ZONE.length + 1)).split(".");
		return `${labels.at(-1)}.${OWN_ZONE}`;
	}
	const parsed = parse(hostname, PSL);
	if (parsed.isIp) return null;
	return parsed.domain;
}

/**
 * Why the directory will not fetch from or list a hostname, or `null` when
 * it is a public DNS name under a known public suffix.
 *
 * `hostname` must come from a parsed `URL`: the WHATWG parser lowercases it,
 * converts it to punycode and rewrites every IPv4 spelling (`2130706433`,
 * `0x7f.1`) to dotted decimal, so the checks below see one form.
 */
export function refuseHost(hostname: string): string | null {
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
	if (hostname === OWN_ZONE) {
		return `${OWN_ZONE} itself cannot be listed.`;
	}
	if (hostname.endsWith(`.${OWN_ZONE}`)) {
		const slug = registrableDomain(hostname)?.split(".")[0] ?? "";
		if ((RESERVED_ZONE_LABELS as readonly string[]).includes(slug)) {
			return `${slug}.${OWN_ZONE} belongs to Entro Auth and cannot be listed.`;
		}
	}
	const parsed = parse(hostname, PSL);
	if (parsed.isIp) {
		return "IP addresses cannot be listed; use a DNS name.";
	}
	if (!parsed.isIcann && !parsed.isPrivate) {
		return "The hostname is not under a known public suffix.";
	}
	if (registrableDomain(hostname) === null) {
		return "A public suffix (such as github.io or co.uk) cannot be listed itself.";
	}
	return null;
}

/**
 * Characters that read as a full stop in a name: the ideographic, fullwidth
 * and halfwidth ideographic full stops, the one dot leader and the small
 * full stop. NFKC folds some of them to "." and not others.
 */
const DOT_LOOKALIKES = /[\u3002\uFF0E\uFF61\u2024\uFE52]/g;

/**
 * Whether a word reads as a domain name: a label, a dot, and a known public
 * suffix (`stripe.com`, `example.co.uk`, `x.pages.dev`), with any scheme or
 * `www.` in front ignored. The word is read in its NFKC form with every
 * look-alike full stop taken as a dot, so `stripe．com` and `stripe。com`
 * count.
 */
export function looksLikeDomain(word: string): boolean {
	const candidate = word
		.normalize("NFKC")
		.replace(DOT_LOOKALIKES, ".")
		.toLowerCase()
		.replace(/^[a-z][a-z0-9+.-]*:\/*/, "")
		.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
	if (!candidate.includes(".")) return false;
	let hostname: string;
	try {
		hostname = new URL(`https://${candidate}`).hostname;
	} catch {
		return false;
	}
	const parsed = parse(hostname, PSL);
	return (
		!parsed.isIp &&
		(parsed.isIcann === true || parsed.isPrivate === true) &&
		parsed.publicSuffix !== null &&
		hostname !== parsed.publicSuffix
	);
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
 * Scripts that may share one word of a name, as groups: Han with the
 * Japanese kana and with Hangul (Japanese and Korean words mix them);
 * every other script stands alone. A letter in none of these is its own
 * group, so it does not mix with them either.
 */
const SCRIPT_GROUPS: [string, RegExp][] = [
	["Latin", /\p{Script=Latin}/u],
	["Greek", /\p{Script=Greek}/u],
	["Cyrillic", /\p{Script=Cyrillic}/u],
	["Armenian", /\p{Script=Armenian}/u],
	["Georgian", /\p{Script=Georgian}/u],
	["Hebrew", /\p{Script=Hebrew}/u],
	["Arabic", /\p{Script=Arabic}/u],
	[
		"CJK",
		/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Bopomofo}]/u,
	],
	["Thai", /\p{Script=Thai}/u],
	["Devanagari", /\p{Script=Devanagari}/u],
];

/**
 * Whether one word mixes letters of different scripts, such as a Cyrillic
 * "а" inside "PayPal": the usual way to make a look-alike name. Words of one
 * script each may follow one another (a Cyrillic word, then a Latin one).
 */
export function mixesScripts(word: string): boolean {
	const groups = new Set<string>();
	for (const char of word.normalize("NFKC")) {
		// Marks shared by scripts (the Japanese long-vowel mark "ー", say) belong to none.
		if (
			!/\p{L}/u.test(char) ||
			/[\p{Script=Common}\p{Script=Inherited}]/u.test(char)
		) {
			continue;
		}
		groups.add(
			SCRIPT_GROUPS.find(([, pattern]) => pattern.test(char))?.[0] ??
				`other:${char}`,
		);
		if (groups.size > 1) return true;
	}
	return false;
}

/**
 * The directory's rule for answering a hostname query: only the listing on
 * exactly that host (`www.` aside), and nothing for a public suffix. No
 * parent answers for its subdomains or the other way round, so a shared
 * parent such as `glitch.me` does not return its tenants.
 */
export function hostMatch(listingHost: string, queried: string): boolean {
	if (registrableDomain(queried) === null) return false;
	return listingHost.replace(/^www\./, "") === queried;
}
