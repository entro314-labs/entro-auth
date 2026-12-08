import type { AuthContext, LiteralString } from "@entro314labs/entro-auth-core";
import { symmetricDecrypt, symmetricEncrypt } from "../crypto";

/**
 * Whether provider tokens are stored encrypted: on unless
 * `account.encryptOAuthTokens` is `false`.
 */
function encryptsOAuthTokens(ctx: AuthContext) {
	return ctx.options.account?.encryptOAuthTokens !== false;
}

/** An envelope written with versioned secrets: `$ba$<version>$<hex>`. */
function isEnvelope(token: string) {
	return token.startsWith("$ba$");
}

/**
 * Bare-hex ciphertext carries a 24-byte nonce and a 16-byte tag before at
 * least one byte of data, so anything shorter, or not hex, is a plain token.
 */
function mayBeBareCiphertext(token: string) {
	return (
		token.length >= 82 && token.length % 2 === 0 && /^[0-9a-f]+$/i.test(token)
	);
}

export async function decryptOAuthToken<T extends string | null | undefined>(
	token: T,
	ctx: AuthContext,
): Promise<T | string> {
	if (!token || !encryptsOAuthTokens(ctx)) return token;
	if (isEnvelope(token)) {
		return symmetricDecrypt({ key: ctx.secretConfig, data: token });
	}
	if (!mayBeBareCiphertext(token)) return token;
	// A token stored before encryption was on can itself be long hex. The
	// authentication tag makes decrypting a plain token fail rather than
	// return a wrong value, so a failure here means the token is plain.
	return symmetricDecrypt({ key: ctx.secretConfig, data: token }).catch(
		() => token,
	);
}

export function setTokenUtil(
	token: string | null | undefined,
	ctx: AuthContext,
) {
	if (encryptsOAuthTokens(ctx) && token) {
		return symmetricEncrypt({
			key: ctx.secretConfig,
			data: token,
		});
	}
	return token;
}

/**
 * Encrypts the tokens of an account record when `account.encryptOAuthTokens` is on.
 *
 * @internal
 */
export async function encryptAccountTokens(
	tokens: {
		accessToken?: string | null | undefined;
		refreshToken?: string | null | undefined;
		idToken?: string | null | undefined;
	},
	ctx: AuthContext,
) {
	return {
		accessToken: await setTokenUtil(tokens.accessToken, ctx),
		refreshToken: await setTokenUtil(tokens.refreshToken, ctx),
		idToken: await setTokenUtil(tokens.idToken, ctx),
	};
}

export function getOAuthCallbackPath(provider: {
	id: LiteralString;
	callbackPath?: string | undefined;
}) {
	if (!provider.callbackPath) {
		return `/callback/${provider.id}`;
	}
	return provider.callbackPath.startsWith("/")
		? provider.callbackPath
		: `/${provider.callbackPath}`;
}
