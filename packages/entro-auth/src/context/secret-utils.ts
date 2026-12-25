import type { SecretConfig } from "@entro-auth/core";
import type { createLogger } from "@entro-auth/core/env";
import { isProduction } from "@entro-auth/core/env";
import { EntroAuthError } from "@entro-auth/core/error";
import { DEFAULT_SECRET } from "../utils/constants";

/**
 * Estimates the entropy of a string in bits.
 * This is a simple approximation that helps detect low-entropy secrets.
 */
function estimateEntropy(str: string): number {
	const unique = new Set(str).size;
	if (unique === 0) return 0;
	return Math.log2(Math.pow(unique, str.length));
}

export function parseSecretsEnv(
	envValue: string | undefined,
): Array<{ version: number; value: string }> | null {
	if (!envValue) return null;
	const entries = envValue.split(",").map((entry, index) => {
		entry = entry.trim();
		const colonIdx = entry.indexOf(":");
		if (colonIdx === -1) {
			throw new EntroAuthError(
				`Invalid ENTRO_AUTH_SECRETS entry at position ${index + 1}. Expected format: "<version>:<secret>"`,
			);
		}
		// Digits only, with no sign, fraction or leading zero: `parseInt` reads
		// "1x" as 1, and two spellings of one version would both be accepted.
		const rawVersion = entry.slice(0, colonIdx).trim();
		const version = Number(rawVersion);
		if (
			!/^(?:0|[1-9]\d*)$/.test(rawVersion) ||
			!Number.isSafeInteger(version)
		) {
			throw new EntroAuthError(
				`Invalid version in ENTRO_AUTH_SECRETS entry at position ${index + 1}. Version must be a non-negative integer.`,
			);
		}
		const value = entry.slice(colonIdx + 1).trim();
		if (!value) {
			throw new EntroAuthError(
				`Empty secret value for version ${version} in ENTRO_AUTH_SECRETS.`,
			);
		}
		return { version, value };
	});
	return entries;
}

export function validateSecretsArray(
	secrets: Array<{ version: number; value: string }>,
	logger: ReturnType<typeof createLogger>,
): void {
	if (secrets.length === 0) {
		throw new EntroAuthError(
			"`secrets` array must contain at least one entry.",
		);
	}
	const seen = new Set<number>();
	for (const s of secrets) {
		const rawVersion = String(s.version).trim();
		const version = Number(rawVersion);
		if (
			!/^(?:0|[1-9]\d*)$/.test(rawVersion) ||
			!Number.isSafeInteger(version)
		) {
			throw new EntroAuthError(
				`Invalid version ${s.version} in \`secrets\`. Version must be a non-negative integer.`,
			);
		}
		if (!s.value) {
			throw new EntroAuthError(
				`Empty secret value for version ${version} in \`secrets\`.`,
			);
		}
		if (isProduction && s.value === DEFAULT_SECRET) {
			throw new EntroAuthError(
				`You are using the default secret for version ${version}. Replace it in \`secrets\` or \`ENTRO_AUTH_SECRETS\`.`,
			);
		}
		if (seen.has(version)) {
			throw new EntroAuthError(
				`Duplicate version ${version} in \`secrets\`. Each version must be unique.`,
			);
		}
		seen.add(version);
	}
	const current = secrets[0]!;
	// Only the current key makes new values; older ones may be short and still
	// needed to read and verify what they made, so they are not refused.
	if (current.value.length < 32) {
		if (isProduction) {
			throw new EntroAuthError(
				`The current secret (version ${current.version}) must be at least 32 characters long in production. Generate one with \`npx @entro-auth/cli secret\` or \`openssl rand -base64 32\`.`,
			);
		}
		logger.warn(
			`[entro-auth] Warning: the current secret (version ${current.version}) should be at least 32 characters long for adequate security.`,
		);
	}
	const entropy = estimateEntropy(current.value);
	if (entropy < 120) {
		logger.warn(
			"[entro-auth] Warning: the current secret appears low-entropy. Use a randomly generated secret for production.",
		);
	}
}

/**
 * Warns about each secret beside the current one that is short enough to be
 * guessed. It is not refused, since what it made still has to be read, but it
 * verifies cookies as well, so whoever guesses it can make them.
 *
 * @param legacy - The secret set beside `secrets`, and where it is set.
 */
export function warnAboutShortEarlierSecrets(
	secrets: Array<{ version: number; value: string }>,
	legacy: { value: string; source: string },
	logger: ReturnType<typeof createLogger>,
): void {
	const [current, ...earlier] = secrets.map(({ version, value }) => ({
		value,
		source: `version ${version} in \`secrets\``,
	}));
	const known = new Set([current?.value, ...earlier.map((s) => s.value)]);
	if (
		legacy.value &&
		legacy.value !== DEFAULT_SECRET &&
		!known.has(legacy.value)
	) {
		earlier.push(legacy);
	}
	for (const { value, source } of earlier) {
		if (value.length < 32) {
			logger.warn(
				`[entro-auth] Warning: an earlier secret (${source}) is shorter than 32 characters. It also verifies cookies while it is configured, so someone who guesses it can forge them. Remove it, or replace it, as soon as the values made with it are no longer needed.`,
			);
		}
	}
}

export function buildSecretConfig(
	secrets: Array<{ version: number; value: string }>,
	legacySecret: string,
): SecretConfig {
	const keys = new Map<number, string>();
	for (const s of secrets) {
		keys.set(parseInt(String(s.version), 10), s.value);
	}
	return {
		keys,
		currentVersion: parseInt(String(secrets[0]!.version), 10),
		legacySecret:
			legacySecret && legacySecret !== DEFAULT_SECRET
				? legacySecret
				: undefined,
	};
}
