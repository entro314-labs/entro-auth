import type { GenericEndpointContext } from "@entro-auth/core";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { calculateJwkThumbprint } from "jose";
import * as z from "zod";
import { DEFAULTS, TABLE } from "../constants";
import { emit } from "../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../errors";
import type {
	AdapterCreate,
	AdapterDelete,
	AdapterFindMany,
	AdapterFindOne,
	AdapterUpdate,
	Agent,
	AgentCapabilityGrant,
	AgentHost,
	ApprovalRequest,
	Capability,
	CapabilityConstraints,
	Constraints,
	DefaultHostCapabilitiesContext,
	NormalizedCapability,
	ResolvedAgentAuthOptions,
} from "../types";
import { generateUserCode, hashToken } from "../utils/approval";
import {
	findBlockedCapabilities,
	hasCapability,
	parseCapabilityIds,
} from "../utils/capabilities";
import { importPublicKey, resolveKeyAlgorithm } from "../utils/crypto";
import { resolveGrantExpiresAt } from "../utils/grant-ttl";

// ── Capability parsing schemas (§2.13) ──────────────────────

const constraintPrimitiveZ = z.union([z.string(), z.number(), z.boolean()]);
const constraintOperatorValueZ = z.union([
	z.string(),
	z.number(),
	z.boolean(),
	z.array(constraintPrimitiveZ),
]);

const capabilityConstraintsZ = z.record(
	z.string(),
	z.union([
		constraintPrimitiveZ,
		z.record(z.string(), constraintOperatorValueZ),
	]),
);

export const capabilityItemZ = z.union([
	z.string(),
	z.object({
		name: z.string(),
		constraints: capabilityConstraintsZ.optional(),
	}),
]);

/**
 * Normalize mixed capability array from API input into separate
 * ID list and constraints map. See spec §2.13.
 */
export function normalizeCapabilities(
	caps: Array<string | { name: string; constraints?: CapabilityConstraints }>,
): { ids: string[]; constraintsMap: Map<string, CapabilityConstraints> } {
	const ids: string[] = [];
	const constraintsMap = new Map<string, CapabilityConstraints>();
	for (const c of caps) {
		if (typeof c === "string") {
			ids.push(c);
		} else {
			ids.push(c.name);
			if (c.constraints) {
				constraintsMap.set(c.name, c.constraints as CapabilityConstraints);
			}
		}
	}
	return { ids, constraintsMap };
}

/**
 * Resolve the device authorization page base URL from the configured
 * `deviceAuthorizationPage` option. Returns a full URL.
 */
export function resolveDeviceAuthPage(
	opts: ResolvedAgentAuthOptions,
	origin: string,
): string {
	const page = opts.deviceAuthorizationPage;
	if (page.startsWith("http://") || page.startsWith("https://")) {
		return page.replace(/\/+$/, "");
	}
	const path = page.startsWith("/") ? page : `/${page}`;
	return `${origin}${path}`;
}

/**
 * The JWK thumbprint (RFC 7638) of a host key: the host's identity under §4.2.
 * The server computes it; a `kid` the client puts in the key is never used.
 */
export function hostKeyThumbprint(
	publicKey: Record<string, unknown>,
): Promise<string> {
	return calculateJwkThumbprint(publicKey);
}

async function storedKeyHasThumbprint(
	host: AgentHost,
	thumbprint: string,
): Promise<boolean> {
	if (!host.publicKey) return false;
	try {
		const stored: unknown = JSON.parse(host.publicKey);
		return isRecord(stored) && (await hostKeyThumbprint(stored)) === thumbprint;
	} catch {
		return false;
	}
}

/**
 * Resolve a host by the `iss` claim of a host JWT, before the JWT is verified
 * with that host's own key or key set.
 *
 * `iss` is the host's server-assigned `id`, or its key thumbprint (§4.2, what
 * the SDK sends). A thumbprint selects only a host whose stored key has that
 * thumbprint, so a `kid` column written from a client's claim (rows from before
 * the server computed it) cannot steer the lookup to another host.
 */
