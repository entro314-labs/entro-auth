import * as z from "zod";
import type { OAuthAuthorizationDetail } from "./types";
import type { Awaitable } from "./types/helpers";
import { tokenError } from "./utils";

// RFC 9396 §2 and §2.2: a `type` and, when present, well-typed common fields.
const detailSchema = z.looseObject({
	type: z.string(),
	locations: z.array(z.string()).optional(),
	actions: z.array(z.string()).optional(),
	datatypes: z.array(z.string()).optional(),
	identifier: z.string().optional(),
	privileges: z.array(z.string()).optional(),
});
const detailsSchema = z.array(detailSchema);

/** RFC 9396 §10 client metadata: the types a client will request. */
export const DETAILS_TYPES_FIELD = "authorization_details_types";

const typesSchema = z.array(z.string());

// Details can travel in a URL, so the URL-encoded form is what is limited.
const MAX_AUTHORIZATION_DETAILS_LENGTH = 4096;

/** Whether details, as JSON text, are longer than this provider accepts. */
export function exceedsAuthorizationDetailsLength(value: string): boolean {
	return encodeURIComponent(value).length > MAX_AUTHORIZATION_DETAILS_LENGTH;
}

/** One authorization detail, or `undefined` when it is malformed. */
export function readAuthorizationDetail(
	value: unknown,
): OAuthAuthorizationDetail | undefined {
	return detailSchema.safeParse(value).data;
}

/** The types a client registered, or `undefined` when it may request any. */
export function getRegisteredDetailsTypes(
	metadata: Record<string, unknown> | undefined,
): string[] | undefined {
	const parsed = typesSchema.safeParse(metadata?.[DETAILS_TYPES_FIELD]);
	return parsed.success ? parsed.data : undefined;
}

/**
 * Throws `invalid_client_metadata` when a client registers types that are not
 * a list of `supported` types.
 */
export function validateRegisteredDetailsTypes(
	metadata: Record<string, unknown> | undefined,
	supported: readonly string[],
) {
	const value = metadata?.[DETAILS_TYPES_FIELD];
	if (value === undefined) return;
	const types = typesSchema.safeParse(value);
	if (!types.success || !types.data.every((type) => supported.includes(type))) {
		tokenError(
			"BAD_REQUEST",
			"invalid_client_metadata",
			`${DETAILS_TYPES_FIELD} must list types from authorization_details_types_supported`,
		);
	}
}

/**
 * Parses the form-encoded `authorization_details` (RFC 9396 §2), which a
 * request must send as a non-empty JSON array when it sends it at all.
 * `invalid` throws the caller's error.
 */
export function parseAuthorizationDetails(
	value: string,
	invalid: () => never,
): unknown {
	let details: unknown;
	try {
		details = JSON.parse(value);
	} catch {
		return invalid();
	}
	if (Array.isArray(details) && details.length === 0) return invalid();
	return details;
}

/**
 * Checks untrusted authorization details against RFC 9396 §2 and the declared
 * types, and returns what `accept` makes of each. A malformed detail, an
 * undeclared type, and a detail `accept` returns nothing for fail them all
 * through `invalid`, which throws the caller's error (RFC 9396 §5).
 */
export async function validateAuthorizationDetails<DetailsType>(
	details: unknown,
	rules: {
		types: Record<string, DetailsType> | undefined;
		/** When set, each detail's type must be among these too. */
		allowedTypes?: readonly string[];
		accept: (
			type: DetailsType,
			detail: OAuthAuthorizationDetail,
		) => Awaitable<OAuthAuthorizationDetail | undefined>;
		invalid: () => never;
	},
): Promise<OAuthAuthorizationDetail[]> {
	const parsed = detailsSchema.safeParse(details);
	if (!parsed.success) return rules.invalid();
	const accepted: OAuthAuthorizationDetail[] = [];
	for (const detail of parsed.data) {
		const type =
			rules.types && Object.hasOwn(rules.types, detail.type)
				? rules.types[detail.type]
				: undefined;
		if (
			type === undefined ||
			(rules.allowedTypes && !rules.allowedTypes.includes(detail.type))
		) {
			return rules.invalid();
		}
		const result = await rules.accept(type, detail);
		if (!result) return rules.invalid();
		accepted.push(result);
	}
	return accepted;
}
