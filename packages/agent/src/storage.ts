import type {
	AgentConnection,
	HostIdentity,
	ProviderConfig,
	Storage,
} from "./types";

/**
 * Creates an in-memory storage. Suitable for short-lived processes, tests,
 * and environments where persistence isn't needed.
 * All data is lost when the process exits.
 */
export function createMemoryStorage(): Storage {
	let host: HostIdentity | null = null;
	const agents = new Map<string, AgentConnection>();
	const providers = new Map<string, ProviderConfig>();

	return {
		async getHostIdentity(): Promise<HostIdentity | null> {
			return host;
		},

		async setHostIdentity(identity: HostIdentity): Promise<void> {
			host = identity;
		},

		async deleteHostIdentity(): Promise<void> {
			host = null;
		},

		async getAgentConnection(agentId: string): Promise<AgentConnection | null> {
			return agents.get(agentId) ?? null;
		},

		async setAgentConnection(
			agentId: string,
			conn: AgentConnection,
		): Promise<void> {
			agents.set(agentId, conn);
		},

		async deleteAgentConnection(agentId: string): Promise<void> {
			agents.delete(agentId);
		},

		async listAgentConnections(): Promise<AgentConnection[]> {
			return [...agents.values()];
		},

		async getProviderConfig(issuer: string): Promise<ProviderConfig | null> {
			return providers.get(issuer) ?? null;
		},

		async setProviderConfig(
			issuer: string,
			config: ProviderConfig,
		): Promise<void> {
			providers.set(issuer, config);
		},

		async listProviderConfigs(): Promise<ProviderConfig[]> {
			return [...providers.values()];
		},
	};
}
