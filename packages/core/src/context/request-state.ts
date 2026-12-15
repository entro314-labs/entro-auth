import type { AsyncLocalStorage } from "@entro-auth/core/async_hooks";
import { getAsyncLocalStorage } from "@entro-auth/core/async_hooks";
import { __getEntroAuthGlobal } from "./global";

export type RequestStateWeakMap = WeakMap<object, any>;

const ensureAsyncStorage = async () => {
	const entroAuthGlobal = __getEntroAuthGlobal();
	const existing = entroAuthGlobal.context.requestStateAsyncStorage;
	if (existing) {
		return existing as AsyncLocalStorage<RequestStateWeakMap>;
	}
	const AsyncLocalStorage = await getAsyncLocalStorage();
	entroAuthGlobal.context.requestStateAsyncStorage ??=
		new AsyncLocalStorage<RequestStateWeakMap>();
	return entroAuthGlobal.context
		.requestStateAsyncStorage as AsyncLocalStorage<RequestStateWeakMap>;
};

export async function getRequestStateAsyncLocalStorage() {
	return ensureAsyncStorage();
}

export async function hasRequestState() {
	const als = await ensureAsyncStorage();
	return als.getStore() !== undefined;
}

export async function getCurrentRequestState(): Promise<RequestStateWeakMap> {
	const als = await ensureAsyncStorage();
	const store = als.getStore();
	if (!store) {
		throw new Error(
			"No request state found. Please make sure you are calling this function within a `runWithRequestState` callback.",
		);
	}
	return store;
}

export async function runWithRequestState<T>(
	store: RequestStateWeakMap,
	fn: () => T,
): Promise<T> {
	const als = await ensureAsyncStorage();
	return als.run(store, fn);
}

export interface RequestState<T> {
	get(): Promise<T>;
	set(value: T): Promise<void>;

	// A unique reference used as a key to identify this state within the request's WeakMap. Useful for debugging purposes.
	readonly ref: Readonly<object>;
}

/**
 * Defines a request-scoped state with lazy initialization.
 *
 * @param initFn - A function that initializes the state. It is called the first time `get()` is invoked within each request context, and only once per context.
 * @returns A RequestState object with `get` and `set` methods, and a unique `ref` for debugging.
 *
 * @example
 * const userState = defineRequestState(() => ({ id: '', name: '' }));
 * // Later, within a request context:
 * const user = await userState.get();
 */
export function defineRequestState<T>(
	initFn: () => T | Promise<T>,
): RequestState<T>;
export function defineRequestState(
	initFn: () => any | Promise<any>,
): RequestState<any> {
	const ref = Object.freeze({});
	return {
		get ref(): Readonly<object> {
			return ref;
		},
		async get() {
			const store = await getCurrentRequestState();
			if (store.has(ref)) return store.get(ref);
			const initial = Promise.resolve().then(initFn);
			store.set(ref, initial);
			try {
				const value = await initial;
				if (store.get(ref) === initial) store.set(ref, value);
				return value;
			} catch (error) {
				if (store.get(ref) === initial) store.delete(ref);
				throw error;
			}
		},

		async set(value) {
			const store = await getCurrentRequestState();
			store.set(ref, value);
		},
	};
}
