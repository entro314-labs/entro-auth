import { isRecord } from "@entro-auth/core/utils/is-record";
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

/**
 * Checks untrusted authorization details against RFC 9396 §2 and the declared
 * types, and returns what the types grant. Each detail goes to `validate` as a
 * copy, and only what comes back is used, read as the plain JSON a token
 * carries. All of them fail through `invalid`, which throws the caller's error
 * (RFC 9396 §5), when one is malformed, has an undeclared type, holds what JSON
 * cannot carry, or comes back without something the client sent. A refusal the
 * application may have to act on comes with a reason for its log, which holds
 * nothing the client sent but the declared type.
 */
export async function grantAuthorizationDetails<DetailsType>(
	details: unknown,
	rules: {
		types: Record<string, DetailsType> | undefined;
		/** When set, each detail's type must be among these too. */
		allowedTypes?: readonly string[];
		validate: (
			type: DetailsType,
			detail: OAuthAuthorizationDetail,
		) => Awaitable<OAuthAuthorizationDetail | false | null | undefined>;
		invalid: (reason?: string) => never;
	},
): Promise<OAuthAuthorizationDetail[]> {
	const overLimit = `are over the limit of ${MAX_AUTHORIZATION_DETAILS_LENGTH} URL-encoded characters`;
	const inexact =
		"has a number JSON cannot carry exactly, or a field named __proto__, constructor or prototype";
	if (!Array.isArray(details) || details.length === 0) return rules.invalid();
	if (details.length > MAX_DETAILS) {
		return rules.invalid(`there are more than ${MAX_DETAILS} details`);
	}
	// First, so nothing below walks a value nested thousands deep.
	if (exceedsAuthorizationDetailsLength(JSON.stringify(details))) {
		return rules.invalid(`the details ${overLimit}`);
	}
	if (writeExactJson(details) === undefined) {
		return rules.invalid(`a detail ${inexact}`);
	}
	const parsed = detailsSchema.safeParse(details);
	if (!parsed.success) return rules.invalid();
	const granted: OAuthAuthorizationDetail[] = [];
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
		const result = await rules.validate(type, structuredClone(detail));
		if (!result) return rules.invalid();
		const returned = `what validate returned for "${detail.type}"`;
		const written = writeExactJson(result);
		if (written === undefined) return rules.invalid(`${returned} ${inexact}`);
		const { data } = detailSchema.safeParse(JSON.parse(written));
		if (data?.type !== detail.type || !keepsEverything(detail, data)) {
			return rules.invalid(
				`${returned} left out something the detail has, or changed its type`,
			);
		}
		granted.push(data);
	}
	// What `validate` added counts too.
	if (exceedsAuthorizationDetailsLength(JSON.stringify(granted))) {
		const types = [...new Set(granted.map(({ type }) => `"${type}"`))];
		return rules.invalid(
			`the details validate returned for ${types.join(", ")} ${overLimit}`,
		);
	}
	return granted;
}
