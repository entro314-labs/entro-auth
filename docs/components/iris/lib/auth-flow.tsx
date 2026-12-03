"use client";

import { useState } from "react";

/**
 * What the sign-in blocks share: the contract between a block and the auth backend an app wires to
 * it, and the single sign-on marks.
 *
 * A block calls a handler and waits for its promise. A handler throws an `Error` to stop the step:
 * the block shows the error's message beside the field or button that started it.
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
 * A second step after the first credential was accepted. Three take a code. `passkey` takes none:
 * the block calls its handler with an empty code and the handler runs the ceremony.
 */
export type SecondFactorMethod = "totp" | "otp" | "backup-code" | "passkey";

/**
 * What a sign-in handler resolves with.
 *
 * - `{ account }`, or an empty object: signed in.
 * - `{ secondFactor }`: the credential was right and one more step is needed; the list is the ways to
 *   take it, the first one shown first.
 * - Nothing: signed in, except from a single sign-on handler, where it means the browser is leaving
 *   for the provider and the block keeps its button busy.
 */
export type AuthResult =
	| void
	| { account?: AuthAccount }
	| { secondFactor: SecondFactorMethod[] };

export function isSecondFactor(
	result: AuthResult,
): result is { secondFactor: SecondFactorMethod[] } {
	return !!result && "secondFactor" in result;
}

/**
 * What a sign-up handler resolves with.
 *
 * - `{ account }`, an empty object or nothing: the account is ready. From a single sign-on handler,
 *   nothing means the browser is leaving for the provider.
 * - `{ confirmEmail }`: the account waits for its address to be confirmed, by the `link` in the email
 *   or by the `code` it carries, which the block then asks for.
 */
export type SignUpResult =
	| void
	| { account?: AuthAccount }
	| { confirmEmail: "link" | "code" };

/**
 * A way someone who is signed in can prove it is them, when a change asks for it. `passkey` takes
 * no value, and its handler is called with an empty one. `email-code` is a code sent to the
 * account's own address, which is what an account without a password has.
 */
export type IdentityWay =
	| "password"
	| "email-code"
	| "totp"
	| "backup-code"
	| "passkey";

/**
 * Whether a handler's error is the server asking for that proof first, because the session signed
 * in too long ago for the change. A handler says so by throwing an `Error` named
 * `IdentityRequired`; a block that can ask "is it you?" then asks, and makes the change again.
 */
export function isIdentityRequired(error: unknown) {
	return error instanceof Error && error.name === "IdentityRequired";
}

/** An organization a person is the only owner of, as the server names it. */
export interface OwnedOrganization {
	id: string;
	name: string;
}

/**
 * What a delete-account handler resolves with.
 *
 * - Nothing: the account is deleted.
 * - `{ confirmByEmail }`: a link went to the account's address, and the account is deleted once it is
 *   opened.
 * - `{ soleOwnerOf }`: nothing is deleted yet. The account is the only owner of these organizations,
 *   which would be left with nobody to manage them. The block shows them, and calls the handler
 *   again with their ids once the person accepts that.
 */
export type DeleteAccountResult =
	| void
	| { confirmByEmail: true }
	| { soleOwnerOf: OwnedOrganization[] };

/** The message a handler threw, or the fallback when it threw none. */
export function authErrorMessage(error: unknown, fallback: string) {
	return error instanceof Error && error.message ? error.message : fallback;
}

/** One action at a time per section, with the message of the one that failed. */
export function useAuthTask(fallback: string) {
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState("");
	async function run(key: string, task: () => Promise<unknown>) {
		if (busy) return false;
		setBusy(key);
		setError("");
		try {
			await task();
			return true;
		} catch (err) {
			setError(authErrorMessage(err, fallback));
			return false;
		} finally {
			setBusy(null);
		}
	}
	return { busy, error, setError, run };
}

/** The official four-colour Google "G". */
function GoogleLogo() {
	return (
		<svg
			className="flex-none"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			aria-hidden="true"
		>
			<path
				fill="#4285F4"
				d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
			/>
			<path
				fill="#34A853"
				d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
			/>
			<path
				fill="#FBBC05"
				d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
			/>
			<path
				fill="#EA4335"
				d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
			/>
		</svg>
	);
}

/** Apple, GitHub and Facebook ship monochrome marks, drawn in currentColor. */
const monochromeMarks: Record<Exclude<AuthProvider, "Google">, string> = {
	Apple:
		"M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701",
	GitHub:
		"M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
	Facebook:
		"M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
};

/** A provider's mark at 16 px, for a single sign-on button. */
export function ProviderMark({ provider }: { provider: AuthProvider }) {
	if (provider === "Google") return <GoogleLogo />;
	return (
		<svg
			className="flex-none"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			fill="currentColor"
			aria-hidden="true"
		>
			<path d={monochromeMarks[provider]} />
		</svg>
	);
}
