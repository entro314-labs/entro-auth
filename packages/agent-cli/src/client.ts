import { exec } from "node:child_process";
import { readFileSync } from "node:fs";
import type {
	AgentAuthClient,
	AgentKeyAlgorithm,
	ProviderConfig,
} from "@entro-auth/agent";
import { createAgentAuthClient } from "@entro-auth/agent";
import * as z from "zod";
import { createFileStorage } from "./storage.js";

export interface ClientConfig {
	storageDir?: string;
	directoryUrl?: string;
	hostName?: string;
	noBrowser?: boolean;
	providers?: ProviderConfig[];
	urls?: string[];
	/** Algorithm of the keys the client generates. @default "Ed25519" */
	keyAlgorithm?: AgentKeyAlgorithm;
}

/** The values `--key-algorithm` takes. */
export const KEY_ALGORITHMS = [
	"Ed25519",
	"ML-DSA-44",
	"ML-DSA-65",
	"ML-DSA-87",
] as const satisfies readonly AgentKeyAlgorithm[];

/** Reads a `--key-algorithm` value, refusing one the SDK does not generate. */
export function parseKeyAlgorithm(value: string): AgentKeyAlgorithm {
	const algorithm = KEY_ALGORITHMS.find((alg) => alg === value);
	if (!algorithm) {
		throw new Error(
			`Unknown key algorithm "${value}". Use one of: ${KEY_ALGORITHMS.join(", ")}.`,
		);
	}
	return algorithm;
}

function openBrowser(url: string): void {
	const cmd =
		process.platform === "darwin"
			? "open"
			: process.platform === "win32"
				? "start"
				: "xdg-open";
	exec(`${cmd} ${JSON.stringify(url)}`);
}

export function createClient(config: ClientConfig = {}): AgentAuthClient {
	const storage = createFileStorage(config.storageDir);
	const urlMode = (config.urls?.length ?? 0) > 0;
	return createAgentAuthClient({
		storage,
		urls: config.urls,
		directoryUrl: urlMode
			? undefined
			: (config.directoryUrl ?? process.env.AGENT_AUTH_DIRECTORY_URL),
		hostName: config.hostName ?? process.env.AGENT_AUTH_HOST_NAME,
		providers: config.providers,
		keyAlgorithm: config.keyAlgorithm,
		onApprovalRequired(info) {
			const url = info.verification_uri_complete ?? info.verification_uri;
			if (url) {
				if (config.noBrowser) {
					console.error(`\nApproval required. Open: ${url}`);
				} else {
					console.error(`\nApproval required — opening browser…`);
					openBrowser(url);
				}
				if (info.user_code) {
					console.error(`  Code: ${info.user_code}`);
				}
			} else {
				console.error(`\nApproval required (method: ${info.method}). Waiting…`);
			}
		},
		onApprovalStatusChange(status) {
			console.error(`  Status: ${status}`);
		},
	});
}

const capabilitySchema = z.looseObject({
	name: z.string(),
	description: z.string(),
	location: z.string().optional(),
	input: z.record(z.string(), z.unknown()).optional(),
	approvalStrength: z.enum(["none", "session", "webauthn"]).optional(),
	output: z.record(z.string(), z.unknown()).optional(),
	grant_status: z.enum(["granted", "not_granted"]).optional(),
});

const providerConfigSchema: z.ZodType<ProviderConfig> = z.looseObject({
	version: z.string(),
	provider_name: z.string(),
	description: z.string(),
	issuer: z.string(),
	default_location: z.string().optional(),
	algorithms: z.array(z.string()),
	modes: z.array(z.enum(["delegated", "autonomous"])),
	approval_methods: z.array(z.string()),
	endpoints: z.record(z.string(), z.string()),
	capabilities: z.array(capabilitySchema).optional(),
	jwks_uri: z.string().optional(),
});

/**
 * `AGENT_AUTH_PROVIDERS` and `AGENT_AUTH_PROVIDERS_FILE` hold one provider
 * config or an array of them. Unknown fields are kept.
 */
const providersSchema = z.union([
	z.array(providerConfigSchema),
	providerConfigSchema.transform((config) => [config]),
]);

function loadProviders(): ProviderConfig[] | undefined {
	const filePath = process.env.AGENT_AUTH_PROVIDERS_FILE;
	if (filePath) {
		try {
			return providersSchema.parse(JSON.parse(readFileSync(filePath, "utf-8")));
		} catch (err) {
			console.error(`Warning: could not load providers from ${filePath}:`, err);
		}
	}
	if (process.env.AGENT_AUTH_PROVIDERS) {
		try {
			return providersSchema.parse(
				JSON.parse(process.env.AGENT_AUTH_PROVIDERS),
			);
		} catch (err) {
			console.error(
				"Warning: could not parse AGENT_AUTH_PROVIDERS env var:",
				err,
			);
		}
	}
	return undefined;
}

function loadUrls(): string[] | undefined {
	const raw = process.env.AGENT_AUTH_URLS;
	if (!raw) return undefined;
	return raw
		.split(",")
		.map((u) => u.trim())
		.filter(Boolean);
}

export function getClientConfig(): ClientConfig {
	return {
		storageDir: process.env.AGENT_AUTH_STORAGE_DIR,
		directoryUrl: process.env.AGENT_AUTH_DIRECTORY_URL,
		hostName: process.env.AGENT_AUTH_HOST_NAME,
		noBrowser: process.env.AGENT_AUTH_NO_BROWSER === "1",
		providers: loadProviders(),
		urls: loadUrls(),
	};
}