export async function findHostByIdOrKid(
	adapter: AdapterFindOne & AdapterFindMany,
	iss: string,
): Promise<AgentHost | null> {
	const byId = await adapter.findOne<AgentHost>({
		model: TABLE.host,
		where: [{ field: "id", value: iss }],
	});
	if (byId) return byId;

	const candidates = await adapter.findMany<AgentHost>({
		model: TABLE.host,
		where: [{ field: "kid", value: iss }],
	});
	for (const candidate of candidates) {
		if (await storedKeyHasThumbprint(candidate, iss)) return candidate;
	}
	// A host with no stored key (keys only in its JWKS) is selected by id only:
	// a kid on such a row was chosen by a client.
	return null;
}

/**
 * Find the host that holds `publicKey`, by the thumbprint the server computes
 * from it. Only a host whose stored key has the same thumbprint matches: a
 * `kid` inside `publicKey` is ignored.
 */
export async function findHostByKey(
	adapter: AdapterFindOne & AdapterFindMany,
	publicKey: Record<string, unknown>,
): Promise<AgentHost | null> {
	const thumbprint = await hostKeyThumbprint(publicKey);
	const candidates = await adapter.findMany<AgentHost>({
		model: TABLE.host,
		where: [{ field: "kid", value: thumbprint }],
	});
	for (const candidate of candidates) {
		if (await storedKeyHasThumbprint(candidate, thumbprint)) return candidate;
	}

	// Rows written before the server computed `kid` hold the client's: match
	// them by the stored key itself.
	const byStoredKey = await adapter.findOne<AgentHost>({
		model: TABLE.host,
		where: [{ field: "publicKey", value: JSON.stringify(publicKey) }],
	});
	return byStoredKey && (await storedKeyHasThumbprint(byStoredKey, thumbprint))
		? byStoredKey
		: null;
}

export async function createGrantRows(
	adapter: AdapterCreate & AdapterDelete & AdapterFindMany,
	agentId: string,
	capabilityIds: string[],
	grantedBy: string | null,
	grantOpts?: {
		clearExisting?: boolean;
		status?: "active" | "pending";
		reason?: string | null;
		constraintsMap?: Map<string, Constraints | null>;
	},
	ttlContext?: {
		pluginOpts: ResolvedAgentAuthOptions;
		hostId: string | null;
		userId: string | null;
	},
	constraintsMap?: Map<string, CapabilityConstraints>,
): Promise<void> {
	if (grantOpts?.clearExisting) {
		const existing = await adapter.findMany<{ id: string }>({
			model: TABLE.grant,
			where: [{ field: "agentId", value: agentId }],
		});
		for (const grant of existing) {
			await adapter.delete({
				model: TABLE.grant,
				where: [{ field: "id", value: grant.id }],
			});
		}
	}

	const status = grantOpts?.status ?? "active";
	const now = new Date();
	for (const cap of capabilityIds) {
		const expiresAt =
			status === "active" && ttlContext
				? await resolveGrantExpiresAt(ttlContext.pluginOpts, cap, {
						agentId,
						hostId: ttlContext.hostId,
						userId: ttlContext.userId,
					})
				: null;
		const constraints =
			grantOpts?.constraintsMap?.get(cap) ?? constraintsMap?.get(cap) ?? null;
		await adapter.create({
			model: TABLE.grant,
			data: {
				agentId,
				capability: cap,
				constraints,
				grantedBy,
				deniedBy: null,
				expiresAt,
				status,
				reason: grantOpts?.reason ?? null,
				createdAt: now,
				updatedAt: now,
			},
		});
	}
}

/**
 * Format grants for API response — `agent_capability_grants` array (§6.5).
 *
 * Active grants include full capability details (`description`, `input`, `output`)
 * when `capabilityDefs` is provided, plus effective `constraints` when scoped.
 * Pending grants include only `capability` and `status`.
 * Denied grants include `capability`, `status`, and optional `reason`.
 *
 * Set `compact: true` for introspect responses (§5.12) which return
 * only `capability` and `status` — no details, no constraints.
 */
