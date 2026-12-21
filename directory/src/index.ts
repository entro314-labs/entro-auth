/**
 * The agent directory at https://directory.entroauth.com.
 *
 * A public list of services that implement the Agent Auth Protocol, so an
 * agent can find a provider by intent or by host instead of being given its
 * URL. The agent SDK (`packages/agent`) reads it through `directoryUrl`:
 * `GET /api/search?intent=&limit=` answers `{ providers: [...] }` in the
 * shape `searchDirectoryFull` in `packages/agent/src/discovery.ts` expects.
 *
 * A listing is made by `POST /api/providers` with an origin; the directory
 * fetches that origin's discovery document itself, and the document is the
 * proof. A Cron Trigger re-checks listings; an origin leaves by no longer
 * serving the document or by serving it with `X-Robots-Tag: noindex`.
 * State lives in D1 (`migrations/`).
 *
 * Only the default export may live here: the Workers runtime reads every
 * named export of the main module as an entrypoint.
 */

import type { DirectoryOptions, EdgeCache, RateLimiter } from "./directory";
import { createDirectory } from "./directory";
import type { SqlDatabase } from "./store";

/** The Worker's bindings (wrangler.jsonc). */
interface Env {
	/** The D1 database. */
	DB: SqlDatabase;
	/** Rate Limiting bindings; optional, see wrangler.jsonc. */
	SUBMIT_LIMITER?: RateLimiter;
	SEARCH_LIMITER?: RateLimiter;
}

interface Context {
	waitUntil(promise: Promise<unknown>): void;
}

/** The network a request came from: Cloudflare's `request.cf.asn`, which a client cannot set. */
function networkOf(request: Request): string | null {
	const cf: unknown = Reflect.get(request, "cf");
	if (typeof cf !== "object" || cf === null) return null;
	const asn: unknown = Reflect.get(cf, "asn");
	return typeof asn === "number" ? `AS${asn}` : null;
}

function isEdgeCache(value: unknown): value is EdgeCache {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof Reflect.get(value, "match") === "function" &&
		typeof Reflect.get(value, "put") === "function"
	);
}

/** Workers' default cache (`caches.default`); absent outside Workers. */
function edgeCache(): EdgeCache | undefined {
	const storage: unknown = Reflect.get(globalThis, "caches");
	if (typeof storage !== "object" || storage === null) return undefined;
	const cache: unknown = Reflect.get(storage, "default");
	return isEdgeCache(cache) ? cache : undefined;
}

function fromEnv(env: Env, ctx: Context): DirectoryOptions {
	return {
		db: env.DB,
		fetch: (input, init) => fetch(input, init),
		now: Date.now,
		submitLimiter: env.SUBMIT_LIMITER,
		searchLimiter: env.SEARCH_LIMITER,
		networkOf,
		edgeCache: edgeCache(),
		waitUntil: (promise) => ctx.waitUntil(promise),
	};
}

export default {
	fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
		return createDirectory(fromEnv(env, ctx)).handle(request);
	},
	async scheduled(_controller: unknown, env: Env, ctx: Context): Promise<void> {
		await createDirectory(fromEnv(env, ctx)).refresh();
	},
};
