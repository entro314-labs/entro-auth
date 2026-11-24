import type { GenericEndpointContext } from "@entro-auth/core";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import { generateRandomString } from "../../crypto/random";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";

/** Longer than a request takes: the claim of one that died is gone by then. */
const CLAIM_SECONDS = 30;
/**
 * A change stops writing this long before its claim runs out, so that a write
 * it has begun is done before another request can take the account over.
 */
const WRITE_MARGIN_SECONDS = 10;

type Claimed = { twoFactorClaim?: string | null };

/**
 * Makes one change at a time to what an account's second step rests on.
 *
 * A change looks before it writes: is this the last passkey, is there a
 * passkey at all, is two-factor on. Adapters run without transactions unless
 * they are asked to, so two such calls at the same moment would each look
 * before the other wrote, and nothing done afterwards can be relied on to put
 * that right. So a call first claims the account.
 *
 * The claim is a member of the account's own row, `twoFactorClaim`: when the
 * claim runs out, and a token no other call has. It is taken by one write
 * guarded on what the member held before, empty or a claim that has run out,
 * so the database decides who has it, in one statement. That holds whatever
 * ids the database uses and whatever else is configured beside it. It needs
 * an adapter with `incrementOne`; one without it gets a look followed by a
 * write, which keeps nobody out.
 *
 * The claim is released when the change is done, by a write guarded on its
 * token, so a call never releases a claim that is no longer its own. One whose
 * holder never got that far runs out, and is then taken over. A claim is
 * therefore held for a time, not for as long as its request lives, and a slow
 * request has to stop of its own accord: the change is handed `held`, which
 * it calls before each write and which refuses once the time to write is up.
 * What is left is a single write that stalls for longer than the margin after
 * it was begun.
 *
 * It is not re-entrant: a change must not call another that claims.
 *
 * @param change - Reads what it decides on after the claim is taken, and
 * calls `held()` before each write.
 * @throws `SECOND_FACTOR_CHANGE_TIMED_OUT` (409) from `held()`, for a change
 * that ran out of time. What it wrote before stays: each point where a change
 * can stop leaves a state the next request handles.
 * @throws `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) for a call that finds the
 * account claimed. Nothing was changed: it can be sent again.
 */
export async function withTwoFactorClaim<T>(
	ctx: GenericEndpointContext,
	userId: string,
	change: (held: () => void) => Promise<T>,
): Promise<T> {
	const { adapter, logger } = ctx.context;
	const byId = { field: "id", value: userId };
	const current = async () => {
		const user = await adapter.findOne<Claimed>({
			model: "user",
			where: [byId],
		});
		if (!user) {
			throw APIError.from("NOT_FOUND", BASE_ERROR_CODES.USER_NOT_FOUND);
		}
		return user.twoFactorClaim ?? null;
	};
	// Counted from before the claim is asked for: never later than it is
	// written.
	const expires = Date.now() + CLAIM_SECONDS * 1000;
	const mine = `${expires}:${generateRandomString(24)}`;
	/** Whether the claim is this call's, after trying to take it from `from`. */
	const take = async (from: string | null) => {
		try {
			const taken = await adapter.incrementOne<Claimed>({
				model: "user",
				where: [byId, { field: "twoFactorClaim", value: from }],
				increment: {},
				set: { twoFactorClaim: mine },
			});
			if (taken) return true;
		} catch (error) {
			// A write can land and still report a failure: only looking tells.
			if ((await current()) !== mine) throw error;
			return true;
		}
		return false;
	};

	let claimed = await take(null);
	if (!claimed) {
		const held = await current();
		// Released since, or not a claim that is running: taken from exactly
		// what was seen. Only a time that lies ahead is one, and no further
		// ahead than twice what a claim lasts, which leaves room for another
		// server's clock: whatever else the member holds, however it came to
		// hold it, must not keep the account for good.
		const left = held === null ? 0 : Number.parseInt(held, 10) - Date.now();
		if (!(left > 0 && left <= 2 * CLAIM_SECONDS * 1000)) {
			claimed = await take(held);
		}
	}
	if (!claimed) {
		throw APIError.from(
			"CONFLICT",
			TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_CHANGE_IN_PROGRESS,
		);
	}
	const held = () => {
		if (Date.now() > expires - WRITE_MARGIN_SECONDS * 1000) {
			// Not the answer of a call that found the account claimed: this
			// one may have written part of its change before it was stopped.
			throw APIError.from(
				"CONFLICT",
				TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_CHANGE_TIMED_OUT,
			);
		}
	};
	try {
		return await change(held);
	} finally {
		// The change is done or refused by now, and its answer stands. A claim
		// that cannot be released holds the account until it runs out.
		try {
			await adapter.incrementOne<Claimed>({
				model: "user",
				where: [byId, { field: "twoFactorClaim", value: mine }],
				increment: {},
				set: { twoFactorClaim: null },
			});
		} catch (error) {
			logger.error(
				`The claim on the two-factor of user ${userId} could not be released. It runs out in ${CLAIM_SECONDS} seconds.`,
				error,
			);
		}
	}
}
