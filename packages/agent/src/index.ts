export type { AgentAuthClient } from "./client";
export { createAgentAuthClient } from "./client";
export { createMemoryStorage } from "./storage";
export type { KVStorageOptions, KVStore } from "./kv-storage";
export { createKVStorage } from "./kv-storage";
export {
	generateKeypair,
	HOST_KEY_PROOF_TYP,
	signAgentJWT,
	signHostJWT,
	signHostKeyProof,
} from "./crypto";
export type { BoundRequest } from "./crypto";
export { discoverProvider } from "./discovery";
export { DEFAULT_DIRECTORY_URL } from "./directory";
export { publicHostOf } from "./hosts";
export type {
	DirectoryListing,
	DirectoryListingState,
	DirectoryWarning,
} from "./directory";
export { detectHostName, detectTool } from "./host-name";
export { matchQuery, matchQueryScored } from "./search";
export type { ScoredMatch } from "./search";
export { AgentAuthSDKError } from "./types";
export {
	getAgentAuthTools,
	filterTools,
	toOpenAITools,
	toAISDKTools,
	toAnthropicTools,
} from "./tools";
export { SERVER_INSTRUCTIONS, AGENT_AUTH_SKILL } from "./instructions";

export type {
	AgentJWK,
	AgentKeyAlgorithm,
	Keypair,
	Capability,
	ApprovalStrength,
	AgentMode,
	AgentStatus,
	CapabilityGrant,
	CapabilityConstraints,
	CapabilityRequestItem,
	ConstraintPrimitive,
	ConstraintOperators,
	ConstraintValue,
	ProviderConfig,
	ApprovalInfo,
	RegisterResponse,
	StatusResponse,
	RequestCapabilityResponse,
	IntrospectResponse,
	ExecuteCapabilityResponse,
	BatchExecuteRequest,
	BatchExecuteResponseItem,
	BatchExecuteResponse,
	CapabilitiesResponse,
	AgentSessionResponse,
	CapabilitySearchResult,
	EnrollHostResponse,
	AgentConnection,
	HostIdentity,
	Storage,
	ProviderInfo,
	AgentAuthClientOptions,
	AgentAuthError,
} from "./types";

export type {
	GenerateKeypairOptions,
	SignHostJWTOptions,
	SignHostKeyProofOptions,
	SignAgentJWTOptions,
} from "./crypto";

export type { ToolDetection } from "./host-name";
export type {
	AgentAuthTool,
	ToolAnnotations,
	ToolParameters,
	ToolContext,
	ToolErrorResult,
	FilterToolsOptions,
	OpenAIToolDefinition,
	OpenAITools,
	OpenAIToolsOptions,
	AISDKTool,
	AISDKToolsOptions,
	AnthropicToolDefinition,
	AnthropicToolUseBlock,
	AnthropicToolResultBlock,
	AnthropicTools,
} from "./tools";
