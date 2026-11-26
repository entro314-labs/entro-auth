import type {
	AuthenticationResponseJSON,
	PublicKeyCredentialCreationOptionsJSON,
	PublicKeyCredentialRequestOptionsJSON,
	RegistrationResponseJSON,
} from "@simplewebauthn/browser";
import { WebAuthnError } from "@simplewebauthn/browser";

/**
 * What runs a passkey ceremony in place of the browser: an app with no
 * `navigator.credentials`, such as a React Native app, hands in the calls to
 * its platform's own sheet. Both take the options as the server generated them
 * and answer what the server verifies.
 *
 * To say the person closed the sheet, or that the device already holds a
 * passkey of the account, throw {@link passkeyCeremonyEnded}. Anything else
 * thrown is reported as a failure.
 */
export interface PasskeyCeremony {
	create(
		options: PublicKeyCredentialCreationOptionsJSON,
	): Promise<RegistrationResponseJSON>;
	get(
		options: PublicKeyCredentialRequestOptionsJSON,
	): Promise<AuthenticationResponseJSON>;
}

/**
 * Why a passkey ceremony ended without an answer when nothing failed:
 *
 * - `"cancelled"`: the person closed the browser's sheet, let it time out, or
 *   the device had no passkey to offer. Browsers report the three alike, on
 *   purpose, so a page cannot learn which passkeys a device holds.
 * - `"already-registered"`: the device already holds a passkey of this
 *   account, so it made no second one.
 */
export type PasskeyCeremonyEnd = "cancelled" | "already-registered";

/**
 * How the browser's WebAuthn calls report each ending. A `NotAllowedError`
 * is passed through under a code of its own.
 *
 * @see https://www.w3.org/TR/webauthn-3/#sctn-privacy-considerations-client
 */
const ENDS: Record<string, PasskeyCeremonyEnd> = {
	ERROR_CEREMONY_ABORTED: "cancelled",
	ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY: "cancelled",
	ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED: "already-registered",
};

const ENDED = "passkeyCeremonyEnd";

/**
 * The error a {@link PasskeyCeremony} throws to say its sheet ended without an
 * answer and nothing failed.
 *
 * @example
 * ```ts
 * const answer = await Passkeys.get(options);
 * if (answer === null) throw passkeyCeremonyEnded("cancelled");
 * ```
 */
export function passkeyCeremonyEnded(end: PasskeyCeremonyEnd): Error {
	return Object.assign(
		new Error(
			end === "cancelled"
				? "The passkey sheet was closed."
				: "This device already holds a passkey of the account.",
		),
		{ [ENDED]: end },
	);
}

/**
 * Reads how a ceremony ended from what it threw. Anything else it threw is a
 * failure: a browser without WebAuthn, a domain the passkey is not for, an
 * authenticator that cannot do what was asked.
 */
export function passkeyCeremonyEnd(
	error: unknown,
): PasskeyCeremonyEnd | undefined {
	if (error instanceof WebAuthnError) {
		return Object.hasOwn(ENDS, error.code) ? ENDS[error.code] : undefined;
	}
	if (error instanceof Error && ENDED in error) {
		const end = error[ENDED];
		return end === "cancelled" || end === "already-registered"
			? end
			: undefined;
	}
	return undefined;
}

/**
 * Reads how the ceremony ended from the `error` a passkey call of the client
 * returned: `addPasskey`, `signIn.passkey` or `verifySecondFactor`. It is
 * `undefined` for a failure, and for an error the server answered with.
 *
 * @example
 * ```ts
 * const { error } = await authClient.passkey.addPasskey();
 * if (getPasskeyCeremonyEnd(error) === "cancelled") return; // nothing to say
 * ```
 */
export function getPasskeyCeremonyEnd(
	error: unknown,
): PasskeyCeremonyEnd | undefined {
	if (typeof error !== "object" || error === null || !("reason" in error)) {
		return undefined;
	}
	return error.reason === "cancelled" || error.reason === "already-registered"
		? error.reason
		: undefined;
}
