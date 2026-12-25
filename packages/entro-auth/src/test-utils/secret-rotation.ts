import { applySetCookies } from "../cookies/cookie-utils";
import type { EntroAuthOptions } from "../types";
import { getTestInstance } from "./test-instance";

export const secretA = {
	version: 1,
	value: "secret-a-that-is-at-least-32-chars-long",
};
export const secretB = {
	version: 2,
	value: "secret-b-that-is-at-least-32-chars-long",
};

/**
 * One application before, during and after a rotation, as three instances over
 * one database: `before` knows only `secretA`, `rotated` signs with `secretB`
 * and keeps `secretA`, and `dropped` has removed `secretA`.
 *
 * `options` is called once for each instance, so none shares a plugin with
 * another. With `database: undefined` every instance is stateless.
 */
export async function createRotation<O extends Partial<EntroAuthOptions>>(
	options: () => O,
	config?: { disableTestUser?: boolean },
) {
	const before = await getTestInstance(
		{ ...options(), secrets: [secretA] },
		config,
	);
	const { database }: EntroAuthOptions = before.auth.options;
	const restart = (secrets: (typeof secretA)[]) =>
		getTestInstance(
			{ ...options(), database, secrets },
			{ disableTestUser: true },
		);
	return {
		before,
		rotated: await restart([secretB, secretA]),
		dropped: await restart([secretB]),
	};
}

/** Request headers with the cookies `response` sets, over those of `headers`. */
export function withCookies(response: Response, headers?: Headers) {
	const merged = new Headers(headers);
	applySetCookies(merged, response.headers.getSetCookie());
	return merged;
}

/** Any instance of the application, whatever its options. */
export interface Deployment {
	auth: { handler: (request: Request) => Promise<Response> };
}

/** Sends a request as a browser would: a POST when it has a `body`. */
export function send(
	{ auth }: Deployment,
	path: string,
	init: { headers?: Headers; body?: object } = {},
) {
	const headers = new Headers(init.headers);
	headers.set("origin", "http://localhost:3000");
	if (init.body) headers.set("content-type", "application/json");
	return auth.handler(
		new Request(`http://localhost:3000/api/auth${path}`, {
			method: init.body ? "POST" : "GET",
			headers,
			body: init.body && JSON.stringify(init.body),
		}),
	);
}
