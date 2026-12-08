import type { AuthContext } from "@entro314labs/entro-auth-core";
import { createAuthMiddleware } from "@entro314labs/entro-auth-core/api";
import {
	APIError,
	BASE_ERROR_CODES,
} from "@entro314labs/entro-auth-core/error";
import { generateId } from "@entro314labs/entro-auth-core/utils/id";
import { getSessionDefaultFields } from "../db/schema";
import type { ActorSession } from "../utils/actor-session";
import { getActor, registerActor, releaseActor } from "../utils/actor-session";
import { getDate } from "../utils/date";
import { isSessionAccepted } from "./routes/session";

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
	const known = getActor(session.token);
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
	registerActor(actor);
	return actor;
}

/**
 * Puts an actor's session through every plugin's `validateSession`, as a
 * session read from a cookie is, before its call runs: a plugin that rejects
 * the user's sessions (the admin plugin, for a banned user) rejects the actor
 * too. Refused as a request without a session is, with `UNAUTHORIZED`.
 */
const acceptActor = createAuthMiddleware(async (ctx) => {
	const actor = ctx.context.session;
	if (!actor || !(await isSessionAccepted(ctx, actor))) {
		throw APIError.from("UNAUTHORIZED", {
			message: "Unauthorized",
			code: "UNAUTHORIZED",
		});
	}
});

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
				const ctx = await authContext;
				const actor = await createActor(ctx, userId);
				try {
					// Run as the dispatcher runs a hook: the input carries the context.
					const gate = {
						headers:
							input?.headers instanceof Headers ? input.headers : new Headers(),
						context: { ...ctx, session: actor },
					};
					await acceptActor(gate);
					return await method({
						...input,
						context: { session: actor },
					});
				} finally {
					releaseActor(actor);
				}
			};
		}
		return view;
	};
	Object.defineProperty(api, "$asUser", { value: asUser, enumerable: false });
}
