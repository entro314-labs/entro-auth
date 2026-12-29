import type { OpsisIDVerification } from "./schema";

/** What a user's verifications of one purpose support at this moment. */
export interface OpsisIDAssurance {
	/** The highest level a verification that counts reached. */
	level: number;
	levelName?: string | undefined;
	/** OpsisID's id of that verification. */
	verificationId: string;
	/** When that verification lapses, where OpsisID set an end. */
	validUntil?: Date | undefined;
}

/**
 * The auth instance, as far as this uses it. Written out, not taken from
 * `AuthContext`: an instance is typed by its own options, and its adapter is
 * not the adapter of any other.
 */
interface AuthInstance {
	$context: Promise<{
		adapter: {
			findMany<Row>(query: {
				model: string;
				where: { field: string; value: string }[];
				sortBy: { field: string; direction: "asc" | "desc" };
			}): Promise<Row[]>;
		};
	}>;
}

/**
 * The level a user's stored verifications support right now, or `null`.
 *
 * A verification counts when it is the user's own, has the given purpose, is
 * decided and approved, carries a level, and has not lapsed (`validUntil`). A
 * verification that is still open, in review, rejected, closed or lapsed
 * counts for nothing, whatever level an earlier answer held. Of those that
 * count, the highest level is returned.
 *
 * Read it each time you tell an application about the person, such as in the
 * OAuth provider's `customIdTokenClaims` or a SAML attribute: a level that
 * lapses or is withdrawn then stops being told. It says who the person is,
 * not how they signed in, so it does not belong in `acr` or in a SAML
 * `AuthnContextClassRef`.
 *
 * Only purposes that OpsisID grades have a level. A later verification that
 * was rejected does not take away an earlier one that was approved: each
 * verification is a row of its own, and why one was rejected is not stored.
 *
 * @param options.now The moment to judge at; the current time by default.
 */
export async function getOpsisIDAssurance(
	auth: AuthInstance,
	userId: string,
	options: { purpose: string; now?: Date | undefined },
): Promise<OpsisIDAssurance | null> {
	const { adapter } = await auth.$context;
	// The highest levels first, so that the adapter's limit on the rows of one
	// read drops the lowest.
	const rows = await adapter.findMany<OpsisIDVerification>({
		model: "opsisidVerification",
		where: [
			{ field: "userId", value: userId },
			{ field: "purpose", value: options.purpose },
			{ field: "status", value: "decided" },
			{ field: "outcome", value: "approved" },
		],
		sortBy: { field: "level", direction: "desc" },
	});
	const now = (options.now ?? new Date()).getTime();
	let best: OpsisIDVerification | undefined;
	for (const row of rows) {
		// The conditions of the query again: an adapter that ignored one must
		// not turn somebody else's verification into this user's assurance.
		if (
			row.userId !== userId ||
			row.purpose !== options.purpose ||
			row.status !== "decided" ||
			row.outcome !== "approved" ||
			typeof row.level !== "number" ||
			!Number.isInteger(row.level) ||
			row.level < 0
		) {
			continue;
		}
		// A time that cannot be read is no promise of validity.
		if (
			row.validUntil !== null &&
			row.validUntil !== undefined &&
			!(new Date(row.validUntil).getTime() > now)
		) {
			continue;
		}
		if (!best || row.level > (best.level ?? Number.NEGATIVE_INFINITY)) {
			best = row;
		}
	}
	if (!best || typeof best.level !== "number") return null;
	return {
		level: best.level,
		...(best.levelName ? { levelName: best.levelName } : {}),
		verificationId: best.sessionId,
		...(best.validUntil ? { validUntil: new Date(best.validUntil) } : {}),
	};
}
