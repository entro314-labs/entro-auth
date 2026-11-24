import type { GenericEndpointContext } from "@entro-auth/core";
import { APIError } from "@entro-auth/core/error";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";

/** Longer than a request takes: the claim of one that died is gone by then. */
const CLAIM_SECONDS = 30;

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
 * that far expires, and is then taken over.
 *
 * @throws `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) for a call that finds the
 * account claimed. Nothing was changed: it can be sent again.
 */
export async function withTwoFactorClaim<T>(
	ctx: GenericEndpointContext,
	userId: string,
	change: () => Promise<T>,
): Promise<T> {
	const { adapter, internalAdapter, logger } = ctx.context;
	const identifier = `two-factor-change-${userId}`;
	// A secondary storage is used wherever there is one: its counter is one
	// request's alone whatever ids the database uses.
	const storage = ctx.context.secondaryStorage;
	const reserve = async (triesLeft = 2): Promise<boolean> => {
		try {
			return await internalAdapter.reserveVerificationValue({
				identifier,
				value: userId,
				expiresAt: new Date(Date.now() + CLAIM_SECONDS * 1000),
			});
		} catch (error) {
			// A row that was refused because the claim was there, and released
			// before it could be looked at again, cannot be told from a write
			// that failed. The first is settled by trying again.
			if (triesLeft === 0) throw error;
			return reserve(triesLeft - 1);
		}
	};
	const claim = async () =>
		storage
			? (await storage.increment(identifier, CLAIM_SECONDS)) === 1
			: reserve();

	let claimed = await claim();
	if (!claimed && !storage) {
		// A row stays where a storage drops its key: one that has expired is
		// removed, if it is still that one, and the claim is tried once more.
		const held = await internalAdapter.findVerificationValue(identifier);
		if (held && new Date(held.expiresAt).getTime() < Date.now()) {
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
	if (!claimed) {
		throw APIError.from(
			"CONFLICT",
			TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_CHANGE_IN_PROGRESS,
		);
	}
	try {
		return await change();
	} finally {
		// The change is done or refused by now, and its answer stands. A claim
		// that cannot be released holds the account until it expires.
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
