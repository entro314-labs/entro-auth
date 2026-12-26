import type { GenericEndpointContext } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { grantAuthorizationDetails } from "./authorization-details";
import type { OAuthAuthorizationDetail } from "./types";
import type { Awaitable } from "./types/helpers";

/**
 * An RFC 9396 authorization details type an ID-JAG may carry. `Input` is what
 * is known about the request besides the detail.
 */
export interface OAuthIdJagAuthorizationDetailsType<Input> {
	/**
	 * Checks one detail and returns the detail to grant, or nothing to refuse
	 * the whole request. The argument is untrusted: check every field, and
	 * refuse unknown fields, invalid values, and missing required fields
	 * (RFC 9396 §5).
	 *
	 * Only the returned value is granted, as plain JSON. The request is refused
	 * when it leaves out anything the detail has: the `type` must be the same,
	 * every field must be there at every depth and not turned into `null`, every
	 * plain value of a list must be in the returned list, and an object or list
	 * in a list must be matched by one at the same position. The order and
	 * repetition of a list's plain values are not compared. The value of a field
	 * may differ, so a value you normalize is yours to keep equivalent. You may
	 * add fields and list entries.
	 *
	 * Before the call, a detail is refused when it has a number JSON cannot
	 * carry exactly (not finite, `-0`, or an integer beyond 2^53 - 1) or a field
	 * named `__proto__`, `constructor` or `prototype`. So is one you return.
	 * Digits past the precision of a double are already lost, so use strings
	 * for amounts.
	 *
	 * @example
	 * ```ts
	 * // A `z.strictObject`, so unknown fields fail.
	 * validate: (detail) => chatRead.safeParse(detail).data,
	 * ```
	 */
	validate: (
		detail: OAuthAuthorizationDetail,
		input: Input,
		ctx: GenericEndpointContext,
	) => Awaitable<OAuthAuthorizationDetail | false | null | undefined>;
}

/** Declared types, keyed by `type`. */
export type OAuthIdJagAuthorizationDetailsTypes<Input> = Record<
	string,
	OAuthIdJagAuthorizationDetailsType<Input>
>;

/** Throws when `authorizationDetailsTypes` is set but declares nothing. */
export function assertDetailsTypes(types: object | undefined, option: string) {
	if (types && Object.keys(types).length === 0) {
		throw new EntroAuthError(
			`${option}.authorizationDetailsTypes cannot be empty; leave it out to refuse authorization_details`,
		);
	}
}

/** What a request is told about details that fail a check. */
export const INVALID_DETAILS =
	"authorization_details is malformed, has an unsupported type, or is invalid for its type";

/**
 * Checks the details of an ID-JAG or of the request for one, and returns what
 * the declared types grant. `invalid` throws the caller's error.
 */
export async function grantIdJagDetails<Input>(
	details: unknown,
	rules: {
		types: OAuthIdJagAuthorizationDetailsTypes<Input> | undefined;
		allowedTypes?: readonly string[];
		input: Input;
		ctx: GenericEndpointContext;
		invalid: () => never;
	},
): Promise<OAuthAuthorizationDetail[]> {
	const granted = await grantAuthorizationDetails(details, {
		types: rules.types,
		allowedTypes: rules.allowedTypes,
		validate: (type, detail) => type.validate(detail, rules.input, rules.ctx),
		invalid: rules.invalid,
	});
	// An empty list names no location; leaving it out would name all.
	if (granted.some((detail) => detail.locations?.length === 0)) {
		return rules.invalid();
	}
	return granted;
}

/** Every location the details name. */
export function locationsOf(details: OAuthAuthorizationDetail[]): string[] {
	return details.flatMap((detail) => detail.locations ?? []);
}
