import type { AuthMiddleware } from "../api";
import type { EntroAuthPlugin, HookEndpointContext } from "../types/plugin";

const completionKey = Symbol.for("entro-auth.internal.auth-completion");
const pendingSecondFactorUserKey = Symbol.for(
	"entro-auth.internal.pending-second-factor-user",
);
const implicitAccountLinkKey = Symbol.for(
	"entro-auth.internal.implicit-account-link",
);

/**
 * @internal A single consumer of the settled after-hook state.
 */
export type InternalAuthCompletion = {
	matcher: (context: HookEndpointContext) => boolean;
	handler: AuthMiddleware;
};

/**
 * @internal Register a first-party completion consumer without a public plugin hook.
 */
export function registerInternalAuthCompletion<T extends EntroAuthPlugin>(
	plugin: T,
	completion: InternalAuthCompletion,
): T {
	Object.defineProperty(plugin, completionKey, {
		value: completion,
	});
	return plugin;
}

/**
 * @internal Read the private completion registration during dispatch.
 */
export function getInternalAuthCompletion(
	plugin: EntroAuthPlugin,
): InternalAuthCompletion | null {
	const candidate: unknown = Reflect.get(plugin, completionKey);
	if (
		candidate &&
		typeof candidate === "object" &&
		"matcher" in candidate &&
		typeof candidate.matcher === "function" &&
		"handler" in candidate &&
		typeof candidate.handler === "function"
	) {
		return candidate as InternalAuthCompletion;
	}
	return null;
}

/**
 * @internal Carry only a challenged user's identity across the current dispatch.
 */
export function setPendingSecondFactorUser(
	context: object,
	userId: string,
): void {
	Reflect.set(context, pendingSecondFactorUserKey, userId);
}

/**
 * @internal A challenge marker does not represent an authenticated session.
 */
export function getPendingSecondFactorUser(context: object): string | null {
	const userId: unknown = Reflect.get(context, pendingSecondFactorUserKey);
	return typeof userId === "string" ? userId : null;
}

/**
 * @internal Mark, for the write that follows, that an account is being linked
 * to a user because a provider's profile matched the user's address, and not
 * because the user asked for it from a session. `null` takes the mark off.
 */
export function setImplicitAccountLink(
	context: object,
	userId: string | null,
): void {
	Reflect.set(context, implicitAccountLinkKey, userId);
}

/**
 * @internal The user an account is being linked to on a provider's word, if
 * that is what the current write is.
 */
export function getImplicitAccountLink(context: object): string | null {
	const userId: unknown = Reflect.get(context, implicitAccountLinkKey);
	return typeof userId === "string" ? userId : null;
}
