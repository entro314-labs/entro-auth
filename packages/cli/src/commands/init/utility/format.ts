import { format } from "oxfmt";

/**
 * Formats generated TypeScript with oxfmt, at Prettier's default 80-column
 * width so generated files keep the layout they had when Prettier formatted
 * them.
 *
 * @throws When oxfmt cannot parse or format the code.
 */
export const formatCode = async (code: string) => {
	const result = await format("generated.ts", code, { printWidth: 80 });
	if (result.errors.length > 0) {
		throw new Error(
			`Failed to format generated code: ${result.errors.map((error) => error.message).join("; ")}`,
		);
	}
	return result.code;
};
