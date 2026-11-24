import type { GenericEndpointContext } from "@entro-auth/core";
import { APIError } from "@entro-auth/core/error";
import { generateRandomString } from "../../crypto/random";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";

/** Longer than a request takes: the claim of one that died is gone by then. */
const CLAIM_SECONDS = 30;
/**
 * A change stops writing this long before its claim runs out, so that a write
 * it has begun is done before another request can take the account over.
 */
const WRITE_MARGIN_SECONDS = 10;

/**
 * Makes one change at a time to what an account's second step rests on.
 *
 * A change looks before it writes: is this the last passkey, is there a
 * passkey at all. Adapters run without transactions unless they are asked
 * to, so two such calls at the same moment would each look before the other
 * wrote, and nothing done afterwards can be relied on to put that right. So
 * a call first claims the
 * account, and the store decides who has it in one step: a counter only one
 * call takes from nothing to one, in the secondary storage when there is
 * one, or else a row only one call can create.
 *
 * That row is one call's alone because its id is derived from the account.
 * A database that numbers its own rows (`generateId: "serial"`) gives it
 * another id, and would take a second: without a secondary storage the claim
 * keeps nobody out there. Nor does it on the in-memory adapter, which is for
 * development.
 *
 * The claim is released when the change is done. One whose holder never got
 * that far expires, and is then taken over. A claim is therefore held for a
 * time, not for as long as its request lives, and a slow request has to stop
 * of its own accord: the change is handed `held`, which it calls before each
 * write and which refuses once the time to write is up. A claim that has run
 * out is not released either, since by then it may be another request's.
 * What is left is a single write that stalls for longer than the margin
 * after it was begun.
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
	const { adapter, internalAdapter, logger } = ctx.context;
	const identifier = `two-factor-change-${userId}`;
	// A secondary storage is used wherever there is one: its counter is one
	// request's alone whatever ids the database uses.
	const storage = ctx.context.secondaryStorage;
	// Counted from before the claim is asked for: never later than the store
	// counts it.
	let expires = 0;
	const inProgress = () =>
		APIError.from(
			"CONFLICT",
			TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_CHANGE_IN_PROGRESS,
		);
	// What this call's own claim row holds, to know it by.
	const mine = generateRandomString(32);
	const reserve = async (triesLeft = 2): Promise<boolean> => {
		try {
			return await internalAdapter.reserveVerificationValue({
				identifier,
				value: mine,
				expiresAt: new Date(expires),
			});
		} catch (error) {
			// A row that was refused because the claim was there, and released
			// before it could be looked at again, cannot be told from a write
			// that failed. The first is settled by trying again.
			if (triesLeft === 0) throw error;
			return reserve(triesLeft - 1);
		}
	};
	const claim = async () => {
		expires = Date.now() + CLAIM_SECONDS * 1000;
		return storage
			? (await storage.increment(identifier, CLAIM_SECONDS)) === 1
			: reserve();
	};

	let claimed = await claim();
	if (!claimed && !storage) {
		// A row stays where a storage drops its key: one that has expired is
		// removed, if it is still that one, and the claim is tried once more.
		const held = await internalAdapter.findVerificationValue(identifier);
		if (held?.value === mine) {
			// This call's own row: its write landed, and reported a failure.
			claimed = true;
		} else if (held && new Date(held.expiresAt).getTime() < Date.now()) {
			await adapter.deleteMany({
				model: "verification",
				where: [
					{ field: "id", value: held.id },
					{ field: "expiresAt", operator: "lt", value: new Date() },
				],
			});
			claimed = await claim();
		}
	}
	if (!claimed) throw inProgress();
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
		// that has run out is left alone: it may be another request's by now.
		// One that cannot be released holds the account until it expires.
		if (Date.now() < expires) {
			try {
				await (storage
					? storage.delete(identifier)
					: internalAdapter.deleteVerificationByIdentifier(identifier));
			} catch (error) {
				logger.error(
					`The claim on the second factor of user ${userId} could not be released. It expires in ${CLAIM_SECONDS} seconds.`,
					error,
				);
			}
		}
	}
}
