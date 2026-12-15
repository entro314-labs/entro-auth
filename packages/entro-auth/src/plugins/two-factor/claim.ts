import type { GenericEndpointContext } from "@entro-auth/core";
import type { Where } from "@entro-auth/core/db/adapter";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import { generateRandomString } from "../../crypto/random";
import type { User } from "../../types";
import { TWO_FACTOR_ERROR_CODES } from "./error-code";
import { removePasskey } from "./passkey";

/** Longer than a request takes: the claim of one that died is gone by then. */
const CLAIM_SECONDS = 30;
/** A change is stopped this long before its claim runs out. */
const WRITE_MARGIN_SECONDS = 10;
/** What a removal of a passkey is announced as, before the passkey's id. */
const PASSKEY = "passkey:";

/**
 * The passkey an account's claim announces as being removed, or `null`.
 *
 * A removal stays announced until its delete is known to have gone through,
 * so a passkey named here may still be in the database; it must not sign in
 * or answer a second step until a retry removes it.
 */
export function passkeyBeingRemoved(
	claim: string | null | undefined,
): string | null {
	const announced = claim?.split(":").slice(2).join(":");
	return announced?.startsWith(PASSKEY)
		? announced.slice(PASSKEY.length)
		: null;
}

type Claimed = { twoFactorClaim?: string | null };

