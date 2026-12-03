import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import { base64Url } from "@entro314labs/entro-auth-core/utils/base64";
import { createHash } from "@entro314labs/entro-auth-core/utils/hash";
import { setSessionCookie } from "../../cookies";
import type { Session, User } from "../../types";

export const defaultKeyHasher = async (token: string) => {
	const hash = await createHash("SHA-256").digest(
		new TextEncoder().encode(token),
	);
	const hashed = base64Url.encode(new Uint8Array(hash), {
		padding: false,
	});
	return hashed;
};

/**
 * Renews the session that asked for a change to its account's two-factor,
 * once the change is written: a new token, so a copy of the old one is worth
 * nothing, and the cookie carries the user as it is now. It stays the same
 * session, so what was issued in it (an OAuth grant, for one) stays valid.
 *
 * The change stands whatever happens here, so this never throws for a
 * session that could not be renewed. One that another request replaced or
 * ended meanwhile is left alone: writing its dead token back would put it
 * over the cookie the browser holds now. One that an update hook of the
 * application refused to renew keeps its token and gets the user of now.
 *
 * @returns The session to answer with: the renewed one, or the one given.
 */
export async function renewSessionAfterChange(
	ctx: GenericEndpointContext,
	session: Session,
	user: User,
): Promise<Session> {
	const { internalAdapter } = ctx.context;
	const renewed = await internalAdapter.renewSession(session.token);
	if (renewed) {
		await setSessionCookie(ctx, { session: renewed, user });
		return renewed;
	}
	const current = await internalAdapter.findSession(session.token);
	if (current) await setSessionCookie(ctx, { session: current.session, user });
	return session;
}
