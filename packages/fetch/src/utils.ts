import { getAuthHeader } from "./auth";
import { parseMethodModifier } from "./method";
import type { StandardSchemaV1 } from "./standard-schema";
import type { EntroFetchOption, FetchEsque } from "./types";

const JSON_RE = /^application\/(?:[\w!#$%&*.^`~-]*\+)?json(;.+)?$/i;

type RequestBody = Exclude<RequestInit["body"], undefined>;
type RequestHeaders = RequestInit["headers"];

export type ResponseType = "json" | "text" | "blob";
export function detectResponseType(request: Response): ResponseType {
	const _contentType = request.headers.get("content-type");
	const textTypes = new Set([
		"image/svg",
		"application/xml",
		"application/xhtml",
		"application/html",
	]);
	if (!_contentType) {
		return "json";
	}
	const contentType = _contentType.split(";").shift() || "";
	if (JSON_RE.test(contentType)) {
		return "json";
	}
	if (textTypes.has(contentType) || contentType.startsWith("text/")) {
		return "text";
	}
	return "blob";
}

export function isJSONParsable(value: unknown) {
	try {
		// JSON.parse converts its argument to a string first; String() does the same.
		JSON.parse(String(value));
		return true;
	} catch {
		return false;
	}
}

//https://github.com/unjs/ofetch/blob/main/src/utils.ts
export function isJSONSerializable(value: unknown) {
	if (value === undefined) {
		return false;
	}
	const t = typeof value;
	if (t === "string" || t === "number" || t === "boolean" || t === null) {
		return true;
	}
	if (t !== "object") {
		return false;
	}
	if (Array.isArray(value)) {
		return true;
	}
	// An object here (null throws below, as it always did).
	const candidate = value as {
		buffer?: unknown;
		constructor?: { name?: string };
		toJSON?: unknown;
	};
	if (candidate.buffer) {
		return false;
	}
	return (
		(candidate.constructor && candidate.constructor.name === "Object") ||
		typeof candidate.toJSON === "function"
	);
}

export function jsonParse(text: string) {
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
}

export function isFunction(value: unknown): value is () => any {
	return typeof value === "function";
}

export function getFetch(options?: EntroFetchOption): FetchEsque {
	if (options?.customFetchImpl) {
		return options.customFetchImpl;
	}
	if (typeof globalThis !== "undefined" && isFunction(globalThis.fetch)) {
		return globalThis.fetch;
	}
	if (typeof window !== "undefined" && isFunction(window.fetch)) {
		return window.fetch;
	}
	throw new Error("No fetch implementation found");
}

export function isPayloadMethod(method?: string) {
	if (!method) {
		return false;
	}
	const payloadMethod = ["POST", "PUT", "PATCH", "DELETE"];
	return payloadMethod.includes(method.toUpperCase());
}

export function isRouteMethod(method?: string) {
	const routeMethod = ["GET", "POST", "PUT", "PATCH", "DELETE"];
	if (!method) {
		return false;
	}
	return routeMethod.includes(method.toUpperCase());
}

export function mergeHeaders(
	...sources: (RequestHeaders | Record<string, string | undefined>)[]
): Record<string, string> {
	const merged: Record<string, string> = {};
	for (const source of sources) {
		if (!source) {
			continue;
		}
		// Headers has no enumerable keys (Object.entries/spread drops it); the
		// result stays a plain object so plugins can spread `options.headers`.
		if (source instanceof Headers) {
			source.forEach((value, key) => {
				merged[key] = value;
			});
		} else {
			const entries = Array.isArray(source) ? source : Object.entries(source);
			for (const [key, value] of entries) {
				if (value !== null && value !== undefined) {
					merged[key] = value;
				}
			}
		}
	}
	return merged;
}

export async function getHeaders(opts?: EntroFetchOption) {
	const headers = new Headers(
		mergeHeaders(opts?.headers, await getAuthHeader(opts)),
	);

	if (!headers.has("content-type")) {
		const contentType = detectContentType(opts?.body);
		if (contentType) {
			headers.set("content-type", contentType);
		}
	}

	return headers;
}

export function getURL(url: string, options?: EntroFetchOption) {
	const { path } = parseMethodModifier(url);
	if (path !== url) {
		url = `/${path}`;
	}
	let _url: string | URL;
	try {
		if (url.startsWith("http")) {
			_url = url;
		} else {
			let baseURL = options?.baseURL;
			if (baseURL && !baseURL?.endsWith("/")) {
				baseURL = baseURL + "/";
			}
			if (url.startsWith("/")) {
				_url = new URL(url.substring(1), baseURL);
			} else {
				_url = new URL(url, options?.baseURL);
			}
		}
	} catch (e) {
		if (e instanceof TypeError) {
			if (!options?.baseURL) {
				throw TypeError(
					`Invalid URL ${url}. Are you passing in a relative url but not setting the baseURL?`,
					{ cause: e },
				);
			}
			throw TypeError(
				`Invalid URL ${url}. Please validate that you are passing the correct input.`,
				{ cause: e },
			);
		}
		throw e;
	}

	/**
	 * Dynamic Parameters.
	 */
	if (options?.params) {
		if (Array.isArray(options?.params)) {
			const params = options?.params
				? Array.isArray(options.params)
					? `/${options.params.join("/")}`
					: `/${Object.values(options.params).join("/")}`
				: "";
			_url = _url.toString().split("/:")[0] ?? "";
			_url = `${_url.toString()}${params}`;
		} else {
			for (const [key, value] of Object.entries(options?.params)) {
				_url = _url.toString().replace(`:${key}`, String(value));
			}
		}
	}
	const __url = new URL(_url);
	/**
	 * Query Parameters
	 */
	const queryParams = options?.query;
	if (queryParams) {
		for (const [key, value] of Object.entries(queryParams)) {
			__url.searchParams.append(key, String(value));
		}
	}
	return __url;
}

export function detectContentType(body: unknown) {
	if (isJSONSerializable(body)) {
		return "application/json";
	}

	return null;
}

function getMediaType(headers: Headers): string | null {
	const contentType = headers.get("content-type");
	return contentType
		? (contentType.split(";")[0] ?? "").trim().toLowerCase()
		: null;
}

export function getBody(
	options: EntroFetchOption,
	headers: Headers,
): RequestBody {
	const { body } = options;
	if (!body) {
		return null;
	}
	if (!isJSONSerializable(body)) {
		return body as RequestBody;
	}
	if (typeof body === "string") {
		return body;
	}
	if (getMediaType(headers) === "application/x-www-form-urlencoded") {
		return new URLSearchParams(body as Record<string, string>).toString();
	}
	return JSON.stringify(body);
}

export function getMethod(url: string, options?: EntroFetchOption) {
	if (options?.method) {
		return options.method.toUpperCase();
	}
	const { method } = parseMethodModifier(url);
	if (method) {
		return method.toUpperCase();
	}
	return options?.body ? "POST" : "GET";
}

type TimeoutHandle = ReturnType<typeof setTimeout>;

export function getTimeout(
	options?: EntroFetchOption,
	controller?: AbortController,
): {
	abortTimeout: TimeoutHandle | undefined;
	clearTimeout: () => void;
} {
	let abortTimeout: TimeoutHandle | undefined;
	if (!options?.signal && options?.timeout) {
		abortTimeout = setTimeout(() => controller?.abort(), options?.timeout);
	}
	return {
		abortTimeout,
		clearTimeout: () => {
			if (abortTimeout) {
				clearTimeout(abortTimeout);
			}
		},
	};
}

export function bodyParser(data: unknown, responseType: ResponseType) {
	if (responseType === "json") {
		return JSON.parse(String(data));
	}
	return data;
}

export class ValidationError extends Error {
	public readonly issues: ReadonlyArray<StandardSchemaV1.Issue>;

	constructor(issues: ReadonlyArray<StandardSchemaV1.Issue>, message?: string) {
		// Default message fallback in case one isn't supplied.
		super(message || JSON.stringify(issues, null, 2));
		this.issues = issues;

		// Set the prototype explicitly to ensure that instanceof works correctly.
		Object.setPrototypeOf(this, ValidationError.prototype);
	}
}

export async function parseStandardSchema<TSchema extends StandardSchemaV1>(
	schema: TSchema,
	input: StandardSchemaV1.InferInput<TSchema>,
): Promise<StandardSchemaV1.InferOutput<TSchema>> {
	const result = await schema["~standard"].validate(input);

	if (result.issues) {
		throw new ValidationError(result.issues);
	}
	return result.value;
}