export function formatGrantsResponse(
	grants: AgentCapabilityGrant[],
	capabilityDefs?: Capability[],
	opts?: { compact?: boolean },
): Array<Record<string, unknown>> {
	const withoutConsumed = grants.filter((g) => g.status !== "consumed");

	const STATUS_PRIORITY: Record<string, number> = {
		active: 0,
		pending: 1,
		denied: 2,
		revoked: 3,
	};
	const best = new Map<string, AgentCapabilityGrant>();
	for (const g of withoutConsumed) {
		const existing = best.get(g.capability);
		if (!existing) {
			best.set(g.capability, g);
			continue;
		}
		const gPrio = STATUS_PRIORITY[g.status] ?? 9;
		const ePrio = STATUS_PRIORITY[existing.status] ?? 9;
		if (gPrio < ePrio) {
			best.set(g.capability, g);
		} else if (
			gPrio === ePrio &&
			new Date(g.createdAt) > new Date(existing.createdAt)
		) {
			best.set(g.capability, g);
		}
	}
	const deduplicated = Array.from(best.values());

	const defsMap = capabilityDefs
		? new Map(capabilityDefs.map((c) => [c.name, c]))
		: null;

	return deduplicated.map((g) => {
		const base: Record<string, unknown> = {
			capability: g.capability,
			status: g.status,
		};

		if (opts?.compact) return base;

		if (g.status === "active") {
			if (g.grantedBy) base.granted_by = g.grantedBy;
			if (g.constraints) base.constraints = g.constraints;
			if (g.expiresAt) base.expires_at = new Date(g.expiresAt).toISOString();

			if (defsMap && defsMap.has(g.capability)) {
				const def = defsMap.get(g.capability)!;
				base.description = def.description;
				if (def.input) base.input = def.input;
				if (def.output) base.output = def.output;
			}
		}

		if ((g.status === "denied" || g.status === "pending") && g.reason) {
			base.reason = g.reason;
		}

		return base;
	});
}

/** Filter grants to only active, non-expired ones. */
export function activeGrants(
	grants: AgentCapabilityGrant[],
): AgentCapabilityGrant[] {
	const now = new Date();
	return grants.filter(
		(g) =>
			g.status === "active" && (!g.expiresAt || new Date(g.expiresAt) > now),
	);
}

export async function buildApprovalInfo(
	opts: ResolvedAgentAuthOptions,
	adapter: AdapterCreate & AdapterUpdate,
	internalAdapter: {
		findUserById: (id: string) => Promise<{ id: string; email: string } | null>;
	},
	context: {
		origin: string;
		agentId: string;
		userId: string | null;
		agentName: string;
		hostId: string | null;
		capabilities: string[];
		preferredMethod?: string;
		loginHint?: string;
		bindingMessage?: string;
	},
): Promise<Record<string, unknown>> {
	const resolved = await opts.resolveApprovalMethod({
		userId: context.userId,
		agentName: context.agentName,
		hostId: context.hostId,
		capabilities: context.capabilities,
		preferredMethod: context.preferredMethod,
		supportedMethods: opts.approvalMethods,
	});

	const method = opts.approvalMethods.includes(resolved)
		? resolved
		: "device_authorization";

	const now = new Date();
	const expiresIn = DEFAULTS.cibaExpiresIn;
	const interval = DEFAULTS.cibaInterval;
	const expiresAt = new Date(now.getTime() + expiresIn * 1000);
	const capabilitiesStr = context.capabilities.join(" ") || null;

	if (method === "ciba" && context.userId) {
		const user = await internalAdapter.findUserById(context.userId);
		if (user) {
			await adapter.create<Record<string, unknown>, ApprovalRequest>({
				model: TABLE.approval,
				data: {
					method: "ciba",
					agentId: context.agentId,
					hostId: context.hostId,
					userId: context.userId,
					capabilities: capabilitiesStr,
					status: "pending",
					userCodeHash: null,
					loginHint: context.loginHint ?? user.email,
					bindingMessage:
						context.bindingMessage ??
						`Agent "${context.agentName}" requesting approval`,
					clientNotificationToken: null,
					clientNotificationEndpoint: null,
					deliveryMode: "poll",
					interval,
					lastPolledAt: null,
					expiresAt,
					createdAt: now,
					updatedAt: now,
				},
			});
			return {
				method: "ciba",
				expires_in: expiresIn,
				interval,
			};
		}
	}

	const userCode = generateUserCode();
	const codeHash = await hashToken(userCode);

	const approvalReq = await adapter.create<
		Record<string, unknown>,
		ApprovalRequest
	>({
		model: TABLE.approval,
		data: {
			method: "device_authorization",
			agentId: context.agentId,
			hostId: context.hostId,
			userId: context.userId,
			capabilities: capabilitiesStr,
			status: "pending",
			userCodeHash: codeHash,
			loginHint: context.loginHint ?? null,
			bindingMessage: context.bindingMessage ?? null,
			clientNotificationToken: null,
			clientNotificationEndpoint: null,
			deliveryMode: null,
			interval,
			lastPolledAt: null,
			expiresAt,
			createdAt: now,
			updatedAt: now,
		},
	});

	const pageBase = resolveDeviceAuthPage(opts, context.origin);

	return {
		method: "device_authorization",
		device_code: approvalReq.id,
		verification_uri: pageBase,
		verification_uri_complete: `${pageBase}?agent_id=${context.agentId}&code=${userCode}`,
		user_code: userCode,
		expires_in: expiresIn,
		interval,
	};
}

