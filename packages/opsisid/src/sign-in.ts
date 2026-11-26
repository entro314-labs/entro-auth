import { createPlaceholderEmail } from "@entro314labs/entro-auth-core/utils/email";
import type {
	GenericOAuthConfig,
	GenericOAuthUserInfo,
} from "@entro314labs/entro-auth/plugins/generic-oauth";
import { decodeJwt } from "jose";
import { idTokenClaimsSchema, SIGN_IN_PURPOSE } from "./claims";

export interface OpsisIDSignInOptions {
	/** OpsisID's issuer URL, such as `https://opsisid.com`. */
	issuer: string;
	/** Your OpsisID workspace ID, shown under Settings → Sign in with OpsisID. */
	clientId: string;
	/** Your OpsisID API key. */
	clientSecret: string;
	/**
	 * The country whose eIDs are offered, ISO 3166-1 alpha-2 (`"PL"`). Leave it
	 * out to choose per sign-in with
	 * `signIn.social({ provider: "opsisid", additionalParams: { country } })`.
	 */
	country?: string | undefined;
	/** Defaults to `{baseURL}/callback/opsisid`; register it in OpsisID. */
	redirectURI?: string | undefined;
	disableSignUp?: boolean | undefined;
	disableImplicitSignUp?: boolean | undefined;
}

/**
 * The local part of the placeholder address: a hash of the subject, since
 * addresses are compared in lower case and subjects are not.
 */
async function emailIdentifier(sub: string) {
	const digest = await globalThis.crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(sub),
	);
	return Array.from(new Uint8Array(digest).slice(0, 20), (b) =>
		b.toString(16).padStart(2, "0"),
	).join("");
}

/**
 * Sign in with an EU eID through OpsisID, as a Generic OAuth provider.
 *
 * The person proves who they are with their country's eID; the app learns a
 * subject that stands for them (the same at every sign-in, and unrelated to
 * the subject another OpsisID workspace sees) and no name, birth date or ID
 * number unless OpsisID granted the workspace a disclosure. The user gets a
 * placeholder email address, unverified, which the app can replace.
 *
 * @example
 * ```ts
 * import { genericOAuth } from "@entro314labs/entro-auth/plugins/generic-oauth";
 * import { opsisidSignIn } from "@entro314labs/entro-auth-opsisid";
 *
 * export const auth = entroAuth({
 *   plugins: [
 *     genericOAuth({
 *       config: [
 *         opsisidSignIn({
 *           issuer: "https://opsisid.com",
 *           clientId: process.env.OPSISID_CLIENT_ID!,
 *           clientSecret: process.env.OPSISID_API_KEY!,
 *         }),
 *       ],
 *     }),
 *   ],
 * });
 * ```
 */
export function opsisidSignIn(
	options: OpsisIDSignInOptions,
): GenericOAuthConfig<"opsisid"> {
	const issuer = options.issuer.replace(/\/$/, "");
	return {
		providerId: "opsisid",
		name: "OpsisID",
		discoveryUrl: `${issuer}/.well-known/openid-configuration`,
		clientId: options.clientId,
		clientSecret: options.clientSecret,
		authentication: "basic",
		scopes: ["openid"],
		pkce: true,
		pushedAuthorizationRequest: true,
		requireIdTokenVerification: true,
		redirectURI: options.redirectURI,
		disableSignUp: options.disableSignUp,
		disableImplicitSignUp: options.disableImplicitSignUp,
		authorizationUrlParams: {
			purpose: SIGN_IN_PURPOSE,
			...(options.country ? { country: options.country } : {}),
		},
		// Generic OAuth has verified the ID token's signature, issuer, audience
		// and nonce before this runs.
		async getUserInfo(tokens): Promise<GenericOAuthUserInfo | null> {
			if (!tokens.idToken) return null;
			const parsed = idTokenClaimsSchema.safeParse(decodeJwt(tokens.idToken));
			if (!parsed.success) return null;
			const claims = parsed.data;
			// The purpose is signed by OpsisID. A request whose parameters were
			// changed to verify a known user carries that user's reference as
			// its subject, so only an approved sign-in may sign anyone in.
			if (
				claims.opsisid.purpose !== SIGN_IN_PURPOSE ||
				claims.opsisid.outcome !== "approved"
			) {
				return null;
			}
			const name = [claims.given_name, claims.family_name]
				.filter(Boolean)
				.join(" ");
			return {
				id: claims.sub,
				sub: claims.sub,
				email: createPlaceholderEmail({
					identifier: await emailIdentifier(claims.sub),
					namespace: "opsisid",
				}),
				emailVerified: false,
				name,
				acr: claims.acr,
			};
		},
	};
}
