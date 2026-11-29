import type {
	EntroAuthOptions,
	GenericEndpointContext,
} from "@entro314labs/entro-auth-core";
import {
	APIError,
	BASE_ERROR_CODES,
} from "@entro314labs/entro-auth-core/error";

/**
 * Why `user.imageValidator` refuses a picture, or `null` when it accepts it
 * or has nothing to say: no validator is set, or there is no picture (taking
 * one away is never a matter for the validator).
 */
function refusalOf(options: EntroAuthOptions, image: unknown): string | null {
	const schema = options.user?.imageValidator;
	if (!schema || typeof image !== "string" || image === "") return null;
	const result = schema["~standard"].validate(image);
	if (result instanceof Promise) {
		throw APIError.from(
			"INTERNAL_SERVER_ERROR",
			BASE_ERROR_CODES.ASYNC_VALIDATION_NOT_SUPPORTED,
		);
	}
	return result.issues ? result.issues[0]?.message || "Validation Error" : null;
}

/**
 * Refuses a user write whose picture `user.imageValidator` does not accept.
 * It sits where every user row is written, so a route or a plugin that sets a
 * picture cannot go round it.
 */
export function assertUserImage(
	options: EntroAuthOptions,
	data: { image?: unknown },
): void {
	const message = refusalOf(options, data.image);
	if (message) {
		throw APIError.from("BAD_REQUEST", {
			...BASE_ERROR_CODES.VALIDATION_ERROR,
			message,
		});
	}
}

/**
 * A picture that came from a provider, or `undefined` where
 * `user.imageValidator` refuses it. The person did not choose that address,
 * so the sign-in goes on without the picture where a request that set one
 * would be refused.
 */
export function providerUserImage<T extends string | null | undefined>(
	c: GenericEndpointContext,
	image: T,
): T | undefined {
	const message = refusalOf(c.context.options, image);
	if (!message) return image;
	c.context.logger.debug(
		`A provider's picture was left out: user.imageValidator refused it (${message})`,
	);
	return undefined;
}
