import type { Session, User } from "../types";

/** The session a call made through `auth.api.$asUser` runs under. */
export type ActorSession = {
	session: Session & Record<string, unknown>;
	user: User & Record<string, unknown>;
};

/**
 * The actor sessions of the calls running now, by token.
 *
 * Only `auth.api.$asUser` adds to it, and only for as long as its call runs.
 * The token is random and never stored, so a request cannot name one: an HTTP
 * request cannot make itself an actor. It is keyed by the token, not the
 * object, because the context a call runs in can be copied on its way.
 */
const actors = new Map<string, ActorSession>();

/** Registers the session of a call made through `$asUser`, for that call. */
export function registerActor(actor: ActorSession): void {
	actors.set(actor.session.token, actor);
}

/** Forgets the session of a call made through `$asUser`, once it is done. */
export function releaseActor(actor: ActorSession): void {
	actors.delete(actor.session.token);
}

/** The actor whose session has this token, while its call runs. */
export function getActor(token: string): ActorSession | null {
	return actors.get(token) ?? null;
}

/**
 * Whether a session is one that `$asUser` made for a call, in which no person
 * signed in.
 *
 * Endpoints that need proof that a person is present (a fresh session, or the
 * session read again from the store) refuse it, and no cookie is ever set
 * for it.
 */
export function isActorSession(session: object): boolean {
	return (
		"token" in session &&
		typeof session.token === "string" &&
		actors.has(session.token)
	);
}
