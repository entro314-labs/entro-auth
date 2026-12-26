import type { GenericEndpointContext } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import {
	exceedsAuthorizationDetailsLength,
	readAuthorizationDetail,
	validateAuthorizationDetails,
} from "./authorization-details";
import { findCoveringResource } from "./resource-locations";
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
	 * Only the returned value is granted. It must keep the `type` and every
	 * field the detail has, so that nothing is left out unnoticed.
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

const MAX_DETAILS = 64;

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
	if (
		!Array.isArray(details) ||
		details.length === 0 ||
		details.length > MAX_DETAILS ||
		exceedsAuthorizationDetailsLength(JSON.stringify(details))
	) {
		return rules.invalid();
	}
	return validateAuthorizationDetails(details, {
		types: rules.types,
		allowedTypes: rules.allowedTypes,
		accept: async (type, detail) => {
			const result = await type.validate(
				structuredClone(detail),
				rules.input,
				rules.ctx,
			);
			if (!result) return undefined;
			// Read back as the plain JSON the token will carry.
			const granted = readAuthorizationDetail(
				JSON.parse(JSON.stringify(result)),
			);
			const keepsRequest =
				granted?.type === detail.type &&
				Object.keys(detail).every((field) => Object.hasOwn(granted, field));
			// An empty list names no location, and leaving it out would name all.
			return keepsRequest && granted.locations?.length !== 0
				? granted
				: undefined;
		},
		invalid: rules.invalid,
	});
}

/** The first location of `details` that no resource in `identifiers` covers. */
export function findUncoveredLocation(
	details: OAuthAuthorizationDetail[],
	identifiers: readonly string[],
): string | undefined {
	return details
		.flatMap((detail) => detail.locations ?? [])
		.find((location) => !findCoveringResource(location, identifiers));
}
