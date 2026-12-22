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
 * A way someone who is signed in can prove it is them, for the "is it you?"
 * step of the `AccountSecurity` block. `passkey` takes no value, and its
 * handler is called with an empty one.
 */
export type IdentityWay =
	| "password"
	| "email-code"
	| "totp"
	| "backup-code"
	| "passkey";

/**
 * The `name` of the error a handler throws when the server refused a change
 * because the session signed in too long ago. A block that can ask "is it
 * you?" reads it, asks, and repeats the change.
 */
export const IDENTITY_REQUIRED = "IdentityRequired";

/** An organization a person is the only owner of, as the server names it. */
export interface OwnedOrganization {
	id: string;
	name: string;
}

/**
 * What a delete-account handler resolves with: nothing once the account is
 * deleted, `confirmByEmail` when a link to confirm went to its address, and
 * `soleOwnerOf` when nothing is deleted yet because these organizations would
 * be left without an owner. The block then asks, and calls the handler again
 * with their ids.
 */
export type DeleteAccountResult =
	| void
	| { confirmByEmail: true }
	| { soleOwnerOf: OwnedOrganization[] };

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

/** The `name` of an error about one field of a block's form. */
export const FIELD_ERROR = "FieldError";

/**
 * An error about one field of a form: a block with a field of that name shows
 * the message under it, and any other block as the form's error.
 */
export interface FieldError extends Error {
	name: "FieldError";
	field: string;
}

/** An error the block shows under `field`. */
export function fieldError(field: string, message: string): FieldError {
	const name: FieldError["name"] = FIELD_ERROR;
	return Object.assign(new Error(message), { name, field });
}
