/**
 * Whether a value is a plain JSON-style object: not `null` and not an array.
 *
 * Use it to narrow an `unknown` request body, query or response before
 * reading its fields.
 *
 * @example
 * ```ts
 * if (isRecord(ctx.body) && typeof ctx.body.email === "string") {
 * 	// ctx.body.email is a string here
 * }
 * ```
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