export async function isDynamicHostAllowed(
	opts: ResolvedAgentAuthOptions,
	ctx: GenericEndpointContext,
): Promise<boolean> {
	const flag = opts.allowDynamicHostRegistration;
	if (typeof flag === "function") return flag(ctx);
	return flag;
}

export async function resolveDefaultHostCapabilities(
	opts: ResolvedAgentAuthOptions,
	context: DefaultHostCapabilitiesContext,
): Promise<string[]> {
	const val = opts.defaultHostCapabilities;
	if (typeof val === "function") return val(context);
	return val;
}

/**
 * Refuses a public key before it is stored (§5.1): one that is malformed,
 * carries private key material, cannot be imported (or is RSA under 2048
 * bits), or resolves to an algorithm outside `allowedAlgorithms`.
 */
export async function validatePublicKey(
	publicKey: Record<string, unknown>,
	allowedAlgorithms: string[],
): Promise<void> {
	const resolved = resolveKeyAlgorithm(publicKey);
	if (!resolved.ok) {
		throw agentError(
			"BAD_REQUEST",
			resolved.error === "invalid_public_key"
				? ERR.INVALID_PUBLIC_KEY
				: ERR.UNSUPPORTED_ALGORITHM,
			resolved.error === "invalid_public_key"
				? resolved.reason
				: `${resolved.reason}. Accepted: ${allowedAlgorithms.join(", ")}`,
		);
	}
	if (!allowedAlgorithms.includes(resolved.name)) {
		throw agentError(
			"BAD_REQUEST",
			ERR.UNSUPPORTED_ALGORITHM,
			`Key algorithm "${resolved.name}" is not allowed. Accepted: ${allowedAlgorithms.join(", ")}`,
		);
	}
	const imported = await importPublicKey(publicKey, resolved.alg);
	if (!imported.ok) {
		throw agentError("BAD_REQUEST", ERR.INVALID_PUBLIC_KEY, imported.reason);
	}
}

export function validateCapabilityIds(
	capabilityIds: string[],
	opts: ResolvedAgentAuthOptions,
): void {
	if (capabilityIds.length > 0 && opts.blockedCapabilities.length > 0) {
		const blocked = findBlockedCapabilities(
			capabilityIds,
			opts.blockedCapabilities,
		);
		if (blocked.length > 0) {
			throw agentError(
				"BAD_REQUEST",
				ERR.CAPABILITY_BLOCKED,
				`Blocked capabilities: ${blocked.join(", ")}`,
			);
		}
	}
}

/**
 * Validate that capabilities with `requiredConstraints` have all
 * required fields present in the agent's proposed constraints.
 * Rejects the request with a descriptive error if any are missing.
 */
