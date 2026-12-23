import type { AuthContext } from "../types";
import { base64Url } from "./base64";
import { createHash } from "./hash";

const RESET_PASSWORD_PREFIX = "reset-password:";

/** The length of a password reset token, as `generateId` makes it. */
export const RESET_PASSWORD_TOKEN_LENGTH = 24;

/**
 * Every reset token is `generateId(RESET_PASSWORD_TOKEN_LENGTH)`. A value of
 * another shape is not one this server sent, so it is refused before any
 * lookup; a stored hash, which is longer, never passes for a token.
 */
const RESET_PASSWORD_TOKEN_PATTERN = new RegExp(
	`^[a-zA-Z0-9]{${RESET_PASSWORD_TOKEN_LENGTH}}$`,
);

/**
 * The identifier a password reset token is stored under: its SHA-256, so the
 * verification store never holds the value that was sent.
 */
export async function getResetPasswordIdentifier(
	token: string,
): Promise<string> {
	const hash = await createHash("SHA-256").digest(
		new TextEncoder().encode(token),
	);
	return `${RESET_PASSWORD_PREFIX}${base64Url.encode(new Uint8Array(hash), { padding: false })}`;
}

/**
 * The verification a password reset token belongs to, with the identifier it
 * is stored under, or `null`.
 *
 * A token sent before tokens were hashed is stored as it was sent. Those are
 * still found, so a link sent before an upgrade works until it expires.
 */
export async function findResetPasswordVerification(
	internalAdapter: Pick<
		AuthContext["internalAdapter"],
		"findVerificationValue"
	>,
	token: string,
) {
	if (!RESET_PASSWORD_TOKEN_PATTERN.test(token)) return null;
	const identifier = await getResetPasswordIdentifier(token);
	const verification = await internalAdapter.findVerificationValue(identifier);
	if (verification) {
		return { identifier, verification };
	}
	const legacyIdentifier = `${RESET_PASSWORD_PREFIX}${token}`;
	const legacyVerification =
		await internalAdapter.findVerificationValue(legacyIdentifier);
	if (legacyVerification) {
		return { identifier: legacyIdentifier, verification: legacyVerification };
	}
	return null;
}
