import type {
	EndpointContext,
	InputContext,
} from "@entro314labs/entro-auth-call";
import type { AsyncLocalStorage } from "@entro314labs/entro-auth-core/async_hooks";
import { getAsyncLocalStorage } from "@entro314labs/entro-auth-core/async_hooks";
import type { AuthContext } from "../types";
import { __getCurrentEndpointContext, __getEntroAuthGlobal } from "./global";

export type AuthEndpointContext = Partial<
	InputContext<string, any> & EndpointContext<string, any>
> & {
	context: AuthContext;
};

type AuthEndpointContextStorage = AsyncLocalStorage<AuthEndpointContext>;

const getExistingEndpointContextStorage = () => {
	return __getEntroAuthGlobal().context.endpointContextAsyncStorage as
		| AuthEndpointContextStorage
		| undefined;
};

const getOrCreateEndpointContextStorage = async () => {
	const existing = getExistingEndpointContextStorage();
	if (existing) {
		return existing;
	}
	const AsyncLocalStorage = await getAsyncLocalStorage();
	const globalContext = __getEntroAuthGlobal().context;
	const storage = (globalContext.endpointContextAsyncStorage ??=
		new AsyncLocalStorage<AuthEndpointContext>()) as AuthEndpointContextStorage;
	return storage;
};

/**
 * @deprecated Use `getCurrentAuthEndpointContext`,
 * `tryGetCurrentAuthEndpointContext`, or `runWithEndpointContext` instead.
 */
export async function getCurrentAuthContextAsyncLocalStorage() {
	return getOrCreateEndpointContextStorage();
}

/**
 * Returns the current auth endpoint context, or `undefined` when called outside
 * of `runWithEndpointContext`.
 */
export function tryGetCurrentAuthEndpointContext() {
	return __getCurrentEndpointContext<AuthEndpointContext>();
}

/**
 * Returns the current auth endpoint context.
 *
 * @throws When called outside of `runWithEndpointContext`.
 */
export function getCurrentAuthEndpointContext() {
	const authEndpointContext = tryGetCurrentAuthEndpointContext();
	if (!authEndpointContext) {
		throw new Error(
			"No auth context found. Please make sure you are calling this function within a `runWithEndpointContext` callback.",
		);
	}
	return authEndpointContext;
}

/**
 * @deprecated Use `getCurrentAuthEndpointContext` instead.
 */
export async function getCurrentAuthContext() {
	return getCurrentAuthEndpointContext();
}

export async function runWithEndpointContext<T>(
	authEndpointContext: AuthEndpointContext,
	fn: () => T,
): Promise<T> {
	const storage = await getOrCreateEndpointContextStorage();
	return storage.run(authEndpointContext, fn);
}