export function validateRequiredConstraints(
	normalizedCaps: NormalizedCapability[] | null,
	opts: ResolvedAgentAuthOptions,
): void {
	if (!normalizedCaps || !opts.capabilities) return;

	const capDefs = new Map(opts.capabilities.map((c) => [c.name, c]));

	for (const req of normalizedCaps) {
		const def = capDefs.get(req.name);
		if (!def?.requiredConstraints || def.requiredConstraints.length === 0)
			continue;

		const proposed = req.constraints;
		if (!proposed) {
			throw agentError(
				"BAD_REQUEST",
				ERR.INVALID_REQUEST,
				`Capability "${req.name}" requires constraints on: ${def.requiredConstraints.join(", ")}. ` +
					`Request it as: { name: "${req.name}", constraints: { ${def.requiredConstraints.map((f) => `${f}: ...`).join(", ")} } }`,
			);
		}

		const missing = def.requiredConstraints.filter((f) => !(f in proposed));
		if (missing.length > 0) {
			throw agentError(
				"BAD_REQUEST",
				ERR.INVALID_REQUEST,
				`Capability "${req.name}" is missing required constraint fields: ${missing.join(", ")}.`,
			);
		}
	}
}

export async function validateCapabilitiesExist(
	capabilityIds: string[],
	opts: ResolvedAgentAuthOptions,
	logger: GenericEndpointContext["context"]["logger"],
): Promise<void> {
	if (capabilityIds.length === 0) return;

	const hasStaticList = opts.capabilities && opts.capabilities.length > 0;
	const hasCustomValidator = !!opts.validateCapabilities;

	if (!hasStaticList && !hasCustomValidator) {
		logger.warn(
			`[agent-auth] Capabilities requested (${capabilityIds.join(", ")}) but no capabilities list or ` +
				"validateCapabilities function is configured. All names are accepted unchecked.",
		);
		return;
	}

	if (hasStaticList) {
		const known = new Set(opts.capabilities!.map((c) => c.name));
		const unknown = capabilityIds.filter((id) => !known.has(id));
		if (unknown.length > 0) {
			// §5.13: SHOULD include invalid_capabilities list
			throw agentError(
				"BAD_REQUEST",
				ERR.INVALID_CAPABILITIES,
				undefined,
				undefined,
				{
					invalid_capabilities: unknown,
				},
			);
		}
	}

	if (hasCustomValidator) {
		const valid = await opts.validateCapabilities!(capabilityIds);
		if (!valid) {
			throw agentError("BAD_REQUEST", ERR.INVALID_CAPABILITIES);
		}
	}
}

/**
 * The base URL a request was resolved to, without a trailing slash: what a
 * new host records as its `audience`.
 */
export function currentAudience(ctx: GenericEndpointContext): string {
	return ctx.context.baseURL.replace(/\/+$/, "");
}

/**
 * With a dynamic base URL (`baseURL.allowedHosts`), refuses a host, or an
 * agent of that host, used under another base URL than the one the host was
 * created under, so a host registered at one allowed host cannot be used at
 * another. Called only once the host's or agent's own JWT has verified.
 *
 * A host created before its base URL was recorded is bound here to the base
 * URL of its first verified request: the write applies only while the row
 * still has none (`audience IS NULL`), and when another request bound it
 * first, the row is read again and compared, so two first requests under
 * different names cannot both pass. With a static base URL there is one
 * audience and nothing to check.
 */
export async function checkHostAudience(
	ctx: GenericEndpointContext,
	opts: ResolvedAgentAuthOptions,
	host: Pick<AgentHost, "id" | "audience">,
): Promise<void> {
	if (!opts.dynamicBaseURL) return;
	const current = currentAudience(ctx);
	let recorded = host.audience ?? null;
	if (recorded === null) {
		const bound = await ctx.context.adapter.incrementOne<AgentHost>({
			model: TABLE.host,
			where: [
				{ field: "id", value: host.id },
				{ field: "audience", value: null },
			],
			increment: {},
			set: { audience: current },
		});
		if (bound?.audience === current) return;
		const row = await ctx.context.adapter.findOne<AgentHost>({
			model: TABLE.host,
			where: [{ field: "id", value: host.id }],
		});
		recorded = row?.audience ?? null;
	}
	if (recorded !== current) {
		throw agentError(
			"UNAUTHORIZED",
			ERR.INVALID_JWT,
			"This host was registered under another base URL: use it, and its agents, under that base URL only.",
		);
	}
}

