import type { AuthContext } from "@entro314labs/entro-auth-core";
import {
	APIError,
	BASE_ERROR_CODES,
} from "@entro314labs/entro-auth-core/error";
import { generateId } from "@entro314labs/entro-auth-core/utils/id";
import { getSessionDefaultFields } from "../db/schema";
import type { Session, User } from "../types";
import { getDate } from "../utils/date";

/** The session a call made through `auth.api.$asUser` runs under. */
export type ActorSession = {
	session: Session & Record<string, unknown>;
	user: User & Record<string, unknown>;
};

/**
 * The actor sessions of the calls running now, by token.
 *
 * Only {@link withAsUser} adds to it, and only for as long as its call runs.
 * The token is random and never stored, so a request cannot name one: an HTTP
 * request cannot make itself an actor. It is keyed by the token, not the
 * object, because the context a call runs in can be copied on its way.
 */
const actors = new Map<string, ActorSession>();

/**
 * Whether a session is one that `$asUser` made for a call, in which no person
 * signed in.
 *
 * Endpoints that need proof that a person is present (a fresh session, or the
 * session read again from the store) refuse it.
 */
export function isActorSession(session: object): boolean {
	return (
		"token" in session &&
		typeof session.token === "string" &&
		actors.has(session.token)
	);
}

/**
 * The actor a call was given by `$asUser`, read from the `context` it passes
 * to the endpoint. Anything else there is ignored.
 */
export function readActor(context: unknown): ActorSession | null {
	if (typeof context !== "object" || context === null) return null;
	if (!("session" in context)) return null;
	const actor = context.session;
	if (typeof actor !== "object" || actor === null) return null;
	if (!("session" in actor)) return null;
	const session = actor.session;
	if (typeof session !== "object" || session === null) return null;
	if (!("token" in session) || typeof session.token !== "string") return null;
	const known = actors.get(session.token);
	// The very object $asUser made, not one that names its token.
	return known === actor ? known : null;
}

/**
 * Makes the session a call through `$asUser` runs under. It lives in memory
 * for that call only: nothing is written, no session hook runs, and no
 * session of the user's own is used or changed.
 */
async function createActor(
	ctx: AuthContext,
	userId: string,
): Promise<ActorSession> {
	const user = await ctx.internalAdapter.findUserById(userId);
	if (!user) {
		throw APIError.from("NOT_FOUND", BASE_ERROR_CODES.USER_NOT_FOUND);
	}
	const now = new Date();
	const actor: ActorSession = {
		session: {
			...getSessionDefaultFields(ctx.options),
			id: generateId(32),
			token: generateId(32),
			userId: user.id,
			expiresAt: getDate(ctx.sessionConfig.expiresIn, "sec"),
			createdAt: now,
			updatedAt: now,
			ipAddress: "",
			userAgent: "",
		},
		user,
	};
	actors.set(actor.session.token, actor);
	return actor;
}

type APIMethod = (input?: Record<string, unknown>) => Promise<unknown>;

function isAPIMethod(value: unknown): value is APIMethod {
	return typeof value === "function";
}

/**
 * Adds `$asUser(userId)` to `auth.api`: the same methods, each run as that
 * user, with no request headers needed. The endpoint's own checks still run
 * against the user. It is not enumerable, so code that lists the endpoints
 * of `auth.api` does not see it, and there is no HTTP route for it.
 */
export function withAsUser(
	api: Record<string, unknown>,
	authContext: Promise<AuthContext>,
): void {
	const asUser = (userId: string) => {
		const view: Record<string, APIMethod> = {};
		for (const [key, method] of Object.entries(api)) {
			if (!isAPIMethod(method)) continue;
			view[key] = async (input) => {
				const actor = await createActor(await authContext, userId);
				try {
					return await method({
						...input,
						context: { session: actor },
					});
				} finally {
					actors.delete(actor.session.token);
				}
			};
		}
		return view;
	};
	Object.defineProperty(api, "$asUser", { value: asUser, enumerable: false });
}
