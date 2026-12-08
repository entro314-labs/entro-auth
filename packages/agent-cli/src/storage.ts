import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type {
	AgentConnection,
	HostIdentity,
	ProviderConfig,
	Storage,
} from "@entro314labs/entro-auth-agent";

const DEFAULT_DIR = path.join(os.homedir(), ".agent-auth");

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function deriveKey(secret: string): Uint8Array {
	return crypto.createHash("sha256").update(secret).digest();
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
	const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
	let offset = 0;
	for (const part of parts) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
}

function toBase64Url(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
	const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function encrypt(data: string, secret: string): string {
	const key = deriveKey(secret);
	const iv = crypto.randomBytes(IV_LENGTH);
	const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
		authTagLength: AUTH_TAG_LENGTH,
	});
	const encrypted = concatBytes(cipher.update(data, "utf-8"), cipher.final());
	const tag = cipher.getAuthTag();
	return toBase64Url(concatBytes(iv, tag, encrypted));
}

function decrypt(encoded: string, secret: string): string {
	const key = deriveKey(secret);
	const buf = fromBase64Url(encoded);
	const iv = buf.subarray(0, IV_LENGTH);
	const tag = buf.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
	const ciphertext = buf.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
	const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
		authTagLength: AUTH_TAG_LENGTH,
	});
	decipher.setAuthTag(tag);
	return (
		decipher.update(ciphertext, undefined, "utf-8") + decipher.final("utf-8")
	);
}

/**
 * Creates a file-based storage that persists data to disk as JSON files.
 * Data is stored in ~/.agent-auth/ by default, organized as:
 *   host.json              — single host identity (shared across providers)
 *   agents/<agent-id>.json
 *   providers/<encoded-issuer>.json
 *
 * Private keys are encrypted at rest when an encryption key is provided.
 * Files containing secrets are written with mode 0o600.
 *
 * @param dir - Directory for agent data. Defaults to `~/.agent-auth`.
 * @param encryptionKey - Key that encrypts private keys at rest with
 *   AES-256-GCM (also read from `AGENT_AUTH_ENCRYPTION_KEY`). Existing
 *   unencrypted files are read normally and re-encrypted on next write.
 */
export function createFileStorage(
	dir?: string,
	encryptionKey?: string,
): Storage {
	const baseDir = dir ?? DEFAULT_DIR;
	const encKey = encryptionKey ?? process.env.AGENT_AUTH_ENCRYPTION_KEY ?? null;
	for (const sub of ["agents", "providers"]) {
		fs.mkdirSync(path.join(baseDir, sub), { recursive: true });
	}
	fs.mkdirSync(baseDir, { recursive: true });

	if (!encKey) {
		const hint =
			"Set AGENT_AUTH_ENCRYPTION_KEY or pass encryptionKey to createFileStorage.";
		process.stderr.write(
			`[agent-auth] WARNING: Private keys will be stored unencrypted. ${hint}\n`,
		);
	}

	function encode(key: string): string {
		return encodeURIComponent(key).replace(/%/g, "_");
	}

	function readJSON<T>(filePath: string): T | null {
		try {
			return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
		} catch {
			return null;
		}
	}

	function writeJSON(filePath: string, data: unknown, secret = false): void {
		const tmpPath = `${filePath}.${Date.now()}.tmp`;
		fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), {
			encoding: "utf-8",
			mode: secret ? 0o600 : undefined,
		});
		fs.renameSync(tmpPath, filePath);
	}

	function deleteFile(filePath: string): void {
		try {
			fs.unlinkSync(filePath);
		} catch {
			/* noop */
		}
	}

	function listDir(dirPath: string): string[] {
		try {
			return fs.readdirSync(dirPath).filter((f) => f.endsWith(".json"));
		} catch {
			return [];
		}
	}

	function encryptKeypair(keypair: unknown): unknown {
		if (!encKey) return keypair;
		return { __encrypted: encrypt(JSON.stringify(keypair), encKey) };
	}

	function decryptKeypair<T>(stored: unknown): T {
		if (stored && typeof stored === "object" && "__encrypted" in stored) {
			if (!encKey) {
				throw new Error(
					"Private key is encrypted but no AGENT_AUTH_ENCRYPTION_KEY is set.",
				);
			}
			const raw = (stored as { __encrypted: string }).__encrypted;
			return JSON.parse(decrypt(raw, encKey)) as T;
		}
		return stored as T;
	}

	const hostPath = path.join(baseDir, "host.json");

	return {
		// ─── Host Identity ──────────────────────────────────────────

		async getHostIdentity(): Promise<HostIdentity | null> {
			const stored = readJSON<{
				keypair: unknown;
				createdAt: number;
			}>(hostPath);
			if (!stored) return null;
			return {
				...stored,
				keypair: decryptKeypair(stored.keypair),
			} as HostIdentity;
		},

		async setHostIdentity(host: HostIdentity): Promise<void> {
			writeJSON(
				hostPath,
				{ ...host, keypair: encryptKeypair(host.keypair) },
				true,
			);
		},

		async deleteHostIdentity(): Promise<void> {
			deleteFile(hostPath);
		},

		// ─── Agent Connection ───────────────────────────────────────

		async getAgentConnection(agentId: string): Promise<AgentConnection | null> {
			const stored = readJSON<AgentConnection & { agentKeypair: unknown }>(
				path.join(baseDir, "agents", `${encode(agentId)}.json`),
			);
			if (!stored) return null;
			return {
				...stored,
				agentKeypair: decryptKeypair(stored.agentKeypair),
			} as AgentConnection;
		},

		async setAgentConnection(
			agentId: string,
			conn: AgentConnection,
		): Promise<void> {
			writeJSON(
				path.join(baseDir, "agents", `${encode(agentId)}.json`),
				{ ...conn, agentKeypair: encryptKeypair(conn.agentKeypair) },
				true,
			);
		},

		async deleteAgentConnection(agentId: string): Promise<void> {
			deleteFile(path.join(baseDir, "agents", `${encode(agentId)}.json`));
		},

		async listAgentConnections(): Promise<AgentConnection[]> {
			const files = listDir(path.join(baseDir, "agents"));
			const result: AgentConnection[] = [];
			for (const file of files) {
				const stored = readJSON<AgentConnection & { agentKeypair: unknown }>(
					path.join(baseDir, "agents", file),
				);
				if (stored) {
					result.push({
						...stored,
						agentKeypair: decryptKeypair(stored.agentKeypair),
					} as AgentConnection);
				}
			}
			return result;
		},

		// ─── Provider Config ────────────────────────────────────────

		async getProviderConfig(issuer: string): Promise<ProviderConfig | null> {
			return readJSON(
				path.join(baseDir, "providers", `${encode(issuer)}.json`),
			);
		},

		async setProviderConfig(
			issuer: string,
			config: ProviderConfig,
		): Promise<void> {
			writeJSON(
				path.join(baseDir, "providers", `${encode(issuer)}.json`),
				config,
			);
		},

		async listProviderConfigs(): Promise<ProviderConfig[]> {
			const files = listDir(path.join(baseDir, "providers"));
			const result: ProviderConfig[] = [];
			for (const file of files) {
				const config = readJSON<ProviderConfig>(
					path.join(baseDir, "providers", file),
				);
				if (config) result.push(config);
			}
			return result;
		},
	};
}
