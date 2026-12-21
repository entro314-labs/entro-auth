import { hostMatch, queryHostname, registrableDomain } from "./hosts";
import type { ListingSummary, SqlDatabase } from "./store";
import { hostCandidates, searchForm, textCandidates } from "./store";

/**
 * Rows a host query reads: listings on one registrable domain, which the
 * per-domain cap keeps small.
 */
const HOST_CANDIDATES = 50;
/** Words a text query keeps, and the length each is cut to. */
const MAX_TOKENS = 8;
const MAX_TOKEN_LENGTH = 32;

/** Words that would match nearly every listing. */
const STOPWORDS = new Set([
	"an",
	"and",
	"for",
	"from",
	"in",
	"me",
	"my",
	"of",
	"on",
	"or",
	"the",
	"to",
	"with",
]);

/**
 * Search words: lowercased runs of letters and digits, two characters or
 * longer, without stopwords, each cut to {@link MAX_TOKEN_LENGTH} code
 * points, at most {@link MAX_TOKENS}. Letters and digits only, so no word
 * can carry SQL or FTS5 syntax.
 */
function tokenize(intent: string): string[] {
	const tokens = searchForm(intent)
		.split(/[^\p{L}\p{N}]+/u)
		.filter((token) => token.length >= 2 && !STOPWORDS.has(token))
		.map((token) => Array.from(token).slice(0, MAX_TOKEN_LENGTH).join(""));
	return [...new Set(tokens)].slice(0, MAX_TOKENS);
}

/**
 * Whether an intent names a host rather than describing a task: one word
 * with a dot (`github.com`, `pages.dev`) or a URL. Such an intent is matched
 * on hosts only, never on names or descriptions, because the SDK's
 * `lookupByUrl` sends exactly this kind of intent and accepts any result
 * whose issuer host is a suffix match of it.
 */
function hostQuery(intent: string): string | null {
	const trimmed = intent.trim();
	if (/\s/.test(trimmed)) return null;
	if (!/^https?:\/\//i.test(trimmed) && !trimmed.includes(".")) return null;
	return queryHostname(trimmed);
}

/**
 * Ranked verified listings for an intent, at most `limit`.
 *
 * A host query returns the listing on exactly that host first, then
 * listings on its subdomains within the same registrable domain (shorter
 * hosts first), and nothing when the host is a public suffix.
 *
 * A text query is ranked in SQL (see `textCandidates` in store.ts): a word
 * that is a listing's registrable-domain label first, then the field score,
 * then the older listing. When the intent is a single word, listings whose
 * host ends with `.<word>` are left out: the SDK's `lookupByUrl` would take
 * them as the provider for that word read as a hostname (an `x.dev`
 * listing for `dev`), and no host rule allows that for a one-label name.
 */
export async function search(
	db: SqlDatabase,
	intent: string,
	limit: number,
): Promise<ListingSummary[]> {
	const host = hostQuery(intent);
	if (host !== null) {
		const domain = registrableDomain(host);
		if (domain === null) return [];
		const candidates = await hostCandidates(db, host, domain, HOST_CANDIDATES);
		return candidates
			.map((listing) => ({ listing, match: hostMatch(listing.host, host) }))
			.filter((entry) => entry.match !== null)
			.sort(
				(a, b) =>
					Number(a.match === "subdomain") - Number(b.match === "subdomain"),
			)
			.slice(0, limit)
			.map((entry) => entry.listing);
	}
	const word = queryHostname(intent.trim());
	const excludeSuffix = word !== null && !word.includes(".") ? word : null;
	return textCandidates(db, tokenize(intent), limit, excludeSuffix);
}
