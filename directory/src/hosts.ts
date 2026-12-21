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
 * Last words that make a name read as an address when another word comes
 * before them: the generic top-level domains people know from addresses
 * and that are not ordinary words in product names. Words such as "ai",
 * "app", "store" or "studio" are top-level domains too, but "Mistral AI",
 * "Cash App" and "Apple Store" are names, so they are not on the list.
 */
const ADDRESS_WORDS = new Set([
	"com",
	"net",
	"org",
	"edu",
	"gov",
	"mil",
	"int",
	"info",
	"biz",
]);

/**
 * Whether a name's words (lowercased, letters and digits) read as an
 * address: one of {@link ADDRESS_WORDS} last ("stripe com"), or two last
 * words that together are a two-label public suffix such as "co uk" or
 * "com au" ("Acme Co UK"), with at least one word before them.
 */
export function readsAsAddress(words: string[]): boolean {
	const last = words.at(-1);
	if (last === undefined || words.length < 2) return false;
	if (ADDRESS_WORDS.has(last)) return true;
	if (words.length < 3) return false;
	const tail = `${words.at(-2)}.${last}`;
	const parsed = parse(tail);
	return parsed.isIcann === true && parsed.publicSuffix === tail;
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

/** Scripts a letter or mark is told apart by; anything else counts as one "Other" script. */
const SCRIPTS = [
	"Latin",
	"Greek",
	"Cyrillic",
	"Armenian",
	"Georgian",
	"Hebrew",
	"Arabic",
	"Syriac",
	"Thaana",
	"Devanagari",
	"Bengali",
	"Gurmukhi",
	"Gujarati",
	"Oriya",
	"Tamil",
	"Telugu",
	"Kannada",
	"Malayalam",
	"Sinhala",
	"Thai",
	"Lao",
	"Tibetan",
	"Myanmar",
	"Khmer",
	"Mongolian",
	"Ethiopic",
	"Cherokee",
	"Canadian_Aboriginal",
	"Han",
	"Hiragana",
	"Katakana",
	"Hangul",
	"Bopomofo",
].map((name) => [name, new RegExp(`\\p{Script=${name}}`, "u")] as const);

/**
 * The combinations of scripts UTS #39 allows in one identifier at its
 * "Highly Restrictive" level, besides a single script: Latin with Han and
 * the Japanese kana, Latin with Han and Bopomofo, Latin with Han and
 * Hangul (unicode.org/reports/tr39/#Restriction_Level_Detection).
 */
const ALLOWED_MIXES = [
	new Set(["Latin", "Han", "Hiragana", "Katakana"]),
	new Set(["Latin", "Han", "Bopomofo"]),
	new Set(["Latin", "Han", "Hangul"]),
];

/**
 * Whether one word of a name mixes scripts in a way UTS #39 "Highly
 * Restrictive" does not allow, such as a Cyrillic "а" inside "PayPal" or a
 * Greek "ρ" in "Stripe": the usual way to make a look-alike name. Letters
 * and marks count; characters shared by scripts (digits, the Japanese
 * long-vowel mark "ー") do not. "PayPay銀行", "LINEヤフー" and "KB국민은행" are
 * allowed; words in different scripts may follow one another.
 */
export function mixesScripts(word: string): boolean {
	const scripts = new Set<string>();
	for (const char of word.normalize("NFKC")) {
		if (!/[\p{L}\p{M}]/u.test(char)) continue;
		if (/[\p{Script=Common}\p{Script=Inherited}]/u.test(char)) continue;
		scripts.add(
			SCRIPTS.find(([, pattern]) => pattern.test(char))?.[0] ?? "Other",
		);
	}
	if (scripts.size <= 1) return false;
	return !ALLOWED_MIXES.some((allowed) =>
		[...scripts].every((script) => allowed.has(script)),
	);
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
