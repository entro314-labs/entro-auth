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
 * A signed-in user may read, update (with proof of a new key) and revoke only a
 * host they own; and read, update, revoke and grant capabilities to only an
 * agent they own. Anything else, including a host or agent nobody owns and one
 * owned by a member of the same organization, is answered 404. Hosts are not
 * scoped to an organization, so organization membership gives no rights over
 * another user's host.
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
	ApprovalRequest,
} from "./types";
import { hashToken, normalizeUserCode } from "./utils/approval";

type Adapter = AdapterFindOne & AdapterFindMany;

/**
 * Loads the host a signed-in user names by id and checks that the user owns
 * it. Answers 404 for a host that does not exist, that nobody owns, or that
 * another user owns.
 */
export async function authorizeUserHost(
	adapter: Adapter,
	hostId: string,
	userId: string,
): Promise<AgentHost> {
	const host = await adapter.findOne<AgentHost>({
		model: TABLE.host,
		where: [{ field: "id", value: hostId }],
	});
	if (!host || !host.userId || host.userId !== userId) {
		throw agentError("NOT_FOUND", ERR.HOST_NOT_FOUND);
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
 * The condition that selects only rows a signed-in user owns: their hosts, and
 * the approval requests addressed to them.
 */
export function ownedBy(
	userId: string,
): Array<{ field: string; value: string }> {
	return [{ field: "userId", value: userId }];
}

/**
 * The agents a signed-in user owns, by {@link agentOwner}: those whose user is
 * them, and those of their hosts that have no user yet, matching `filters`,
 * newest first.
 */
export async function findUserAgents(
	adapter: Adapter,
	userId: string,
	filters: Array<{ field: string; value: string }> = [],
	limit?: number,
): Promise<Agent[]> {
	const sortBy = { field: "createdAt", direction: "desc" as const };
	const own = await adapter.findMany<Agent>({
		model: TABLE.agent,
		where: [...ownedBy(userId), ...filters],
		sortBy,
		limit,
	});
	const hosts = await adapter.findMany<AgentHost>({
		model: TABLE.host,
		where: ownedBy(userId),
	});
	const viaHosts = (
		await Promise.all(
			hosts.map((host) =>
				adapter.findMany<Agent>({
					model: TABLE.agent,
					where: [{ field: "hostId", value: host.id }, ...filters],
					sortBy,
					limit,
				}),
			),
		)
	)
		.flat()
		.filter((agent) => !agent.userId);
	const agents = [...own, ...viaHosts].sort(
		(a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
	);
	return limit === undefined ? agents : agents.slice(0, limit);
}

/** Who is asking: an agent (its JWT), a host (its JWT), or a signed-in user. */
export type AgentCaller =
	| { kind: "agent"; agentId: string }
	| { kind: "host"; hostId: string }
	| { kind: "user"; userId: string };

/**
 * Loads the agent named by id and checks the caller may act on it: an agent
 * on itself, a host on its own agents, a signed-in user on agents they own
 * (see {@link agentOwner}). Answers 404 alike for an agent that does not
 * exist and one the caller may not act on, so the answer says nothing about
 * other users' agents.
 */
export async function authorizeAgentAccess(
	adapter: Adapter,
	agentId: string,
	caller: AgentCaller,
): Promise<Agent> {
	const agent = await adapter.findOne<Agent>({
		model: TABLE.agent,
		where: [{ field: "id", value: agentId }],
	});
	const allowed =
		!!agent &&
		(caller.kind === "agent"
			? agent.id === caller.agentId
			: caller.kind === "host"
				? agent.hostId === caller.hostId
				: (await agentOwner(adapter, agent)) === caller.userId);
	if (!agent || !allowed) {
		throw agentError("NOT_FOUND", ERR.AGENT_NOT_FOUND);
	}
	return agent;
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
	return authorizeAgentAccess(ctx.context.adapter, agentId, {
		kind: "user",
		userId,
	});
}

/**
 * What a signed-in user proved about an approval: that a request reached them
 * (`request`: a device `user_code`, or a CIBA request addressed to them), or
 * only that they own the agent (`ownership`).
 */
export type ApprovalProof = "request" | "ownership";

function isPendingRow(row: ApprovalRequest, now: Date): boolean {
	return (
		row.status === "pending" &&
		!(row.expiresAt && new Date(row.expiresAt) < now)
	);
}

async function userCodeMatches(
	row: ApprovalRequest,
	userCode: string,
): Promise<boolean> {
	return (
		!!row.userCodeHash &&
		row.userCodeHash === (await hashToken(normalizeUserCode(userCode)))
	);
}

/**
 * Checks that a signed-in user may approve or deny (or, for an active
 * autonomous agent, claim) the request they name, by the rules at the top of
 * this module, and loads the agent. A claim needs a `request` proof.
 */
export async function authorizeApproval(
	ctx: GenericEndpointContext,
	params: {
		userId: string;
		action: "approve" | "deny";
		approvalId: string | undefined;
		agentId: string | undefined;
		userCode: string | undefined;
	},
): Promise<{
	agent: Agent;
	proof: ApprovalProof;
	claim: boolean;
	/** The request the proof names, if any: an approval acts only on it. */
	request: ApprovalRequest | null;
}> {
	const { adapter } = ctx.context;
	const now = new Date();
	let agentId: string;
	let proof: ApprovalProof | null = null;
	let request: ApprovalRequest | null = null;

	if (params.approvalId) {
		const row = await adapter.findOne<ApprovalRequest>({
			model: TABLE.approval,
			where: [{ field: "id", value: params.approvalId }],
		});
		if (!row || !row.agentId) {
			throw agentError("NOT_FOUND", ERR.CAPABILITY_REQUEST_NOT_FOUND);
		}
		if (row.status !== "pending") {
			throw agentError(
				"PRECONDITION_FAILED",
				ERR.CAPABILITY_REQUEST_ALREADY_RESOLVED,
			);
		}
		if (row.expiresAt && new Date(row.expiresAt) < now) {
			throw agentError("FORBIDDEN", ERR.APPROVAL_EXPIRED);
		}
		if (row.method === "ciba") {
			if (row.userId !== params.userId) {
				throw agentError("FORBIDDEN", ERR.CAPABILITY_REQUEST_OWNER_MISMATCH);
			}
		} else if (row.method === "device_authorization") {
			if (!params.userCode) {
				throw agentError("BAD_REQUEST", ERR.INVALID_USER_CODE);
			}
			if (!(await userCodeMatches(row, params.userCode))) {
				throw agentError("FORBIDDEN", ERR.INVALID_USER_CODE);
			}
		} else {
			throw agentError("FORBIDDEN", ERR.CAPABILITY_REQUEST_OWNER_MISMATCH);
		}
		agentId = row.agentId;
		proof = "request";
		request = row;
	} else if (params.agentId) {
		agentId = params.agentId;
		const rows = await adapter.findMany<ApprovalRequest>({
			model: TABLE.approval,
			where: [
				{ field: "agentId", value: agentId },
				{ field: "status", value: "pending" },
			],
		});
		const deviceRows = rows.filter((r) => r.method === "device_authorization");
		// An expired code is ignored: re-registering issues a fresh one.
		const liveDeviceRows = deviceRows.filter((r) => isPendingRow(r, now));
		if (params.userCode) {
			for (const row of liveDeviceRows) {
				if (await userCodeMatches(row, params.userCode)) request = row;
			}
			if (!request) {
				for (const row of deviceRows) {
					if (await userCodeMatches(row, params.userCode)) {
						throw agentError("FORBIDDEN", ERR.APPROVAL_EXPIRED);
					}
				}
				throw agentError("FORBIDDEN", ERR.INVALID_USER_CODE);
			}
			proof = "request";
		} else if (params.action === "approve" && liveDeviceRows.length > 0) {
			// A device request is approved with the code shown at the device.
			throw agentError("BAD_REQUEST", ERR.INVALID_USER_CODE);
		} else {
			const ciba = rows.find(
				(r) =>
					r.method === "ciba" &&
					r.userId === params.userId &&
					isPendingRow(r, now),
			);
			if (ciba) {
				request = ciba;
				proof = "request";
			}
		}
	} else {
		throw agentError(
			"BAD_REQUEST",
			ERR.INVALID_REQUEST,
			"Either agent_id or approval_id is required.",
		);
	}

	const agent = await adapter.findOne<Agent>({
		model: TABLE.agent,
		where: [{ field: "id", value: agentId }],
	});
	if (!agent) {
		throw agentError("NOT_FOUND", ERR.AGENT_NOT_FOUND);
	}

	// A request for an agent another user already owns is that user's to answer.
	if (agent.userId && agent.userId !== params.userId) {
		throw agentError("FORBIDDEN", ERR.CAPABILITY_REQUEST_OWNER_MISMATCH);
	}
	const owner = await agentOwner(adapter, agent);
	if (!proof && owner === params.userId) {
		proof = "ownership";
	}
	if (!proof) {
		throw agentError("FORBIDDEN", ERR.CAPABILITY_REQUEST_OWNER_MISMATCH);
	}

	// An active autonomous agent nobody owns yet is claimed by its approval.
	const claim =
		agent.mode === "autonomous" && agent.status === "active" && owner === null;
	if (claim && proof !== "request") {
		throw agentError("FORBIDDEN", ERR.CAPABILITY_REQUEST_OWNER_MISMATCH);
	}
	return { agent, proof, claim, request };
}
