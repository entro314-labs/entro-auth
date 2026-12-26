import type { AuthContext, GenericEndpointContext } from "@entro-auth/core";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { verifyWithSecrets } from "@entro-auth/core/utils/secrets";
import * as z from "zod";
import { constantTimeEqual } from "../crypto";
import type { Account, Verification } from "../types";
import { logFailure } from "./password";

/**
 * A verification value for a user that ends with the user's password. It
 * records the password it was issued under, so replacing that password by any
 * route voids it, wherever verification values are stored: a password reset
 * link, and the challenge of a sign-in that got past the password.
 */
const passwordBoundSchema = z
	.object({
		userId: z.string(),
		passwordDigest: z.string(),
	})
	.strict();

function digestPassword(secret: string, password: string | null | undefined) {
	return createHMAC("SHA-256", "base64urlnopad").sign(secret, password ?? "");
}

/**
 * Keeps the hash a sign-in checked its password against, for what the same
 * call goes on to issue. Read again later, it may be a new password's.
 */
export function rememberVerifiedPassword(
	ctx: GenericEndpointContext,
	hash: string,
): void {
	const record = ctx.context.sessionCookieRecord;
	if (record) record.verifiedPassword = hash;
}

/** The value to store for a user, bound to `password`: the hash they have now. */
export async function bindToPassword(
	ctx: AuthContext,
	userId: string,
	password: string | null | undefined,
): Promise<string> {
	return JSON.stringify({
		userId: String(userId),
		passwordDigest: await digestPassword(ctx.secret, password),
	} satisfies z.infer<typeof passwordBoundSchema>);
}

/**
 * Reads a stored value. Rows written before they recorded the password hold
 * the bare user id.
 */
export function parsePasswordBound(
	verification: Pick<Verification, "value" | "createdAt">,
) {
	const legacy = {
		userId: verification.value,
		passwordDigest: undefined,
		issuedAt: verification.createdAt,
	};
	try {
		const parsed = passwordBoundSchema.safeParse(
			JSON.parse(verification.value),
		);
		return parsed.data ?? legacy;
	} catch {
		return legacy;
	}
}

/** Whether the user still has the password the value was issued under. */
export async function isPasswordCurrent(
	ctx: AuthContext,
	bound: ReturnType<typeof parsePasswordBound>,
): Promise<boolean> {
	return isBoundToPassword(
		ctx,
		bound,
		await ctx.internalAdapter.findCredentialAccount(bound.userId),
	);
}

/** The same for an account that was read already. */
export async function isBoundToPassword(
	ctx: AuthContext,
	bound: ReturnType<typeof parsePasswordBound>,
	account: Account | null,
): Promise<boolean> {
	// A legacy value has no digest, so it stands only if the password was not
	// written after it was issued.
	if (bound.passwordDigest === undefined) {
		return !account || bound.issuedAt > account.updatedAt;
	}
	const { passwordDigest } = bound;
	const current = await verifyWithSecrets(ctx.secretConfig, async (secret) =>
		constantTimeEqual(
			await digestPassword(secret, account?.password),
			passwordDigest,
		),
	);
	return current !== null;
}

/**
 * Whether a password that was checked against `hash` is still the user's. Ask
 * it once more after a sign-in made its session: a password that was replaced
 * in between revoked the sessions it found, and this one came too late.
 *
 * Another hash can be the same password's, where an application upgrades the
 * hash as somebody signs in. The password is checked against it then.
 */
export async function isVerifiedPasswordCurrent(
	ctx: GenericEndpointContext,
	userId: string,
	{ hash, password }: { hash: string; password: string },
): Promise<boolean> {
	const { internalAdapter, password: hasher } = ctx.context;
	const value = await bindToPassword(ctx.context, userId, hash);
	const bound = parsePasswordBound({ value, createdAt: new Date() });
	if (await isPasswordCurrent(ctx.context, bound)) return true;
	const current = (await internalAdapter.findCredentialAccount(userId))
		?.password;
	if (!current || !(await hasher.verify({ hash: current, password }))) {
		return false;
	}
	rememberVerifiedPassword(ctx, current);
	return true;
}

/**
 * Ends the session of a sign-in that does not go through. Its token was given
 * to nobody, so one that stays is of no use to anybody, and ends in its time:
 * where the deletion fails, and where a `session.delete.before` hook keeps it.
 * Either is logged, and never takes the place of the sign-in's own answer.
 */
export async function deleteUnissuedSession(
	ctx: GenericEndpointContext,
	token: string,
): Promise<void> {
	const { internalAdapter, logger } = ctx.context;
	try {
		await internalAdapter.deleteSession(token);
		if (await internalAdapter.findSession(token)) {
			logger.warn(
				"A session.delete.before hook kept the session of a sign-in that was refused",
			);
		}
	} catch (error) {
		logFailure(
			ctx,
			"Failed to delete the session of a sign-in that was refused or failed",
			error,
		);
	}
}

/**
 * Takes a last look before a session that was just made is given out, and
 * deletes it when it is not to be. That goes for a look that fails as well:
 * nobody was given the session, and nothing else would end it.
 */
export async function isSessionToKeep(
	ctx: GenericEndpointContext,
	token: string,
	look: () => Promise<boolean>,
): Promise<boolean> {
	let keep = false;
	try {
		keep = await look();
	} finally {
		if (!keep) await deleteUnissuedSession(ctx, token);
	}
	return keep;
}
