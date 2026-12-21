import type { GenericEndpointContext } from "@entro-auth/core";
import { CLOCK_SKEW_TOLERANCE_SEC } from "../constants";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type { ResolvedAgentAuthOptions } from "../types";
import type { JtiCacheStore } from "./jti-cache";

const SHARED_PREFIX = "agent-auth:jti:";

/**
 * Routes that create or change hosts and agents, or put a request in front
 * of a user: a JWT's `jti` on these is recorded in storage every instance
 * shares (see {@link claimSharedJti}). `/agent/register` and `/agent/claim`
 * check their host JWT themselves, and key proofs are recorded by
 * `submittedHostKey`; both also use the shared storage.
 */
export const SHARED_REPLAY_PATHS: ReadonlySet<string> = new Set([
	"/agent/rotate-key",
	"/host/rotate-key",
	"/agent/revoke",
	"/host/revoke",
	"/agent/device/code",
	"/agent/ciba/authorize",
	"/agent/request-capability",
]);

/**
 * Routes that run a capability: a JWT's `jti` on these is recorded in
 * secondary storage when the deployment has one, so a JWT runs once across
 * instances without a database write per request. Without secondary
 * storage, and on the other routes (status, session, lists, introspection),
 * the plugin's replay cache is used: per instance unless `jtiCacheStorage`
 * moves it to secondary storage.
 */
export const EXECUTE_REPLAY_PATHS: ReadonlySet<string> = new Set([
	"/capability/execute",
	"/capability/batch-execute",
]);

/**
 * The key a host JWT's `jti` is recorded under: the thumbprint of the key
 * that verified the JWT, the host identity the server computes, so a JWT is
 * recorded once whichever way it names its host (by id or by thumbprint) and
 * whether the host existed when it was first sent.
 */
function hostJtiKey(thumbprint: string, jti: string): string {
	return `host:${thumbprint}:${jti}`;
}

/**
 * Records `key` in storage that every instance of the auth server shares,
 * and answers whether this call recorded it first. Secondary storage when
 * verification values are kept there (an atomic `increment`), otherwise the
 * database's verification table through `reserveVerificationValue` (an
 * insert that the primary key makes first-writer-wins). The record expires
 * after `maxAgeSec`.
 */
export async function claimSharedJti(
	ctx: GenericEndpointContext,
	key: string,
	maxAgeSec: number,
): Promise<boolean> {
	const identifier = `${SHARED_PREFIX}${key}`;
	const storage = ctx.context.secondaryStorage;
	if (storage && !ctx.context.options.verification?.storeInDatabase) {
		return (await storage.increment(identifier, maxAgeSec)) === 1;
	}
	return ctx.context.internalAdapter.reserveVerificationValue({
		identifier,
		value: "1",
		expiresAt: new Date(Date.now() + maxAgeSec * 1000),
	});
}

/**
 * Records `key` in the deployment's secondary storage (an atomic
 * `increment`), shared by every instance; null when there is none.
 */
export async function claimSecondaryStorageJti(
	ctx: GenericEndpointContext,
	key: string,
	maxAgeSec: number,
): Promise<boolean | null> {
	const storage = ctx.context.secondaryStorage;
	if (!storage) return null;
	return (await storage.increment(`${SHARED_PREFIX}${key}`, maxAgeSec)) === 1;
}

/**
 * Refuses a host JWT without a `jti`, or whose `jti` was already recorded
 * under the thumbprint of the key that verified it: in shared storage when
 * `shared`, otherwise in the plugin's replay cache. Skipped when
 * `dangerouslySkipJtiCheck` is set.
 */
export async function claimHostJti(
	ctx: GenericEndpointContext,
	params: {
		opts: ResolvedAgentAuthOptions;
		jtiCache: JtiCacheStore | undefined;
		thumbprint: string;
		jti: unknown;
		shared: boolean;
	},
): Promise<void> {
	const { opts, jtiCache, thumbprint, jti, shared } = params;
	if (opts.dangerouslySkipJtiCheck) return;
	if (typeof jti !== "string" || !jti) {
		throw agentError("UNAUTHORIZED", ERR.INVALID_JWT);
	}
	const key = hostJtiKey(thumbprint, jti);
	const maxAgeSec = opts.jwtMaxAge + CLOCK_SKEW_TOLERANCE_SEC;
	const first = shared
		? await claimSharedJti(ctx, key, maxAgeSec)
		: jtiCache
			? await jtiCache.claim(key, maxAgeSec)
			: true;
	if (!first) {
		throw agentError("UNAUTHORIZED", ERR.JWT_REPLAY);
	}
}