/**
 * Whether a JWT's `aud` names this server: its base URL as the framework
 * resolved it (configured, or matched against `baseURL.allowedHosts`), or
 * `also` when the caller names one more accepted value
 * (the location of the single capability an introspected JWT is for, or the
 * app route a JWT checked through `verifyAgentRequest` is bound to). A
 * request selects at most one of the allowed hosts; a JWT made for another
 * server does not pass here because a request names that server.
 */
export function verifyAudience(
	audValues: unknown,
	baseURL: string,
	also?: string,
): boolean {
	const accepted = new Set([baseURL.replace(/\/$/, "")]);
	if (also) {
		accepted.add(also);
	}
	const values = Array.isArray(audValues) ? audValues : [audValues];
	return values.some((a) => accepted.has(String(a)));
}

/**
 * Look up the `location` URL for a specific capability (§2.15).
 * Returns `undefined` if the capability has no custom location.
 */
export function getCapabilityLocation(
	capabilities: Array<{ name: string; location?: string }> | undefined,
	capabilityName: string,
): string | undefined {
	if (!capabilities) return undefined;
	const cap = capabilities.find((c) => c.name === capabilityName);
	return cap?.location;
}

/**
 * Claim all active autonomous agents under a host (§3.4).
 * Called when a previously unlinked host acquires a user_id.
 * Each autonomous agent's capabilities are revoked and status set to "claimed".
 */
async function claimAutonomousAgents(
	adapter: AdapterFindMany & AdapterUpdate,
	opts: ResolvedAgentAuthOptions,
	ctx: GenericEndpointContext,
	params: {
		hostId: string;
		userId: string;
	},
): Promise<void> {
	const agents = await adapter.findMany<Agent>({
		model: TABLE.agent,
		where: [{ field: "hostId", value: params.hostId }],
	});

	const now = new Date();
	const autonomous = agents.filter(
		(a) => a.mode === "autonomous" && a.status === "active",
	);

	for (const agent of autonomous) {
		const grants = await adapter.findMany<AgentCapabilityGrant>({
			model: TABLE.grant,
			where: [{ field: "agentId", value: agent.id }],
		});

		const activeCapabilities = grants
			.filter((g) => g.status === "active")
			.map((g) => g.capability);

		for (const grant of grants) {
			await adapter.update({
				model: TABLE.grant,
				where: [{ field: "id", value: grant.id }],
				update: { status: "revoked", updatedAt: now },
			});
		}

		await adapter.update({
			model: TABLE.agent,
			where: [{ field: "id", value: agent.id }],
			update: {
				status: "claimed",
				userId: params.userId,
				updatedAt: now,
			},
		});

		await opts.onAutonomousAgentClaimed?.({
			ctx,
			agentId: agent.id,
			hostId: params.hostId,
			userId: params.userId,
			agentName: agent.name,
			capabilities: activeCapabilities,
		});

		emit(
			opts,
			{
				type: "agent.claimed",
				actorId: params.userId,
				agentId: agent.id,
				hostId: params.hostId,
				metadata: { capabilities: activeCapabilities },
			},
			ctx,
		);
	}
}

/**
 * Activate a pending agent and link its host to the approving user
 * if the host is unclaimed or owned by a different user.
 *
 * When the host is already linked to a different user, all agents on
 * that host belonging to the previous user are revoked and the host
 * is transferred to the new approving user.
 */
