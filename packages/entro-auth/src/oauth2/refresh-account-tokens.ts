import type { GenericEndpointContext } from "@entro-auth/core";
import type { Account } from "@entro-auth/core/db";
import { EntroAuthError } from "@entro-auth/core/error";
import type { OAuth2Tokens, OAuthProvider } from "@entro-auth/core/oauth2";
import { createHash } from "@entro-auth/core/utils/hash";
import { hasMismatchedRefreshedIdTokenSubject } from "./id-token-subject";
import { decryptOAuthToken, setTokenUtil } from "./utils";

const refreshLeaseExpiresInMs = 10_000;
const refreshLeaseWaitMs = 5_000;
const refreshLeasePollMs = 100;

interface RefreshedAccountTokens {
	/** The tokens now live for the account, in plain text. */
	tokens: OAuth2Tokens & { refreshToken: string };
	/** The account with them applied, in stored form, for the account cookie. */
	account: Account;
}

interface RefreshInput {
	account: Account;
	/** The account's stored, possibly encrypted, refresh token. */
	refreshToken: string;
	refreshAccessToken: NonNullable<OAuthProvider["refreshAccessToken"]>;
}

/**
 * Whether an account's access token has run out, or does within five seconds,
 * so that it is refreshed before use.
 */
export function isAccessTokenExpiring(
	account: Pick<Account, "accessTokenExpiresAt">,
): boolean {
	return (
		!!account.accessTokenExpiresAt &&
		new Date(account.accessTokenExpiresAt).getTime() - Date.now() < 5_000
	);
}

/**
 * Takes the lease on one refresh token, waiting for a holder to finish.
 *
 * - `"held"`: this caller may spend the refresh token.
 * - `"timed-out"`: another caller still holds the lease.
 * - `"none"`: verification values live in secondary storage only, where no
 *   lease can be taken; callers are not coordinated, as before.
 */
async function acquireRefreshLease(
	ctx: GenericEndpointContext,
	identifier: string,
	userId: string,
): Promise<"held" | "timed-out" | "none"> {
	if (
		ctx.context.options.secondaryStorage &&
		!ctx.context.options.verification?.storeInDatabase
	) {
		return "none";
	}
	const deadline = Date.now() + refreshLeaseWaitMs;
	while (true) {
		const reserved = await ctx.context.internalAdapter.reserveVerificationValue(
			{
				identifier,
				value: userId,
				expiresAt: new Date(Date.now() + refreshLeaseExpiresInMs),
			},
		);
		if (reserved) return "held";
		if (Date.now() >= deadline) return "timed-out";
		const lease =
			await ctx.context.internalAdapter.findVerificationValue(identifier);
		if (lease && lease.expiresAt <= new Date()) {
			// Its holder died before releasing it.
			await ctx.context.internalAdapter.deleteVerificationByIdentifier(
				identifier,
			);
			continue;
		}
		if (lease) {
			await new Promise((resolve) => setTimeout(resolve, refreshLeasePollMs));
		}
	}
}

async function storedAccountTokens(
	ctx: GenericEndpointContext,
	stored: Account,
): Promise<RefreshedAccountTokens> {
	return {
		tokens: {
			accessToken: await decryptOAuthToken(
				stored.accessToken ?? "",
				ctx.context,
			),
			refreshToken: await decryptOAuthToken(
				stored.refreshToken ?? "",
				ctx.context,
			),
			accessTokenExpiresAt: stored.accessTokenExpiresAt ?? undefined,
			refreshTokenExpiresAt: stored.refreshTokenExpiresAt ?? undefined,
			idToken:
				(await decryptOAuthToken(stored.idToken, ctx.context)) ?? undefined,
		},
		account: stored,
	};
}

/**
 * Refuses refreshed tokens whose ID token names someone other than the stored
 * one does. A provider that answers a refresh with another person's tokens,
 * through a fault of its own or a mix-up of refresh tokens, would otherwise
 * have that person's tokens stored on this account and handed to its owner.
 */
async function assertRefreshedIdTokenSubject(
	ctx: GenericEndpointContext,
	account: Account,
	refreshedIdToken: string | undefined,
) {
	if (!refreshedIdToken || !account.idToken) {
		return;
	}
	const storedIdToken = await decryptOAuthToken(account.idToken, ctx.context);
	if (hasMismatchedRefreshedIdTokenSubject(storedIdToken, refreshedIdToken)) {
		ctx.context.logger.error(
			"Refusing refreshed OAuth tokens because the returned ID token identity claims (sub, iss, oid, tid) do not match the stored ID token",
			{
				providerId: account.providerId,
				accountId: account.id,
			},
		);
		throw new EntroAuthError("Refreshed ID token identity mismatch");
	}
}

