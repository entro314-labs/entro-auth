import type { Auth } from "./auth";
import type { EntroFetchPlugin, FetchHooks } from "./plugins";
import type { RetryOptions } from "./retry";
import type { StandardSchemaV1 } from "./standard-schema";
import type { Prettify, StringLiteralUnion } from "./type-utils";

type CommonHeaders = {
	accept?: StringLiteralUnion<
		"application/json" | "text/plain" | "application/octet-stream"
	>;
	"content-type"?: StringLiteralUnion<
		| "application/json"
		| "text/plain"
		| "application/x-www-form-urlencoded"
		| "multipart/form-data"
		| "application/octet-stream"
	>;
	authorization?: StringLiteralUnion<`Bearer ${string}` | `Basic ${string}`>;
};

export type CustomHeaders<T extends Record<string, string> = {}> = Prettify<
	CommonHeaders & T & Record<string, string | undefined>
>;

export type FetchEsque = (
	input: string | URL | globalThis.Request,
	init?: RequestInit,
) => Promise<Response>;

export type PayloadMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type NonPayloadMethod = "GET" | "HEAD" | "OPTIONS";
export type Method = PayloadMethod | NonPayloadMethod;

type EntroFetchRequestInit = Omit<RequestInit, "body" | "headers">;
type EntroFetchOptionShape<T> = EntroFetchRequestInit & Prettify<T>;

export type EntroFetchOption<
	Body = unknown,
	Query extends Record<string, any> = object,
	Params extends Record<string, any> | Array<string> | undefined =
		| object
		| undefined,
	Res = unknown,
	ExtraOptions extends Record<string, any> = {},
	Headers extends Record<string, string> = {},
> = EntroFetchOptionShape<
	ExtraOptions &
		FetchHooks<Res> & {
			/**
			 * a timeout that will be used to abort the
			 * request. Should be in milliseconds.
			 */
			timeout?: number;
			/**
			 * Custom fetch implementation
			 */
			customFetchImpl?: FetchEsque;
			/**
			 * Fetch plugins
			 */
			plugins?: EntroFetchPlugin[];
			/**
			 * Base url that will be prepended to the url passed
			 * to the fetch function
			 */
			baseURL?: string;
			/**
			 * Throw if the request fails.
			 *
			 * By default entro-auth-fetch responds error as a
			 * value. But if you like it to throw instead you
			 * can pass throw:true here.
			 * @default false
			 */
			throw?: boolean;
			/**
			 * Authorization headers
			 */
			auth?: Auth;
			/**
			 * Headers
			 */
			headers?: CustomHeaders<Headers> | Headers;
			/**
			 * Body
			 */
			body?: Body;
			/**
			 * Query parameters (key-value pairs)
			 */
			query?: Query;
			/**
			 * Dynamic parameters.
			 *
			 * If url is defined as /path/:id, params will be { id: string }
			 */
			params?: Params;
			/**
			 * Duplex mode
			 *
			 * @see https://fetch.spec.whatwg.org/#enumdef-requestduplex
			 */
			// TODO: Remove "full" in the next minor release.
			duplex?: "full" | "half";
			/**
			 * Custom JSON parser
			 */
			jsonParser?: (text: string) => Promise<any> | any;
			/**
			 * Retry count
			 */
			retry?: RetryOptions;
			/**
			 * the number of times the request has already been retried
			 */
			retryAttempt?: number;
			/**
			 * HTTP method
			 */
			method?: StringLiteralUnion<PayloadMethod | NonPayloadMethod>;
			/**
			 * Expected output schema
			 * You can use this to infer the response
			 * type and to validate the response.
			 *
			 * @example
			 * ```ts
			 * const { data, error } = await $fetch
			 * ("https://jsonplaceholder.typicode.com/
			 * todos/1", {
			 *   output: z.object({
			 *     userId: z.number(),
			 *     id: z.number(),
			 *     title: z.string(),
			 *     completed: z.boolean(),
			 *   }),
			 * });
			 * ```
			 */
			output?: StandardSchemaV1 | typeof Blob | typeof File;
			/**
			 * Additional error schema for the error object if the
			 * response fails.
			 */
			errorSchema?: StandardSchemaV1;
			/**
			 * Disable validation for the response
			 * @default false
			 */
			disableValidation?: boolean;
			/**
			 * Abort signal
			 */
			signal?: AbortSignal | null;
		}
>;

type Data<T> = { data: T; error: null };
type Error<E> = {
	data: null;
	error: Prettify<
		(E extends Record<string, any> ? E : { message?: string }) & {
			status: number;
			statusText: string;
		}
	>;
};
export type EntroFetchResponse<
	T,
	E extends Record<string, unknown> | unknown = unknown,
	Throw extends boolean = false,
> = Throw extends true ? T : Data<T> | Error<E>;
