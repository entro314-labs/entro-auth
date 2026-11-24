import { generateDrizzleSchema as generateWithAdapter } from "@entro314labs/entro-auth-drizzle-adapter/generate-schema";
import prettier from "prettier";
import type { SchemaGenerator } from "./types";

/**
 * Generates the Drizzle schema with the Drizzle adapter's own generator.
 *
 * A configured Drizzle adapter generates its schema through `createSchema`.
 * This entry serves the callers that have no adapter instance: `generate
 * --adapter drizzle` and `init`.
 */
export const generateDrizzleSchema: SchemaGenerator = async ({
	options,
	file,
	adapter,
}) => {
	const provider = adapter.options?.provider;
	const { code, path, overwrite, append } = await generateWithAdapter({
		options,
		file,
		provider,
		camelCase: adapter.options?.camelCase,
		adapterConfig: {
			...adapter.options,
			provider,
			usePlural:
				adapter.options?.adapterConfig?.usePlural ?? adapter.options?.usePlural,
		},
	});
	return {
		// The adapter formats only when it can load Prettier at runtime.
		code: code && (await prettier.format(code, { parser: "typescript" })),
		fileName: path,
		overwrite,
		append,
	};
};