async function refreshUnderLease(
	ctx: GenericEndpointContext,
	{ account, refreshToken, refreshAccessToken }: RefreshInput,
): Promise<
	| { refreshed: RefreshedAccountTokens }
	| { storedTokenExpiring: Account & { refreshToken: string } }
> {
	const presentedRefreshToken = await decryptOAuthToken(
		refreshToken,
		ctx.context,
	);
	// The lease is on the refresh token, not the account: a provider refuses a
	// second use of one token, and whoever holds another token may go ahead.
	const leaseIdentifier = `oauth-refresh:${await createHash(
		"SHA-256",
		"hex",
	).digest(`${account.providerId}\n${presentedRefreshToken}`)}`;
	const lease = await acquireRefreshLease(ctx, leaseIdentifier, account.userId);

	try {
		// Read again under the lease: a caller whose copy of the account is from
		// before another caller's refresh must not spend the refresh token that
		// one rotated away.
		const stored = (
			await ctx.context.internalAdapter.findAccounts(account.userId)
		).find((candidate) => candidate.id === account.id);
		if (
			stored &&
			(stored.accessToken !== account.accessToken ||
				stored.refreshToken !== account.refreshToken)
		) {
			if (stored.refreshToken && isAccessTokenExpiring(stored)) {
				return {
					storedTokenExpiring: { ...stored, refreshToken: stored.refreshToken },
				};
			}
			return { refreshed: await storedAccountTokens(ctx, stored) };
		}
		if (lease === "timed-out") {
			throw new EntroAuthError(
				"Timed out waiting for a concurrent provider token refresh",
			);
		}

		const tokens = await refreshAccessToken(presentedRefreshToken, ctx);
		await assertRefreshedIdTokenSubject(ctx, account, tokens.idToken);
		/**
		 * `scope` intentionally omitted. Refresh response may be narrower.
		 *
		 * @see {@link Account.scope}
		 */
		const updatedData: Partial<Account> = {
			accessToken: await setTokenUtil(tokens.accessToken, ctx.context),
			accessTokenExpiresAt: tokens.accessTokenExpiresAt,
			refreshToken: tokens.refreshToken
				? await setTokenUtil(tokens.refreshToken, ctx.context)
				: refreshToken,
			refreshTokenExpiresAt:
				tokens.refreshTokenExpiresAt ?? account.refreshTokenExpiresAt,
			idToken: tokens.idToken
				? await setTokenUtil(tokens.idToken, ctx.context)
				: account.idToken,
		};
		const updatedAccount = account.id
			? await ctx.context.internalAdapter.updateAccount(account.id, updatedData)
			: null;
		return {
			refreshed: {
				tokens: {
					...tokens,
					refreshToken: tokens.refreshToken ?? presentedRefreshToken,
				},
				account: { ...account, ...(updatedAccount ?? updatedData) },
			},
		};
	} finally {
		if (lease === "held") {
			await ctx.context.internalAdapter.deleteVerificationByIdentifier(
				leaseIdentifier,
			);
		}
	}
}

/**
 * Spends an account's stored refresh token with the provider and stores the
 * result, at most once for a stored refresh token across concurrent callers.
 *
 * A provider that rotates refresh tokens refuses a second use of one, and may
 * revoke everything issued from it. Callers racing on one account therefore
 * share a short lease in the verification table, across server instances on
 * one database, and only its holder calls the provider. A caller that finds
 * the stored tokens changed since it read the account returns those, or
 * refreshes from them once when they have run out too.
 */
export async function refreshAccountTokens(
	ctx: GenericEndpointContext,
	input: RefreshInput,
): Promise<RefreshedAccountTokens> {
	const first = await refreshUnderLease(ctx, input);
	if ("refreshed" in first) return first.refreshed;
	const stored = first.storedTokenExpiring;
	const second = await refreshUnderLease(ctx, {
		...input,
		account: stored,
		refreshToken: stored.refreshToken,
	});
	if ("refreshed" in second) return second.refreshed;
	return storedAccountTokens(ctx, second.storedTokenExpiring);
}