export async function activatePendingAgent(
	adapter: AdapterFindOne & AdapterFindMany & AdapterUpdate,
	opts: ResolvedAgentAuthOptions,
	ctx: GenericEndpointContext,
	params: {
		agentId: string;
		userId: string;
		agent: { status: string; hostId: string };
	},
): Promise<void> {
	if (params.agent.status !== "pending") return;

	const now = new Date();
	const expiresAt =
		opts.agentSessionTTL > 0
			? new Date(now.getTime() + opts.agentSessionTTL * 1000)
			: null;

	await adapter.update({
		model: TABLE.agent,
		where: [{ field: "id", value: params.agentId }],
		update: {
			status: "active",
			userId: params.userId,
			activatedAt: now,
			expiresAt,
			updatedAt: now,
		},
	});

	if (params.agent.hostId) {
		const host = await adapter.findOne<AgentHost>({
			model: TABLE.host,
			where: [{ field: "id", value: params.agent.hostId }],
		});

		if (host && host.userId !== params.userId) {
			const previousUserId = host.userId ?? null;

			if (previousUserId) {
				await revokeAgentsForUserOnHost(adapter, opts, ctx, {
					hostId: host.id,
					userId: previousUserId,
					excludeAgentId: params.agentId,
				});
			}

			await claimAutonomousAgents(adapter, opts, ctx, {
				hostId: host.id,
				userId: params.userId,
			});

			await opts.onHostClaimed?.({
				ctx,
				hostId: host.id,
				userId: params.userId,
				previousUserId,
			});

			const hostUpdate: Record<string, unknown> = {
				userId: params.userId,
				status: "active",
				activatedAt: now,
				updatedAt: now,
			};

			const newDefaultCaps = await resolveDefaultHostCapabilities(opts, {
				ctx,
				mode: "delegated",
				userId: params.userId,
				hostId: host.id,
				hostName: host.name,
			});
			hostUpdate.defaultCapabilities = newDefaultCaps;

			await adapter.update({
				model: TABLE.host,
				where: [{ field: "id", value: host.id }],
				update: hostUpdate,
			});

			emit(
				opts,
				{
					type: "host.claimed",
					actorId: params.userId,
					hostId: host.id,
					metadata: { previousUserId },
				},
				ctx,
			);
		}
	}
}

/**
 * Revoke all active/pending agents on a host that belong to a specific user.
 * Used when a host is being transferred to a new user.
 */
async function revokeAgentsForUserOnHost(
	adapter: AdapterFindMany & AdapterUpdate,
	opts: ResolvedAgentAuthOptions,
	ctx: GenericEndpointContext,
	params: {
		hostId: string;
		userId: string;
		excludeAgentId?: string;
	},
): Promise<void> {
	const agents = await adapter.findMany<Agent>({
		model: TABLE.agent,
		where: [
			{ field: "hostId", value: params.hostId },
			{ field: "userId", value: params.userId },
		],
	});

	const now = new Date();

	for (const agent of agents) {
		if (agent.id === params.excludeAgentId) continue;
		if (agent.status === "revoked" || agent.status === "rejected") continue;

		const grants = await adapter.findMany<AgentCapabilityGrant>({
			model: TABLE.grant,
			where: [{ field: "agentId", value: agent.id }],
		});
		for (const grant of grants) {
			await adapter.update({
				model: TABLE.grant,
				where: [{ field: "id", value: grant.id }],
				update: { status: "revoked", updatedAt: now },
			});
		}

		await adapter.update({
			model: TABLE.agent,
			where: [{ field: "id", value: agent.id }],
			update: {
				status: "revoked",
				updatedAt: now,
			},
		});

		emit(
			opts,
			{
				type: "agent.revoked",
				actorId: params.userId,
				agentId: agent.id,
				hostId: params.hostId,
				metadata: { reason: "host_transferred" },
			},
			ctx,
		);
	}
}

/**
 * Bulk-resolve any pending approval requests for an agent.
 * Called after an agent is approved/denied so all outstanding
 * approval requests (device auth + CIBA) are kept in sync.
 */
export async function resolvePendingApprovalRequests(
	adapter: AdapterFindMany & AdapterUpdate,
	params: {
		agentId: string;
		status: "approved" | "denied";
		excludeId?: string;
	},
): Promise<ApprovalRequest[]> {
	const now = new Date();
	const pending = await adapter.findMany<ApprovalRequest>({
		model: TABLE.approval,
		where: [
			{ field: "agentId", value: params.agentId },
			{ field: "status", value: "pending" },
		],
	});
	const resolved: ApprovalRequest[] = [];
	for (const req of pending) {
		if (params.excludeId && req.id === params.excludeId) continue;
		await adapter.update({
			model: TABLE.approval,
			where: [{ field: "id", value: req.id }],
			update: { status: params.status, updatedAt: now },
		});
		resolved.push({ ...req, status: params.status });
	}
	return resolved;
}

