import type {
	Endpoint,
	EndpointOptions,
	StrictEndpoint,
} from "@entro314labs/entro-auth-call";
import type { PrettifyDeep, UnionToIntersection } from "../types/helper";

export type FilteredAPI<API> = Omit<
	API,
	API extends { [key in infer K]: Endpoint }
		? K extends string
			? K extends "getSession"
				? never
				: API[K]["options"]["metadata"] extends
							| { isAction: false }
							| { scope: "http" }
					? K
					: never
			: never
		: never
>;

export type InferSessionAPI<
	API,
	HeadersInput extends { headers?: Headers | undefined } = { headers: Headers },
> = API extends {
	[key: string]: infer E;
}
	? UnionToIntersection<
			E extends Endpoint
				? E["path"] extends "/get-session"
					? {
							getSession: <R extends boolean, H extends boolean = false>(
								context: HeadersInput & {
									query?:
										| {
												disableCookieCache?: boolean;
												disableRefresh?: boolean;
										  }
										| undefined;
									asResponse?: R | undefined;
									returnHeaders?: H | undefined;
								},
							) => false extends R
								? H extends true
									? Promise<{
											headers: Headers;
											response: PrettifyDeep<Awaited<ReturnType<E>>> | null;
										}>
									: Promise<PrettifyDeep<Awaited<ReturnType<E>>> | null>
								: Promise<Response>;
						}
					: never
				: never
		>
	: never;

/**
 * An endpoint as `auth.api.$asUser` calls it: request headers are optional,
 * since the actor stands in for the session they would carry.
 */
type WithOptionalHeaders<E> =
	E extends StrictEndpoint<infer Path, infer Options, infer R>
		? {
				[K in keyof Options]: K extends "requireHeaders" ? false : Options[K];
			} extends infer O extends EndpointOptions
			? StrictEndpoint<Path, O, R>
			: E
		: E;

/**
 * The methods of `auth.api`, each run as one user. See `auth.api.$asUser`.
 */
export type InferActorAPI<API> = InferSessionAPI<
	API,
	{ headers?: Headers | undefined }
> & {
	[K in keyof FilteredAPI<API>]: WithOptionalHeaders<FilteredAPI<API>[K]>;
};

export type InferAPI<API> = InferSessionAPI<API> &
	FilteredAPI<API> & {
		/**
		 * Runs `auth.api` methods as a user, from trusted server code, without
		 * request headers. For an agent or a job that acts for a user who is not
		 * making the request.
		 *
		 * Each call gets a session for the user that lives in memory for that
		 * call only: nothing is written and no session of the user's own is used.
		 * The endpoint's own checks (membership, roles, ownership) run against the
		 * user. Endpoints that need a person to be present, a fresh session or
		 * the session read again from the store, refuse with `SESSION_NOT_FRESH`.
		 * There is no HTTP route for it.
		 *
		 * @param userId - The user to act as. Throws `USER_NOT_FOUND` for none.
		 *
		 * @example
		 * ```ts
		 * const organizations = await auth.api.$asUser(userId).listOrganizations();
		 * ```
		 */
		$asUser: (userId: string) => InferActorAPI<API>;
	};
