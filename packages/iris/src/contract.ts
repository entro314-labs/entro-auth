/**
 * The contract of the Iris UI auth blocks (`@/lib/auth-flow` there). Iris UI is
 * copied into an app, so these types are repeated here and not imported; the
 * two are compared by `pnpm check:seam`.
 */

/** A single sign-on provider a block can offer. */
export type AuthProvider = "Google" | "Apple" | "GitHub" | "Facebook";

/** The person a sign in resolved to. */
export interface AuthAccount {
	name: string;
	email: string;
	photo?: string;
}

/**
 * A second step after the first credential was accepted. Three take a code;
 * `passkey` takes none, and its handler is called with an empty one.
 */
export type SecondFactorMethod = "totp" | "otp" | "backup-code" | "passkey";

/**
 * What a handler resolves with: an account when signed in, `secondFactor` when
 * one more step is needed. Nothing from a single sign-on handler means the
 * browser is leaving for the provider.
 */
export type AuthResult =
	| void
	| { account?: AuthAccount }
	| { secondFactor: SecondFactorMethod[] };

/**
 * What a sign-up handler resolves with: nothing or an account when it is ready,
 * `confirmEmail` when the address has to be confirmed first, by the link in the
 * email or by the code it carries.
 */
export type SignUpResult =
	| void
	| { account?: AuthAccount }
	| { confirmEmail: "link" | "code" };