/** What a change does through the claim it holds. */
export type TwoFactorClaim = {
	/**
	 * Updates the account, if the claim is still this call's: the check is
	 * part of the write, on the same row. So an update that lands after the
	 * claim has run out, and after another request has made its own change,
	 * changes nothing. Whether two-factor is on is written this way.
	 *
	 * @throws `SECOND_FACTOR_CHANGE_TIMED_OUT` (409) when the claim is no
	 * longer this call's; `FAILED_TO_UPDATE_USER` when a database hook refused
	 * the update.
	 */
	updateUser(
		data: Record<string, unknown>,
	): Promise<User & Record<string, unknown>>;
	/**
	 * A passkey whose removal an earlier request announced and that is not
	 * known to be gone: the delete failed, or never answered. It does not
	 * count as a passkey of the account in anything this change decides, and
	 * only its own removal may be announced beside it.
	 */
	readonly removing: string | null;
	/**
	 * Announces that a passkey of the account is about to be deleted, in the
	 * claim itself. A delete is a write to another table, which nothing can
	 * make conditional on the claim. From here on the passkey does not count:
	 * if its delete is still on its way when the claim runs out, the request
	 * that takes the account over tries the delete itself and, whatever comes
	 * of that, counts the passkey out.
	 *
	 * @throws `SECOND_FACTOR_CHANGE_TIMED_OUT` (409) when the claim is no
	 * longer this call's. Nothing is deleted then.
	 */
	removingPasskey(passkeyId: string): Promise<void>;
	/**
	 * Withdraws the announcement, once the delete has come back, or once it is
	 * known not to be on its way (it failed inside a transaction that was
	 * rolled back). Not after any other error: an error does not tell a
	 * delete that was refused from one that is still on its way.
	 */
	removedPasskey(): Promise<void>;
};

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
 * ids the database uses and whatever else is configured beside it. An adapter
 * without `incrementOne` gets a look followed by an `updateMany` guarded on
 * what was seen, which decides the same way as long as that is one
 * conditional write.
 *
 * The claim is released when the change is done, by a write guarded on its
 * token, so a call never releases a claim that is no longer its own. One whose
 * holder never got that far runs out, and is then taken over.
 *
 * A claim is therefore held for a time, not for as long as its request lives,
 * and a write that was begun under it may land after it has run out. No write
 * relies on the time for that. Each is made to change nothing when it lands
 * late:
 * - whether two-factor is on is written through {@link TwoFactorClaim}, with
 *   the claim checked by the write itself;
 * - a write to another row is guarded on the values it was decided on;
 * - a passkey's removal is announced in the claim before it is made.
 *
 * `held` only stops a slow change early, before it writes more.
 *
 * It is not re-entrant: a change must not call another that claims.
 *
 * @param change - Reads what it decides on after the claim is taken, and
 * calls `held()` before each write.
 * @throws `SECOND_FACTOR_CHANGE_TIMED_OUT` (409) for a change that ran out of
 * time. What it wrote before stays: each point where a change can stop leaves
 * a state the next request handles.
 * @throws `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) for a call that finds the
 * account claimed. Nothing was changed: it can be sent again.
 */
export async function withTwoFactorClaim<T>(
	ctx: GenericEndpointContext,
	userId: string,
	change: (held: () => void, claim: TwoFactorClaim) => Promise<T>,
): Promise<T> {
	const { adapter, internalAdapter, logger } = ctx.context;
	const byId = { field: "id", value: userId };
	const timedOut = () =>
		APIError.from(
			"CONFLICT",
			TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_CHANGE_TIMED_OUT,
		);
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
	const write = (from: string | null, to: string | null) =>
		adapter.incrementOne<Claimed>({
			model: "user",
			where: [byId, { field: "twoFactorClaim", value: from }],
			increment: {},
			set: { twoFactorClaim: to },
		});
	// Counted from before the claim is asked for: never later than it is
	// written.
	const expires = Date.now() + CLAIM_SECONDS * 1000;
	const token = generateRandomString(24);
	// What the member holds while the claim is this call's: when it runs out,
	// the token, and a removal that was announced and is not known to be done.
	let announced = null as string | null;
	const holding = (announcement: string | null) =>
		announcement === null
			? `${expires}:${token}`
			: `${expires}:${token}:${announcement}`;
	const mine = () => holding(announced);
	/** Whether the claim is this call's, after trying to take it from `from`. */
	const take = async (from: string | null) => {
		// A removal the last holder announced is carried, until it is done.
		announced = from?.split(":").slice(2).join(":") || null;
		try {
			if (await write(from, mine())) return true;
		} catch (error) {
			// A write can land and still report a failure: only looking tells.
			if ((await current()) !== mine()) throw error;
			return true;
		}
		return false;
	};
	/** Replaces what is announced, if the claim is still this call's. */
	const announce = async (next: string | null) => {
		const to = holding(next);
		let written: boolean;
		try {
			written = !!(await write(mine(), to));
		} catch (error) {
			// Landed or not: only looking tells.
			if ((await current()) !== to) throw error;
			written = true;
		}
		// What this call takes the member to hold follows what it does hold.
		if (written) announced = next;
		return written;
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
		if (Date.now() > expires - WRITE_MARGIN_SECONDS * 1000) throw timedOut();
	};
	let removing: string | null = null;
	const claim: TwoFactorClaim = {
		get removing() {
			return removing;
		},
		async updateUser(data) {
			const updated = await internalAdapter.updateUser(userId, data, {
				where: [{ field: "twoFactorClaim", value: mine() } satisfies Where],
				missed: timedOut,
			});
			// A database hook can refuse the update: that is not a success.
			if (!updated) {
				throw APIError.from(
					"BAD_REQUEST",
					BASE_ERROR_CODES.FAILED_TO_UPDATE_USER,
				);
			}
			return updated;
		},
		async removingPasskey(passkeyId) {
			// Announced already, by the request this one repeats.
			if (announced === PASSKEY + passkeyId) return;
			if (!(await announce(PASSKEY + passkeyId))) throw timedOut();
		},
		async removedPasskey() {
			// A miss means the claim is not this call's any more: whoever took
			// the account over has seen the announcement, and done what it
			// says. A failure leaves it for whoever comes next, to the same
			// end. Either way the passkey is removed, which is the answer.
			removing = null;
			try {
				await announce(null);
			} catch (error) {
				logger.error(
					`The removal of a passkey of user ${userId} is done, and could not be withdrawn from the account's claim. The next change to the account withdraws it.`,
					error,
				);
			}
		},
	};
	try {
		// The last holder announced a removal and was not heard of again, or
		// its delete failed. The delete is tried here. If it does not go
		// through either, the announcement is carried on and the passkey
		// counts for nothing: no change waits on a database that will not
		// delete it.
		if (announced?.startsWith(PASSKEY)) {
			removing = announced.slice(PASSKEY.length);
			let removed = false;
			try {
				await removePasskey(ctx, userId, removing);
				removed = true;
			} catch (error) {
				logger.error(
					`Passkey ${removing} of user ${userId} is announced as being removed and could not be deleted. It counts for nothing until it is.`,
					error,
				);
			}
			if (removed) {
				removing = null;
				if (!(await announce(null))) throw timedOut();
			}
		}
		return await change(held, claim);
	} finally {
		// The change is done or refused by now, and its answer stands. A claim
		// that cannot be released holds the account until it runs out. A
		// removal that is not known to be done stays announced, in a claim
		// that has run out, for whoever comes next.
		try {
			await write(
				mine(),
				announced === null ? null : `0:${token}:${announced}`,
			);
		} catch (error) {
			logger.error(
				`The claim on the two-factor of user ${userId} could not be released. It runs out in ${CLAIM_SECONDS} seconds.`,
				error,
			);
		}
	}
}
