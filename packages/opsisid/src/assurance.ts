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
 * The auth instance, as far as these helpers use it. Written out, not taken
 * from `AuthContext`: an instance is typed by its own options, and its
 * adapter is not the adapter of any other.
 */
interface AuthInstance {
	$context: Promise<{
		adapter: {
			findMany<Row>(query: {
				model: string;
				where: { field: string; value: string }[];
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
 * @param options.now The moment to judge at; the current time by default.
 */
export async function getOpsisIDAssurance(
	auth: AuthInstance,
	userId: string,
	options: { purpose: string; now?: Date | undefined },
): Promise<OpsisIDAssurance | null> {
	const { adapter } = await auth.$context;
	const rows = await adapter.findMany<OpsisIDVerification>({
		model: "opsisidVerification",
		where: [
			{ field: "userId", value: userId },
			{ field: "purpose", value: options.purpose },
			{ field: "status", value: "decided" },
		],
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
			!Number.isInteger(row.level)
		) {
			continue;
		}
		if (row.validUntil && new Date(row.validUntil).getTime() <= now) continue;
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

export interface OpsisIDAssuranceClassOptions {
	/**
	 * Your auth instance, as a function: the instance is declared after the
	 * plugins that use this.
	 */
	auth: () => AuthInstance;
	/** Only verifications of this purpose count. */
	purpose: string;
	/**
	 * The class each OpsisID level stands for, by level, such as
	 * `{ 1: "https://example.com/assurance/basic", 2: ".../verified" }`. A
	 * user is given the class of the highest level here that their
	 * verification reaches.
	 */
	classes: Record<number, string>;
	/**
	 * The class of a user with no verification that counts, or one below
	 * every level in `classes`: `"0"` for OpenID Connect,
	 * `urn:oasis:names:tc:SAML:2.0:ac:classes:unspecified` for SAML.
	 */
	unverified: string;
}

/** The levels of `classes`, weakest first, checked once. */
function orderedClasses(options: OpsisIDAssuranceClassOptions) {
	const ordered = Object.entries(options.classes)
		.map(([level, name]) => ({ level: Number(level), name }))
		.sort((a, b) => a.level - b.level);
	const names = [options.unverified, ...ordered.map((entry) => entry.name)];
	if (
		!ordered.length ||
		ordered.some((entry) => !Number.isInteger(entry.level) || !entry.name) ||
		!options.unverified ||
		new Set(names).size !== names.length
	) {
		throw new TypeError(
			"OpsisID assurance classes: `classes` needs at least one whole-number level, and every class, `unverified` included, a name of its own.",
		);
	}
	return { ordered, names };
}

function classResolver(options: OpsisIDAssuranceClassOptions) {
	const { ordered, names } = orderedClasses(options);
	return {
		names,
		async classOf(userId: string): Promise<string> {
			const assurance = await getOpsisIDAssurance(options.auth(), userId, {
				purpose: options.purpose,
			});
			if (!assurance) return options.unverified;
			const reached = ordered.findLast(
				(entry) => entry.level <= assurance.level,
			);
			return reached?.name ?? options.unverified;
		},
	};
}

/**
 * `authenticationContext` for `oauthProvider()`: the ID token's `acr` says how
 * well OpsisID identified the person behind the account.
 *
 * The class describes the person, not the sign-in: a session made with a
 * password carries the same class as one made with an eID. Use class names of
 * your own unless every way of signing in also meets the authentication rules
 * of the scheme a name belongs to. The `amr` a plugin reported is passed on.
 *
 * @example
 * ```ts
 * const assurance = {
 *   auth: () => auth,
 *   purpose: "identity_proofing",
 *   classes: { 1: "https://example.com/assurance/basic", 2: "https://example.com/assurance/verified" },
 * };
 * oauthProvider({
 *   authenticationContext: opsisidAuthenticationContext({ ...assurance, unverified: "0" }),
 * });
 * ```
 */
export function opsisidAuthenticationContext(
	options: OpsisIDAssuranceClassOptions,
) {
	const { names, classOf } = classResolver(options);
	return {
		acrValuesSupported: names,
		async resolve(info: {
			user: { id: string };
			amr?: string[] | undefined;
		}): Promise<{ acr: string; amr?: string[] }> {
			const acr = await classOf(info.user.id);
			return info.amr ? { acr, amr: info.amr } : { acr };
		},
	};
}

/**
 * `authnContext` for `samlIdp()`: the assertion's `AuthnContextClassRef` says
 * how well OpsisID identified the person behind the account, and a service
 * provider's `RequestedAuthnContext` is judged against it. As with
 * {@link opsisidAuthenticationContext}, the class describes the person, not
 * the sign-in. A service provider that asks for more than the person has sends
 * them to your sign-in page with `acr_values`; send them on to a verification
 * from there, since signing in again raises nothing.
 */
export function opsisidAuthnContext(options: OpsisIDAssuranceClassOptions) {
	const { names, classOf } = classResolver(options);
	return {
		levels: names,
		current: (ctx: { user: { id: string } }): Promise<string> =>
			classOf(ctx.user.id),
	};
}
