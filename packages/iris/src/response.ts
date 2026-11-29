import type { AuthResult } from "./contract";
import { IDENTITY_REQUIRED } from "./contract";

/** What every call of an Entro Auth client resolves with. */
export interface ClientResponse<Data> {
	data: Data | null;
	error: {
		message?: string | undefined;
		statusText?: string;
		code?: string | undefined;
		/** With `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION`: the organizations meant. */
		organizations?: { id: string; name: string }[] | undefined;
	} | null;
}

/**
 * What the server answers when a change needs a session that signed in
 * recently (`session.freshAge`), and this one signed in too long ago.
 */
const SESSION_NOT_FRESH = "SESSION_NOT_FRESH";

/** What a sign-in call answers with, as far as the handlers read it. */
export interface SignInData {
	user?: { name: string; email: string; image?: string | null | undefined };
	/** Set by the two-factor plugin when the account needs a second step. */
	twoFactorRedirect?: boolean;
	twoFactorMethods?: string[];
	/** Whether the account holds backup codes to fall back on. */
	twoFactorBackupCodes?: boolean;
}

/**
 * The data of a client call, or its error thrown for the block to show.
 *
 * When the error is the server asking for a session that signed in recently,
 * the error is named `IdentityRequired`, which a block that can ask "is it
 * you?" answers in place. An app that passed `onSessionNotFresh` handles it
 * its own way: it is told, and the error keeps its plain name.
 */
export function unwrap<Data>(
	response: ClientResponse<Data>,
	onSessionNotFresh?: () => void,
): Data | null {
	if (response.error) {
		const error = new Error(
			response.error.message || response.error.statusText || "Request failed",
		);
		if (response.error.code === SESSION_NOT_FRESH) {
			if (onSessionNotFresh) onSessionNotFresh();
			else error.name = IDENTITY_REQUIRED;
		}
		throw error;
	}
	return response.data;
}

/**
 * Reads a sign-in answer: one more step, or the account that signed in. An
 * account without a name, as a first sign in with an emailed code creates, is
 * left to the block, which names it from the address.
 */
export function toResult(data: SignInData | null): AuthResult {
	if (data?.twoFactorRedirect) {
		const answered = data.twoFactorMethods ?? [];
		// The block opens the first one. A passkey goes first: it takes no
		// typing, and opening the sent code would email one nobody asked for.
		const offered = (["passkey", "totp", "otp"] as const).filter((method) =>
			answered.includes(method),
		);
		// Backup codes come with an authenticator app or a passkey setup, so the
		// server says whether the account holds any.
		return {
			secondFactor: data.twoFactorBackupCodes
				? [...offered, "backup-code"]
				: offered,
		};
	}
	const user = data?.user;
	if (!user?.name) return {};
	return {
		account: {
			name: user.name,
			email: user.email,
			...(user.image ? { photo: user.image } : {}),
		},
	};
}
