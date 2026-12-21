/**
 * Authorization model for hosts and agents. Every route that acts on a host or
 * an agent named by id goes through the helpers in this module, so the rules
 * below are enforced in one place.
 *
 * Ownership
 * - A host is owned by `host.userId`. A host with no user (one that registered
 *   itself and that no user has linked yet) is unowned.
 * - An agent is owned by `agent.userId`, or, when that is null, by its host's
 *   owner. An agent whose host is unowned as well is unowned.
 *
 * A signed-in user acting on a host by id:
 *
 * | host                                              | update name, capabilities | replace key or JWKS URL | revoke | switch account |
 * | ------------------------------------------------- | ------------------------- | ----------------------- | ------ | -------------- |
 * | owned by the caller                               | yes                       | yes, with proof of key  | yes    | yes            |
 * | owned by a colleague; caller owner or admin of an organization both belong to | yes | 403 | yes | yes |
 * | owned by a colleague; caller a plain member       | 404                       | 404                     | 404    | 404            |
 * | owned by anyone else                              | 404                       | 404                     | 404    | 404            |
 * | unowned                                           | 404                       | 404                     | 404    | 404            |
 *
 * Reading a host (get, list) and acting on an agent by id (get, update,
 * grant capabilities) is for the owner only; anyone else gets 404.
 *
 * A host signing its own JWT acts on itself and on its own agents only.
 *
 * How an unowned host or agent becomes owned: only through an approval that
 * proves the request reached the user (below). `/host/create` and
 * `/host/enroll` never link an existing host: a key that another host already
 * holds is refused with 409.
 *
 * Approvals (approve, deny, and the claim of an autonomous agent on
 * `/agent/approve-capability`) need one of these proofs:
 * 1. `approval_id`: a pending, unexpired approval row for the agent. A device
 *    row needs its `user_code`; a CIBA row must be addressed to the caller.
 * 2. `agent_id`: the `user_code` of a pending device row of the agent (an
 *    approval needs it whenever such a row exists), or a pending CIBA row for
 *    the agent addressed to the caller, or the caller owning the agent. Owning
 *    the agent never proves a claim: a claim exists only as a pending row.
 * Proof of presence runs after the proof and before anything takes effect.
 * A denial never changes who owns the agent.
 */
import type { GenericEndpointContext } from "@entro-auth/core";
import { TABLE } from "./constants";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "./errors";
import type {
	AdapterFindMany,
	AdapterFindOne,
	Agent,
	AgentHost,
} from "./types";

type Adapter = AdapterFindOne & AdapterFindMany;

/** Organization roles that may manage a colleague's hosts. */
const HOST_MANAGER_ROLES = new Set(["owner", "admin"]);

const MEMBER_TABLE = "member";

/** A member's roles: the organization plugin stores several comma-separated. */
function rolesOf(role: unknown): string[] {
	return typeof role === "string" ? role.split(",").map((r) => r.trim()) : [];
}

/**
 * Whether `managerId` is an owner or admin of an organization that `ownerId`
 * also belongs to. False when the organization plugin is not installed.
 */
export async function isOrganizationHostManager(
	adapter: Adapter,
	managerId: string,
	ownerId: string,
): Promise<boolean> {
	let memberships: Array<{ organizationId: string; role?: unknown }>;
	try {
		memberships = await adapter.findMany<{
			organizationId: string;
			role?: unknown;
		}>({
			model: MEMBER_TABLE,
			where: [{ field: "userId", value: managerId }],
		});
	} catch {
		// No member table: the organization plugin is not installed.
		return false;
	}
	for (const membership of memberships) {
		if (!rolesOf(membership.role).some((r) => HOST_MANAGER_ROLES.has(r))) {
			continue;
		}
		const colleague = await adapter.findMany<{ id: string }>({
			model: MEMBER_TABLE,
			where: [
				{ field: "userId", value: ownerId },
				{ field: "organizationId", value: membership.organizationId },
			],
		});
		if (colleague.length > 0) return true;
	}
	return false;
}

/**
 * What a signed-in user does to a host: `manage` is updating its name or
 * default capabilities, revoking it or switching its account; `replaceKey`
 * is replacing its key or JWKS URL.
 */
export type HostAction = "manage" | "replaceKey";

/**
 * Loads the host a signed-in user names by id and checks the user may do
 * `action` to it (see the table above). Answers 404 for a host the user may
 * not see, and 403 when an organization admin tries to replace a colleague's
 * host key.
 */
export async function authorizeUserHost(
	adapter: Adapter,
	hostId: string,
	userId: string,
	action: HostAction,
): Promise<AgentHost> {
	const host = await adapter.findOne<AgentHost>({
		model: TABLE.host,
		where: [{ field: "id", value: hostId }],
	});
	if (!host || !host.userId) {
		throw agentError("NOT_FOUND", ERR.HOST_NOT_FOUND);
	}
	if (host.userId === userId) return host;
	if (!(await isOrganizationHostManager(adapter, userId, host.userId))) {
		throw agentError("NOT_FOUND", ERR.HOST_NOT_FOUND);
	}
	if (action === "replaceKey") {
		throw agentError(
			"FORBIDDEN",
			ERR.UNAUTHORIZED,
			"Only the host's own user can replace its key.",
		);
	}
	return host;
}

/**
 * The user who owns an agent: `agent.userId`, or its host's owner when the
 * agent has none. Null for an agent nobody owns.
 */
export async function agentOwner(
	adapter: Adapter,
	agent: Pick<Agent, "userId" | "hostId">,
): Promise<string | null> {
	if (agent.userId) return agent.userId;
	if (!agent.hostId) return null;
	const host = await adapter.findOne<AgentHost>({
		model: TABLE.host,
		where: [{ field: "id", value: agent.hostId }],
	});
	return host?.userId ?? null;
}

/**
 * Loads the agent a signed-in user names by id and checks that the user owns
 * it. Answers 404 for an agent that does not exist, is unowned, or is owned by
 * someone else.
 */
export async function authorizeUserAgent(
	ctx: GenericEndpointContext,
	agentId: string,
	userId: string,
): Promise<Agent> {
	const agent = await ctx.context.adapter.findOne<Agent>({
		model: TABLE.agent,
		where: [{ field: "id", value: agentId }],
	});
	if (!agent || (await agentOwner(ctx.context.adapter, agent)) !== userId) {
		throw agentError("NOT_FOUND", ERR.AGENT_NOT_FOUND);
	}
	return agent;
}
