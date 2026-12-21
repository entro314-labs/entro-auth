import { hostMatch, queryHostname, sdkWouldAccept } from "./hosts";
import type { Listing, SqlDatabase } from "./store";
import { hostCandidates, textCandidates } from "./store";

/** How many rows a query reads before ranking. */
const CANDIDATES = 500;
const MAX_TOKENS = 8;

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

/** Lowercased runs of letters and digits, two characters or longer, without stopwords. */
function tokenize(intent: string): string[] {
	const tokens = intent
		.normalize("NFKC")
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter((token) => token.length >= 2 && !STOPWORDS.has(token));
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
	if (!trimmed.startsWith("http") && !trimmed.includes(".")) return null;
	return queryHostname(trimmed);
}

function compare(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Ranked verified listings for an intent.
 *
 * A host query returns the listing on exactly that host first, then
 * listings on its subdomains within the same registrable domain (shorter
 * hosts first), and nothing when the host is a public suffix.
 *
 * A text query scores each listing by its best field per token: name 4,
 * host 3, description 2, capability names and descriptions 1, plus 8 when
 * the whole intent appears in the name. Ties go to the name, then the host,
 * in code-unit order. Listings that the SDK's `lookupByUrl` would take for
 * the intent read as a hostname (`com`, `dev`) are left out unless the host
 * rule allows them.
 */
export async function search(
	db: SqlDatabase,
	intent: string,
	limit: number,
): Promise<Listing[]> {
	const host = hostQuery(intent);
	if (host !== null) {
		const candidates = await hostCandidates(db, host, CANDIDATES);
		const ranked = candidates
			.map((listing) => ({ listing, match: hostMatch(listing.host, host) }))
			.filter((entry) => entry.match !== null)
			.sort(
				(a, b) =>
					Number(a.match === "subdomain") - Number(b.match === "subdomain") ||
					a.listing.host.length - b.listing.host.length ||
					compare(a.listing.host, b.listing.host),
			);
		return ranked.slice(0, limit).map((entry) => entry.listing);
	}

	const tokens = tokenize(intent);
	const phrase = tokens.join(" ");
	const asHost = queryHostname(intent.trim());
	const candidates = await textCandidates(db, tokens, CANDIDATES);
	const scored = candidates
		.filter(
			(listing) =>
				asHost === null ||
				!sdkWouldAccept(listing.host, asHost) ||
				hostMatch(listing.host, asHost) !== null,
		)
		.map((listing) => {
			const name = listing.provider.provider_name
				.normalize("NFKC")
				.toLowerCase();
			const description = listing.provider.description
				.normalize("NFKC")
				.toLowerCase();
			let score = phrase !== "" && name.includes(phrase) ? 8 : 0;
			for (const token of tokens) {
				score += name.includes(token)
					? 4
					: listing.host.includes(token)
						? 3
						: description.includes(token)
							? 2
							: listing.capabilityText.includes(token)
								? 1
								: 0;
			}
			return { listing, name, score };
		})
		.filter((entry) => entry.score > 0)
		.sort(
			(a, b) =>
				b.score - a.score ||
				compare(a.name, b.name) ||
				compare(a.listing.host, b.listing.host),
		);
	return scored.slice(0, limit).map((entry) => entry.listing);
}
