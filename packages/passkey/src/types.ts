import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import type { InferOptionSchema } from "@entro314labs/entro-auth/types";
import type {
	AuthenticationExtensionsClientInputs,
	AuthenticationResponseJSON,
	CredentialDeviceType,
	PublicKeyCredentialHint,
	RegistrationResponseJSON,
	VerifiedAuthenticationResponse,
	VerifiedRegistrationResponse,
} from "@simplewebauthn/server";
import type { schema } from "./schema";

/**
 * @internal
 */
export interface WebAuthnChallengeValue {
	expectedChallenge: string;
	userData: {
		id: string;
		name?: string | undefined;
		displayName?: string | undefined;
	};
	context?: string | null;
}

type Awaitable<T> = T | Promise<T>;

export interface PasskeyRegistrationUser {
	id: string;
	name: string;
	displayName?: string | undefined;
}

export type PasskeyExtensionsResolver =
	| AuthenticationExtensionsClientInputs
	| ((args: {
			ctx: GenericEndpointContext;
	  }) => Awaitable<AuthenticationExtensionsClientInputs | undefined>);

export interface PasskeyRegistrationOptions {
	/**
	 * Require an authenticated session for passkey registration.
	 *
	 * @default true
	 */
	requireSession?: boolean | undefined;
	/**
	 * Resolve the user when session is not available.
	 * Required when `requireSession` is false and no session exists.
	 */
	resolveUser?:
		| ((args: {
				ctx: GenericEndpointContext;
				context?: string | null | undefined;
		  }) => Awaitable<PasskeyRegistrationUser>)
		| undefined;
	/**
	 * Callback after a successful registration verification.
	 * Useful for user linking, auditing, or labeling the passkey.
	 *
	 * Return `userId` to attribute the passkey to a different user. Return `name`
	 * to set the stored label when the client did not provide one; the AAGUID is
	 * available via `verification.registrationInfo?.aaguid`. A non-empty
	 * client-supplied name always takes precedence over the returned `name`;
	 * whitespace-only input is treated as absent.
	 */
	afterVerification?:
		| ((args: {
				ctx: GenericEndpointContext;
				verification: VerifiedRegistrationResponse;
				user: PasskeyRegistrationUser;
				clientData: RegistrationResponseJSON;
				context?: string | null | undefined;
		  }) => Awaitable<{ userId?: string; name?: string } | void>)
		| undefined;
	/**
	 * Optional WebAuthn extensions to include in registration options.
	 */
	extensions?: PasskeyExtensionsResolver | undefined;
	/**
	 * Where the browser should offer to keep the new passkey first, in order of
	 * preference: `"client-device"` (the device in hand: Touch ID, Windows
	 * Hello), `"hybrid"` (a phone, by QR code) or `"security-key"`.
	 *
	 * A hint orders the browser's choices and removes none, unlike
	 * `authenticatorSelection.authenticatorAttachment`. A browser that does not
	 * know hints ignores them. `addPasskey({ hints })` on the client overrides
	 * this for one call.
	 *
	 * @see https://www.w3.org/TR/webauthn-3/#enum-hints
	 */
	hints?: PublicKeyCredentialHint[] | undefined;
	/**
	 * COSE algorithm identifiers to offer for a new passkey, most preferred
	 * first. A passkey registered with any other algorithm is refused.
	 *
	 * The default offers ML-DSA-44 (`-48`), a post-quantum signature, first
	 * when the server runtime can verify it (Node.js 24.7.0 or later, Deno 2.8.2
	 * or later), then EdDSA (`-8`), ES256 (`-7`) and RS256 (`-257`). The
	 * authenticator picks the one it uses. A runtime without ML-DSA cannot
	 * verify an ML-DSA passkey at sign-in, so set `[-8, -7, -257]` if sign-in
	 * may run on one, such as Cloudflare Workers without the
	 * `webcrypto_modern_algorithms` compatibility flag.
	 *
	 * @see https://www.iana.org/assignments/cose/cose.xhtml#algorithms
	 */
	algorithms?: readonly number[] | undefined;
}

