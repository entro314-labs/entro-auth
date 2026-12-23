import type { EntroAuthOptions } from "@entro-auth/core";

/**
 * The latest time, in milliseconds, a session made at `createdAt` may stay
 * valid under `session.absoluteExpiresIn`; `Infinity` where no absolute
 * lifetime is set. A session read from the cookie cache carries `createdAt`
 * as a JSON string.
 */
export const getSessionExpiryLimit = (
	options: EntroAuthOptions,
	createdAt: Date | string,
) => {
	const absoluteExpiresIn = options.session?.absoluteExpiresIn;
	return absoluteExpiresIn
		? new Date(createdAt).getTime() + absoluteExpiresIn * 1000
		: Infinity;
};

/** Holds `expiresAt` to the session's absolute lifetime. */
export const capSessionExpiresAt = (
	options: EntroAuthOptions,
	createdAt: Date | string,
	expiresAt: Date,
) =>
	new Date(
		Math.min(expiresAt.getTime(), getSessionExpiryLimit(options, createdAt)),
	);

export const getDate = (span: number, unit: "sec" | "ms" = "ms") => {
	return new Date(Date.now() + (unit === "sec" ? span * 1000 : span));
};
