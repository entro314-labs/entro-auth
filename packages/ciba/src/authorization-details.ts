import type { GenericEndpointContext } from "@entro-auth/core";
import type {
	OAuthAuthorizationDetail,
	SchemaClient,
	Scope,
} from "@entro-auth/oauth-provider";
import { grantAuthorizationDetails } from "@entro-auth/oauth-provider/internal";
import { CIBA_ERROR_CODES, oauthError } from "./error-codes";
import type {
	CibaAuthorizationDetailsType,
	ResolvedCibaOptions,
} from "./types";

/** Fails a request with `invalid_authorization_details` (RFC 9396 §5). */
export const invalidAuthorizationDetails = (): never =>
	oauthError(
		"invalid_authorization_details",
		CIBA_ERROR_CODES.INVALID_AUTHORIZATION_DETAILS.message,
	);

const loggedTypes = new WeakSet<CibaAuthorizationDetailsType>();

/**
 * Whether a `validate` answered `true` or `false`, as it did before it had to
 * return the detail. Code that is not type-checked can still do so.
 */
function isBoolean(value: unknown): boolean {
	return typeof value === "boolean";
}

/**
 * Checks authorization details against the configured types, and returns what
 * each type's `validate` grants: only that is shown, stored and issued.
 *
 * `true` is not read as "grant what the client sent", which was never checked
 * against what `validate` looked at. It fails the request and is logged once.
 *
 * `locations` are not checked here. A token carries a detail only when one of
 * its locations is exactly a resource of the token. The ID-JAG grants accept a
 * URL under a resource; here that could show a payment registered as
 * `https://api.example/payments` to a token for `https://api.example/`.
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
	return grantAuthorizationDetails(details, {
		types: input.options.authorizationDetailsTypes,
		allowedTypes: input.allowedTypes,
		validate: async (type, detail) => {
			const granted = await type.validate(
				detail,
				{ client: input.client },
				input.ctx,
			);
			if (isBoolean(granted)) {
				if (!loggedTypes.has(type)) {
					loggedTypes.add(type);
					input.ctx.context.logger.error(
						`ciba: the validate function of authorizationDetailsTypes["${detail.type}"] returned a boolean. It must return the detail to grant, or nothing to refuse it: with zod, return schema.safeParse(detail).data in place of schema.safeParse(detail).success. Requests with this type fail until it does.`,
					);
				}
				oauthError(
					"server_error",
					"an authorization details type is misconfigured",
					"INTERNAL_SERVER_ERROR",
				);
			}
			return granted;
		},
		invalid: (reason) => {
			if (reason) {
				input.ctx.context.logger.warn(
					`ciba: refused authorization_details of client ${input.client.clientId}: ${reason}`,
				);
			}
			return invalidAuthorizationDetails();
		},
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
