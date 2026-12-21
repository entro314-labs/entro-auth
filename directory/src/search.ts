import { hostMatch, queryHostname } from "./hosts";
import type { ListingSummary, SqlDatabase } from "./store";
import { hostCandidates, textCandidates } from "./store";
import { queryWords } from "./words";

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
 * A host query (one word with a dot, or a URL) is an exact-host lookup:
 * the listing on that host, or nothing. A word query is ranked by the
 * listing's own text (see `textCandidates` in store.ts); nothing ranks by
 * the host. When the intent is a single word, listings whose host ends with
 * `.<word>` are left out: the SDK's `lookupByUrl` would take them as the
 * provider for that word read as a hostname (an `x.dev` listing for `dev`).
 */
export async function search(
	db: SqlDatabase,
	intent: string,
	limit: number,
): Promise<ListingSummary[]> {
	const host = hostQuery(intent);
	if (host !== null) {
		const candidates = await hostCandidates(db, host);
		return candidates
			.filter((listing) => hostMatch(listing.host, host))
			.slice(0, limit);
	}
	const word = queryHostname(intent.trim());
	const excludeSuffix = word !== null && !word.includes(".") ? word : null;
	return textCandidates(db, queryWords(intent), limit, excludeSuffix);
}
