import type { GenericEndpointContext } from "@entro-auth/core";
import type {
	OAuthAuthorizationDetail,
	SchemaClient,
	Scope,
} from "@entro-auth/oauth-provider";
import { validateAuthorizationDetails } from "@entro-auth/oauth-provider/internal";
import { CIBA_ERROR_CODES, oauthError } from "./error-codes";
import type { ResolvedCibaOptions } from "./types";

/** Fails a request with `invalid_authorization_details` (RFC 9396 §5). */
export const invalidAuthorizationDetails = (): never =>
	oauthError(
		"invalid_authorization_details",
		CIBA_ERROR_CODES.INVALID_AUTHORIZATION_DETAILS.message,
	);

/**
 * Checks authorization details against the configured types, running each
 * type's `validate`.
 */
export function validateCibaDetails(
	details: unknown,
	input: {
		options: ResolvedCibaOptions;
		client: SchemaClient<Scope[]>;
		ctx: GenericEndpointContext;
		/** When set, each detail's type must be among these. */
		allowedTypes?: string[];
	},
): Promise<OAuthAuthorizationDetail[]> {
	return validateAuthorizationDetails(details, {
		types: input.options.authorizationDetailsTypes,
		allowedTypes: input.allowedTypes,
		accept: async (type, detail) =>
			(await type.validate(detail, { client: input.client }, input.ctx))
				? detail
				: undefined,
		invalid: invalidAuthorizationDetails,
	});
}

/** Serializes details for the `cibaRequest.authorizationDetails` column. */
export function storeAuthorizationDetails(
	details: OAuthAuthorizationDetail[] | undefined,
): string | null {
	return details?.length ? JSON.stringify(details) : null;
}

/** Reads the stored details; `undefined` when the request has none. */
export function readAuthorizationDetails(
	stored: string | null | undefined,
): OAuthAuthorizationDetail[] | undefined {
	return stored
		? (JSON.parse(stored) as OAuthAuthorizationDetail[])
		: undefined;
}
