import type { GenericEndpointContext } from "@entro-auth/core";
import type { Account } from "@entro-auth/core/db";

/**
 * The credential accounts among a user's, the one that counts first: the
 * oldest, and of two from the same moment the one with the lower id.
 *
 * There is one as a rule. Nothing in the schema keeps two requests from making
 * one each at the same time, so whoever reads or replaces a user's password
 * goes by this order, and not by the one the database happens to return.
 */
export function credentialAccountsOf<
	T extends Pick<
		Account,
		"id" | "userId" | "providerId" | "accountId" | "createdAt"
	>,
>(accounts: T[], userId: string): T[] {
	return accounts
		.filter(
			(account) =>
				account.providerId === "credential" &&
				String(account.accountId) === String(userId),
		)
		.sort(
			(a, b) =>
				new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
				String(a.id).localeCompare(String(b.id), "en", { numeric: true }),
		);
}

/**
 * Settles which credential account a user keeps, once a request has made one
 * after finding none. Another request can have done the same: the one that
 * counts stays, and the others are deleted.
 *
 * A request that looks before the other one has written finds its own alone. It
 * is right unless the other's turns out to be the older by the clock of the
 * server that made it.
 *
 * @returns Whether the account of this request is the one that stays.
 */
export async function keepsCredentialAccount(
	ctx: GenericEndpointContext,
	userId: string,
	id: string,
): Promise<boolean> {
	const { internalAdapter } = ctx.context;
	const [first, ...others] = credentialAccountsOf(
		await internalAdapter.findAccounts(userId),
		userId,
	);
	const kept = !!first && String(first.id) === String(id);
	for (const other of others) {
		// The request that made it does the same for its own.
		if (kept || String(other.id) === String(id)) {
			await internalAdapter.deleteAccount(other.id);
		}
	}
	return kept;
}
