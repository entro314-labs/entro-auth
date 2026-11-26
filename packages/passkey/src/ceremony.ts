import { WebAuthnError } from "@simplewebauthn/browser";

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

/**
 * Reads how a ceremony ended from what it threw. Anything else it threw is a
 * failure: a browser without WebAuthn, a domain the passkey is not for, an
 * authenticator that cannot do what was asked.
 */
export function passkeyCeremonyEnd(
	error: unknown,
): PasskeyCeremonyEnd | undefined {
	if (!(error instanceof WebAuthnError)) return undefined;
	return Object.hasOwn(ENDS, error.code) ? ENDS[error.code] : undefined;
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