export interface PasskeyAuthenticationOptions {
	/**
	 * Optional WebAuthn extensions to include in authentication options.
	 */
	extensions?: PasskeyExtensionsResolver | undefined;
	/**
	 * Where the browser should look for a passkey first when one signs in, in
	 * order of preference: `"client-device"`, `"hybrid"` or `"security-key"`.
	 * A hint orders the browser's choices and removes none.
	 * `signIn.passkey({ hints })` on the client overrides this for one call.
	 *
	 * The second step by passkey (`secondFactor`) is not hinted: it names the
	 * account's own passkeys, which already tells the browser where they are.
	 *
	 * @see https://www.w3.org/TR/webauthn-3/#enum-hints
	 */
	hints?: PublicKeyCredentialHint[] | undefined;
	/**
	 * Callback after a successful authentication verification.
	 */
	afterVerification?:
		| ((args: {
				ctx: GenericEndpointContext;
				verification: VerifiedAuthenticationResponse;
				clientData: AuthenticationResponseJSON;
		  }) => Awaitable<void>)
		| undefined;
}

export interface PasskeyOptions {
	/**
	 * Let a passkey answer the two-factor plugin's second step, after a password.
	 *
	 * An account with two-factor on and a passkey registered is then offered the
	 * passkey beside its other methods, and `twoFactor.enable({ method: "passkey" })`
	 * turns two-factor on for an account whose only second step is a passkey.
	 * Needs the two-factor plugin.
	 *
	 * This is separate from signing in with a passkey alone, which never asks
	 * for a second step.
	 *
	 * @default false
	 */
	secondFactor?: boolean | undefined;
	/**
	 * Never let a passkey open a session by itself. The sign-in routes refuse,
	 * and so does registering with `createSession`. With `secondFactor`, that
	 * makes passkeys a second step only: a security key then proves presence
	 * after a password, and is not a way around one.
	 *
	 * @default false
	 */
	disableSignIn?: boolean | undefined;
	/**
	 * A unique identifier for your website. 'localhost' is okay for
	 * local dev
	 *
	 * @default "localhost"
	 */
	rpID?: string | undefined;
	/**
	 * Human-readable title for your website
	 *
	 * @default "Entro Auth"
	 */
	rpName?: string | undefined;
	/**
	 * The origin, or list of origins, where registrations and authentications
	 * run, without a trailing `/`.
	 *
	 * @default the origin of `baseURL`, plus a frontend origin listed exactly in
	 * `trustedOrigins`. When `rpID` is set and a wildcard in
	 * `baseURL.allowedHosts` covers it, the default is the origin the credential
	 * reports, if an exact `allowedHosts` entry, the `fallback`, or
	 * `trustedOrigins` lists it exactly.
	 */
	origin?: (string | string[] | null) | undefined;
	/**
	 * Allow customization of the authenticatorSelection options
	 * during passkey registration.
	 */
	authenticatorSelection?: AuthenticatorSelectionCriteria | undefined;
	/**
	 * Advanced options
	 */
	advanced?:
		| {
				/**
				 * Cookie name for storing WebAuthn challenge ID during authentication flow
				 *
				 * @default "entro-auth-passkey"
				 */
				webAuthnChallengeCookie?: string;
		  }
		| undefined;
	/**
	 * Schema for the passkey model
	 */
	schema?: InferOptionSchema<typeof schema> | undefined;
	/**
	 * Registration behavior overrides
	 */
	registration?: PasskeyRegistrationOptions | undefined;
	/**
	 * Authentication behavior overrides
	 */
	authentication?: PasskeyAuthenticationOptions | undefined;
}

export type Passkey = {
	id: string;
	name?: string | undefined;
	publicKey: string;
	userId: string;
	credentialID: string;
	counter: number;
	deviceType: CredentialDeviceType;
	backedUp: boolean;
	transports?: string | undefined;
	createdAt: Date;
	aaguid?: string | undefined;
};
