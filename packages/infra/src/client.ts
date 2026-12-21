import { env } from "@entro-auth/core/env";
import * as z from "zod";

/** Where the package sends its requests when `apiUrl` is not set. */
const DEFAULT_API_URL = "https://dash.entroauth.com";

const DEFAULT_TIMEOUT = 3000;

/**
 * How to reach Entro Auth Infrastructure. `dash()`, `sentinel()`,
 * `getAuditLogs`, `sendEmail`, `sendSMS` and `infraEmail` all take these.
 */
export interface InfraOptions {
	/**
	 * The key of the connected app, made in the dashboard under "Connected
	 * apps". It starts with `ei_`. Read from `ENTRO_AUTH_API_KEY` when left out.
	 */
	apiKey?: string | undefined;
	/**
	 * The service's address.
	 * @default "https://dash.entroauth.com"
	 */
	apiUrl?: string | undefined;
	apiOptions?:
		| {
				/**
				 * How long one request may take, in milliseconds.
				 * @default 3000
				 */
				timeout?: number | undefined;
				/** Headers added to every request. */
				headers?: Record<string, string> | undefined;
		  }
		| undefined;
	/** The `fetch` to send requests with, for tests and runtimes that need their own. */
	fetch?: ((url: string, init: RequestInit) => Promise<Response>) | undefined;
}

/**
 * What a call to the service rejects with.
 *
 * `code` is the service's own (`invalid_request`, `unauthorized`,
 * `not_found`, `rate_limited`, `sms_not_configured`, ...) or one of the
 * package's: `missing_api_key` (no key was given or found), `timeout`,
 * `network_error` (no answer came) and `invalid_response` (an answer this
 * version cannot read).
 */
export interface InfraError extends Error {
	name: "InfraError";
	/** The status the service answered with, `null` when no answer came. */
	status: number | null;
	code: string;
}

function infraError(
	status: number | null,
	code: string,
	message: string,
	cause?: unknown,
): InfraError {
	const error = new Error(message, cause === undefined ? undefined : { cause });
	return Object.assign(error, { name: "InfraError" as const, status, code });
}

/**
 * Tells an error from a call to Entro Auth Infrastructure apart from others.
 *
 * @example
 * ```ts
 * try {
 *   await sendSMS({ template: "sign-in-code", to: "+306900000000", variables: { code } });
 * } catch (error) {
 *   if (isInfraError(error) && error.code === "sms_not_configured") {
 *     // fall back to e-mail
 *   }
 * }
 * ```
 */
export function isInfraError(error: unknown): error is InfraError {
	return (
		error instanceof Error &&
		error.name === "InfraError" &&
		"code" in error &&
		typeof error.code === "string"
	);
}

/** The key from the options, else from `ENTRO_AUTH_API_KEY` on any runtime. */
export function resolveApiKey(
	options: InfraOptions | undefined,
): string | undefined {
	return options?.apiKey || env.ENTRO_AUTH_API_KEY || undefined;
}

const errorBodySchema = z.object({
	error: z.object({ code: z.string(), message: z.string() }),
});

interface InfraRequest<T> {
	method: "GET" | "POST";
	path: `/infra/v1/${string}`;
	body?: unknown;
	query?: URLSearchParams | undefined;
	/** Sent without the key, for the service's public answers. */
	anonymous?: boolean | undefined;
	/** What a successful answer must look like. */
	schema: z.ZodType<T>;
}

/**
 * One request to the service, with the key, the timeout and the contract's
 * error shape handled. Rejects with an {@link InfraError}.
 */
export async function infraRequest<T>(
	options: InfraOptions | undefined,
	request: InfraRequest<T>,
): Promise<T> {
	const apiKey = request.anonymous ? undefined : resolveApiKey(options);
	if (!apiKey && !request.anonymous) {
		throw infraError(
			null,
			"missing_api_key",
			"No API key for Entro Auth Infrastructure: pass `apiKey` or set ENTRO_AUTH_API_KEY",
		);
	}
	const base = (options?.apiUrl ?? DEFAULT_API_URL).replace(/\/+$/, "");
	const search = request.query?.size ? `?${request.query}` : "";
	const timeout = options?.apiOptions?.timeout ?? DEFAULT_TIMEOUT;
	const headers = new Headers(options?.apiOptions?.headers);
	if (apiKey) headers.set("authorization", `Bearer ${apiKey}`);
	headers.set("accept", "application/json");
	if (request.body !== undefined) {
		headers.set("content-type", "application/json");
	}
	const send = options?.fetch ?? fetch;

	// The deadline holds even for a `fetch` that ignores its signal.
	const controller = new AbortController();
	const timedOut = infraError(
		null,
		"timeout",
		`Entro Auth Infrastructure did not answer within ${timeout} ms`,
	);
	let timer: ReturnType<typeof setTimeout> | undefined;
	const deadline = new Promise<never>((_resolve, reject) => {
		timer = setTimeout(() => {
			controller.abort(timedOut);
			reject(timedOut);
		}, timeout);
	});
	deadline.catch(() => {});

	let status: number;
	let ok: boolean;
	let text: string;
	try {
		const response = await Promise.race([
			send(`${base}${request.path}${search}`, {
				method: request.method,
				headers,
				body:
					request.body === undefined ? undefined : JSON.stringify(request.body),
				signal: controller.signal,
			}),
			deadline,
		]);
		status = response.status;
		ok = response.ok;
		text = await Promise.race([response.text(), deadline]);
	} catch (error) {
		throw controller.signal.aborted
			? timedOut
			: infraError(
					null,
					"network_error",
					"Entro Auth Infrastructure could not be reached",
					error,
				);
	} finally {
		clearTimeout(timer);
	}

	let json: unknown;
	try {
		json = text ? JSON.parse(text) : undefined;
	} catch {
		json = undefined;
	}
	if (!ok) {
		const parsed = errorBodySchema.safeParse(json);
		throw parsed.success
			? infraError(status, parsed.data.error.code, parsed.data.error.message)
			: infraError(
					status,
					`http_${status}`,
					`Entro Auth Infrastructure answered ${status}`,
				);
	}
	const parsed = request.schema.safeParse(json);
	if (!parsed.success) {
		throw infraError(
			status,
			"invalid_response",
			`Entro Auth Infrastructure sent an answer to ${request.method} ${request.path} that this version of @entro-auth/infra cannot read`,
			parsed.error,
		);
	}
	return parsed.data;
}
