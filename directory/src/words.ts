/**
 * Words as search sees them, the same for stored listings and for queries:
 * NFKC-normalized, lowercased runs of letters and digits.
 */

/** Words a query keeps, and the length each is cut to. */
const MAX_QUERY_WORDS = 8;
const MAX_WORD_LENGTH = 32;

/** Words too common to tell listings apart. Single letters are dropped too. */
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

/** Text as search compares it: NFKC-normalized and lowercased. */
export function searchForm(value: string): string {
	return value.normalize("NFKC").toLowerCase();
}

/** Every word of a text, in order. Letters and digits only, so no word carries SQL or FTS5 syntax. */
export function wordsOf(text: string): string[] {
	return searchForm(text)
		.split(/[^\p{L}\p{N}]+/u)
		.filter((word) => word !== "");
}

/** The words that carry meaning: two characters or longer, not a stopword. */
export function significantWords(text: string): string[] {
	return wordsOf(text).filter(
		(word) => word.length >= 2 && !STOPWORDS.has(word),
	);
}

/**
 * A query's search words: its significant words, each cut to
 * {@link MAX_WORD_LENGTH} code points, without repeats, at most
 * {@link MAX_QUERY_WORDS}.
 */
export function queryWords(intent: string): string[] {
	const words = significantWords(intent).map((word) =>
		Array.from(word).slice(0, MAX_WORD_LENGTH).join(""),
	);
	return [...new Set(words)].slice(0, MAX_QUERY_WORDS);
}
