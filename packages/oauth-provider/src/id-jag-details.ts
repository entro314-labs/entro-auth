import type { GenericEndpointContext } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { isRecord } from "@entro-auth/core/utils/is-record";
import {
	exceedsAuthorizationDetailsLength,
	readAuthorizationDetail,
	validateAuthorizationDetails,
} from "./authorization-details";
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

const MAX_DETAILS = 64;

// Names that parsing or copying an object can lose or misplace.
const UNSAFE_FIELDS = new Set(["__proto__", "constructor", "prototype"]);

function isExactNumber(value: number): boolean {
	return (
		Number.isFinite(value) &&
		!Object.is(value, -0) &&
		(!Number.isInteger(value) || Number.isSafeInteger(value))
	);
}

/**
 * Writes a value as JSON, or returns `undefined` when the text would not say
 * what the value does: JSON turns `Infinity` into `null`, for example.
 */
function writeExactJson(value: unknown): string | undefined {
	let isExact = true;
	const text = JSON.stringify(value, (field, member: unknown) => {
		if (
			UNSAFE_FIELDS.has(field) ||
			(typeof member === "number" && !isExactNumber(member))
		) {
			isExact = false;
		}
		return member;
	});
	return isExact ? text : undefined;
}

/** Whether `granted` still has everything the client sent, at every depth. */
function keepsEverything(sent: unknown, granted: unknown): boolean {
	if (Array.isArray(sent)) {
		return (
			Array.isArray(granted) &&
			sent.every((entry, index) =>
				typeof entry === "object" && entry !== null
					? keepsEverything(entry, granted[index])
					: granted.includes(entry),
			)
		);
	}
	if (isRecord(sent)) {
		return (
			isRecord(granted) &&
			Object.entries(sent).every(
				([field, value]) =>
					Object.hasOwn(granted, field) &&
					keepsEverything(value, granted[field]),
			)
		);
	}
	// A plain value may be normalized, but not taken away.
	return sent === null || granted !== null;
}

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
		// First, so nothing below walks a value nested thousands deep.
		exceedsAuthorizationDetailsLength(JSON.stringify(details)) ||
		writeExactJson(details) === undefined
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
			const written = writeExactJson(result);
			if (written === undefined) return undefined;
			// Read back as the plain JSON the token will carry.
			const granted = readAuthorizationDetail(JSON.parse(written));
			return granted?.type === detail.type &&
				keepsEverything(detail, granted) &&
				// An empty list names no location; leaving it out would name all.
				granted.locations?.length !== 0
				? granted
				: undefined;
		},
		invalid: rules.invalid,
	});
}

/** Every location the details name. */
export function locationsOf(details: OAuthAuthorizationDetail[]): string[] {
	return details.flatMap((detail) => detail.locations ?? []);
}