/**
 * Fire-and-forget CIBA push/ping notification for resolved approval requests.
 */
/**
 * Try to auto-grant a capability from the host's default budget.
 *
 * When an agent executes a capability it doesn't have a grant for,
 * this checks whether the capability falls within the host's
 * `defaultCapabilities` budget. If so, it creates an active grant
 * on the fly and returns it — avoiding a wasted round trip through
 * `request_capability`.
 *
 * Returns the newly created grant, or `null` if auto-grant isn't possible.
 */
export async function tryAutoGrantFromHostBudget(
	adapter: AdapterFindOne & AdapterFindMany & AdapterCreate,
	opts: ResolvedAgentAuthOptions,
	ctx: GenericEndpointContext,
	params: {
		agentId: string;
		hostId: string;
		userId: string | null;
		capabilityName: string;
	},
): Promise<AgentCapabilityGrant | null> {
	const host = await adapter.findOne<AgentHost>({
		model: TABLE.host,
		where: [{ field: "id", value: params.hostId }],
	});
	if (!host || host.status !== "active") return null;

	const budget = parseCapabilityIds(host.defaultCapabilities);
	if (!hasCapability(budget, params.capabilityName)) return null;

	// Don't auto-grant if the capability was explicitly revoked or denied
	// ("consumed" grants are one-time-use completions and should not block re-granting)
	const existingGrants = await adapter.findMany<AgentCapabilityGrant>({
		model: TABLE.grant,
		where: [
			{ field: "agentId", value: params.agentId },
			{ field: "capability", value: params.capabilityName },
		],
	});
	const hasRevokedOrDenied = existingGrants.some(
		(g) => g.status === "revoked" || g.status === "denied",
	);
	if (hasRevokedOrDenied) return null;

	const expiresAt = await resolveGrantExpiresAt(opts, params.capabilityName, {
		agentId: params.agentId,
		hostId: params.hostId,
		userId: params.userId,
	});

	const now = new Date();
	const grant = await adapter.create<
		Record<string, unknown>,
		AgentCapabilityGrant
	>({
		model: TABLE.grant,
		data: {
			agentId: params.agentId,
			capability: params.capabilityName,
			constraints: null,
			grantedBy: host.userId ?? null,
			deniedBy: null,
			expiresAt,
			status: "active",
			reason: "auto_granted_from_host_budget",
			createdAt: now,
			updatedAt: now,
		},
	});

	emit(
		opts,
		{
			type: "capability.granted",
			actorType: "system",
			agentId: params.agentId,
			hostId: params.hostId,
			metadata: {
				capabilities: [params.capabilityName],
				auto: true,
			},
		},
		ctx,
	);

	return grant;
}

export async function deliverApprovalNotifications(
	requests: ApprovalRequest[],
	payload: Record<string, unknown>,
): Promise<void> {
	for (const req of requests) {
		if (
			req.method !== "ciba" ||
			!req.clientNotificationEndpoint ||
			!req.clientNotificationToken
		)
			continue;
		if (req.deliveryMode !== "ping" && req.deliveryMode !== "push") continue;
		try {
			await globalThis.fetch(req.clientNotificationEndpoint, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${req.clientNotificationToken}`,
				},
				body: JSON.stringify(payload),
			});
		} catch {
			// fire-and-forget
		}
	}
}

/**
 * Generate a short display name when a stored name is null.
 * Uses the first 8 chars of the ID to create a readable fallback
 * like "Device a1b2c3d4" or "Agent a1b2c3d4".
 */
export function displayName(
	name: string | null | undefined,
	id: string,
	prefix: string,
): string {
	if (name) return name;
	return `${prefix} ${id.slice(0, 8)}`;
}
