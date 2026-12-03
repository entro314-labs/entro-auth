import { APIError as BaseAPIError } from "@entro314labs/entro-auth-call/error";
import type { RawError } from "../utils/error-codes";

export class EntroAuthError extends Error {
	constructor(message: string, options?: { cause?: unknown | undefined }) {
		super(message, options);
		this.name = "EntroAuthError";
		this.message = message;
		this.stack = "";
	}
}

export { type APIErrorCode, BASE_ERROR_CODES } from "./codes";

type BaseAPIErrorInstance = InstanceType<typeof BaseAPIError>;

export class APIError extends BaseAPIError {
	declare status: BaseAPIErrorInstance["status"];
	declare body: BaseAPIErrorInstance["body"];
	declare headers: BaseAPIErrorInstance["headers"];
	declare statusCode: BaseAPIErrorInstance["statusCode"];
	declare message: string;
	declare errorStack: BaseAPIErrorInstance["errorStack"];

	// oxlint-disable-next-line no-useless-constructor -- gives APIError BaseAPIError's constructor parameters in its own type
	constructor(...args: ConstructorParameters<typeof BaseAPIError>) {
		super(...args);
	}

	static fromStatus(
		status: ConstructorParameters<typeof BaseAPIError>[0],
		body?: ConstructorParameters<typeof BaseAPIError>[1],
	) {
		return new APIError(status, body);
	}

	static from(
		status: ConstructorParameters<typeof BaseAPIError>[0],
		error: RawError,
		options?: ErrorOptions,
	) {
		const { code, message } = error;
		if (options?.cause === undefined) {
			return new APIError(status, {
				message,
				code,
			});
		}
		return new APIError(status, {
			message,
			code,
			cause: options.cause,
		});
	}
}
