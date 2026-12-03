import type { AsyncLocalStorage } from "@entro314labs/entro-auth-core/async_hooks";

interface EntroAuthGlobal {
	/**
	 * The version of EntroAuth.
	 */
	version: string;
	/**
	 * Used to track the number of EntroAuth instances in the same process.
	 *
	 * Debugging purposes only.
	 */
	epoch: number;
	/**
	 * Stores the AsyncLocalStorage instances for each context.
	 */
	context: Record<string, AsyncLocalStorage<unknown>>;
	/**
	 * Schema checks keyed by adapter and schema revisions keyed by database,
	 * shared across copies of `@entro314labs/entro-auth-core`. Created on first use by the
	 * schema check, so it is absent until then, including on an object an older
	 * copy created.
	 */
	schemaRegistry?: SchemaRegistry;
}

/**
 * @internal
 */
export interface SchemaRegistry {
	checks: WeakMap<object, unknown>;
	revisions: WeakMap<object, { value: number }>;
}

const symbol = Symbol.for("entro-auth:global");
let bind: EntroAuthGlobal | null = null;

const __context: Record<string, AsyncLocalStorage<unknown>> = {};
const __entroAuthVersion: string = import.meta.env.ENTRO_AUTH_VERSION as string;

/**
 * We store context instance in the globalThis.
 *
 * The reason we do this is that some bundlers, web framework, or package managers might
 * create multiple copies of EntroAuth in the same process intentionally or unintentionally.
 *
 * For example, yarn v1, Next.js, SSR, Vite...
 *
 * @internal
 */
export function __getEntroAuthGlobal(): EntroAuthGlobal {
	if (!(globalThis as any)[symbol]) {
		(globalThis as any)[symbol] = {
			version: __entroAuthVersion,
			epoch: 1,
			context: __context,
		};
		bind = (globalThis as any)[symbol] as EntroAuthGlobal;
	}
	bind = (globalThis as any)[symbol] as EntroAuthGlobal;
	if (bind.version !== __entroAuthVersion) {
		bind.version = __entroAuthVersion;
		// Different versions of EntroAuth are loaded in the same process.
		bind.epoch++;
	}
	return (globalThis as any)[symbol] as EntroAuthGlobal;
}

export function __getCurrentEndpointContext<T>(): T | undefined {
	const storage = __getEntroAuthGlobal().context.endpointContextAsyncStorage as
		| AsyncLocalStorage<T>
		| undefined;
	return storage?.getStore();
}

export function getEntroAuthVersion(): string {
	return __getEntroAuthGlobal().version;
}
