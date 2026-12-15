import { entroFetch } from "../fetch";
import { parseMethodModifier } from "../method";
import type { EntroFetchPlugin } from "../plugins";
import type { EntroFetchOption } from "../types";
import { mergeHeaders, parseStandardSchema } from "../utils";
import type { EntroFetch, CreateFetchOption } from "./types";

export const applySchemaPlugin = (config: CreateFetchOption) =>
	({
		id: "apply-schema",
		name: "Apply Schema",
		version: "1.0.0",
		async init(url, options: EntroFetchOption | undefined) {
			let opts: EntroFetchOption = {
				...options,
				...(config.query !== undefined && {
					query: { ...config.query, ...options?.query },
				}),
			};
			const schema =
				config.plugins?.find((plugin) =>
					plugin.schema?.config
						? url.startsWith(plugin.schema.config.baseURL || "") ||
							url.startsWith(plugin.schema.config.prefix || "")
						: false,
				)?.schema || config.schema;
			if (schema) {
				let urlKey = url;
				if (schema.config?.prefix) {
					if (urlKey.startsWith(schema.config.prefix)) {
						urlKey = urlKey.replace(schema.config.prefix, "");
						if (schema.config.baseURL) {
							url = url.replace(schema.config.prefix, schema.config.baseURL);
						}
					}
				}
				if (schema.config?.baseURL) {
					if (urlKey.startsWith(schema.config.baseURL)) {
						urlKey = urlKey.replace(schema.config.baseURL, "");
					}
				}

				if (urlKey.startsWith("/") && urlKey.charAt(1) === "@") {
					urlKey = urlKey.substring(1);
				}

				const keySchema = schema.schema[urlKey];
				if (keySchema) {
					const { method: schemaMethod, path } = parseMethodModifier(urlKey);
					if (schemaMethod) {
						url = url.slice(0, url.length - urlKey.length) + path;
					}
					let validatedHeaders = options?.headers;
					if (keySchema.headers && !options?.disableValidation) {
						const normalizedHeaders: Record<string, string> = {};
						if (options?.headers) {
							if (options.headers instanceof Headers) {
								options.headers.forEach((value, key) => {
									normalizedHeaders[key.toLowerCase()] = value;
								});
							} else if (typeof options.headers === "object") {
								for (const [key, value] of Object.entries(options.headers)) {
									if (value !== null && value !== undefined) {
										normalizedHeaders[key.toLowerCase()] = value;
									}
								}
							}
						}

						const validated = (await parseStandardSchema(
							keySchema.headers,
							normalizedHeaders,
						)) as Record<string, string | undefined>;

						const finalHeaders: Record<string, string | undefined> = {};
						for (const [key, value] of Object.entries(validated)) {
							finalHeaders[key.toLowerCase()] = value;
						}
						validatedHeaders = finalHeaders;
					}

					const method = keySchema.method ?? schemaMethod;
					opts = {
						...opts,
						...(method !== undefined && { method }),
						...(keySchema.output !== undefined && { output: keySchema.output }),
						...(validatedHeaders !== undefined && {
							headers: validatedHeaders,
						}),
					};

					if (!options?.disableValidation) {
						if (keySchema.query) {
							const query: unknown = await parseStandardSchema(
								keySchema.query,
								options?.query,
							);
							if (query !== null && typeof query === "object") {
								const defaults: Record<string, unknown> = { ...config.query };
								const passed: Record<string, unknown> = { ...options?.query };
								for (const key of Object.keys(defaults)) {
									if (Object.prototype.hasOwnProperty.call(passed, key)) {
										defaults[key] = passed[key];
									}
								}
								opts.query = { ...defaults, ...query };
							} else {
								opts.query = undefined;
							}
						}

						opts = {
							...opts,
							body: keySchema.input
								? await parseStandardSchema(keySchema.input, options?.body)
								: options?.body,
							params: keySchema.params
								? await parseStandardSchema(keySchema.params, options?.params)
								: options?.params,
						};
					}
					return {
						url,
						options: opts,
					};
				}
			}
			return {
				url,
				...((options !== undefined || config.query !== undefined) && {
					options: opts,
				}),
			};
		},
	}) satisfies EntroFetchPlugin;

export const createFetch = <Option extends CreateFetchOption>(
	config?: Option,
) => {
	async function $fetch(url: string, options?: EntroFetchOption) {
		const opts = {
			...config,
			...options,
			headers: mergeHeaders(config?.headers, options?.headers),
			plugins: [
				...(config?.plugins || []),
				applySchemaPlugin(config || {}),
				...(options?.plugins || []),
			],
		} as EntroFetchOption;

		if (config?.catchAllError) {
			try {
				return await entroFetch(url, opts);
			} catch (error) {
				return {
					data: null,
					error: {
						status: 500,
						statusText: "Fetch Error",
						message:
							"Fetch related error. Captured by catchAllError option. See error property for more details.",
						error,
					},
				};
			}
		}
		return await entroFetch(url, opts);
	}
	return $fetch as EntroFetch<Option>;
};

export * from "./schema";
export * from "./types";
