import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import * as clientEntry from "./client";
import { SSO_ERROR_CODES } from "./error-codes";
import { sso } from "./index";
import { SAML_ERROR_CODES } from "./saml/error-codes";

/**
 * Codes the plugin writes in place and that are not declared, each for a
 * reason that keeps it out of the i18n packs.
 */
const NOT_TRANSLATED = [
	// A rejected SAML response. Most reach the browser as a redirect with
	// `error=invalid_saml_response`; the rest answer the identity provider's
	// POST, and several carry detail (the algorithm) a translation would drop.
	"SAML_ALGORITHM_NOT_ALLOWED",
	"SAML_ASSERTION_MISSING",
	"SAML_ASSERTION_SIGNATURE_REQUIRED",
	"SAML_AUDIENCE_MISMATCH",
	"SAML_AUDIENCE_MISSING",
	"SAML_BEARER_CONFIRMATION_EXPIRED",
	"SAML_BEARER_CONFIRMATION_MISSING",
	"SAML_BEARER_NOT_ON_OR_AFTER_INVALID",
	"SAML_BEARER_NOT_ON_OR_AFTER_MISSING",
	"SAML_DESTINATION_MISMATCH",
	"SAML_INVALID_ENCODING",
	"SAML_INVALID_XML",
	"SAML_MULTIPLE_ASSERTIONS",
	"SAML_NO_ASSERTION",
	"SAML_RECIPIENT_MISMATCH",
	"SAML_RECIPIENT_MISSING",
	"SAML_RESPONSE_INVALID_XML",
	"SAML_UNKNOWN_ALGORITHM",
	// Naming an option of the plugin or a field of the request: the developer
	// reads these, and two carry detail (a size, a field) a translation drops.
	"OIDC_AUTHORIZATION_URL_MISSING",
	"OIDC_CLIENT_SECRET_REQUIRED",
	"OIDC_PRIVATE_KEY_REQUIRED",
	"OIDC_PROVIDER_NOT_CONFIGURED",
	"SAML_ADDITIONAL_PARAMS_NOT_SUPPORTED",
	"SAML_IDP_ENDPOINT_REQUIRED",
	"SAML_IDP_ENTITY_ID_REQUIRED",
	"SAML_INVALID_CONFIGURATION",
	"SAML_INVALID_POST_BINDING_LOCATION",
	"SAML_INVALID_REQUEST",
	"SAML_METADATA_TOO_LARGE",
	"SAML_PROVIDER_NOT_CONFIGURED",
	"SAML_SIGNING_KEY_MISSING",
	"SSO_CALLBACK_URL_REQUIRED",
	"SSO_CLIENT_SECRET_MIGRATION_CURSOR_STALE",
	"SSO_FIELD_NOT_ALLOWED",
	"SSO_FORCE_AUTHN_SAML_ONLY",
	"SSO_NO_FIELDS_TO_UPDATE",
	"SSO_PROVIDER_CONFIG_TYPE_MISMATCH",
	"SSO_SIGN_IN_TARGET_REQUIRED",
	"SSO_STATE_NOT_CREATED",
	// A set-up the plugin cannot run on: for the developer, not the visitor.
	"SSO_CLIENT_SECRET_MIGRATION_REQUIRES_ASYNC_CONTEXT",
	"SSO_CLIENT_SECRET_MIGRATION_REQUIRES_NATIVE_TRANSACTIONS",
	"SSO_PROVIDER_MUTATION_GUARD_REQUIRES_ASYNC_CONTEXT",
	"SSO_PROVIDER_MUTATION_GUARD_REQUIRES_NATIVE_TRANSACTIONS",
	"SSO_USER_RESOLUTION_REQUIRES_ASYNC_CONTEXT",
	"SSO_USER_RESOLUTION_REQUIRES_DATABASE_SESSIONS",
	"SSO_USER_RESOLUTION_REQUIRES_NATIVE_TRANSACTIONS",
];

function sourceFiles(directory: string): string[] {
	return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) return sourceFiles(path);
		return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")
			? [path]
			: [];
	});
}

/** Every `code: "X"` in the source, with the status of the error it is in. */
function inlineCodes(): Map<string, Set<string>> {
	const found = new Map<string, Set<string>>();
	for (const file of sourceFiles(import.meta.dirname)) {
		const source = readFileSync(file, "utf8");
		for (const match of source.matchAll(/code: "([A-Z0-9_]+)"/g)) {
			const before = source.slice(Math.max(0, match.index - 700), match.index);
			const status = [...before.matchAll(/APIError\(\s*"([A-Z_]+)"/g)].at(-1);
			const statuses = found.get(match[1]!) ?? new Set<string>();
			if (status) statuses.add(status[1]!);
			found.set(match[1]!, statuses);
		}
	}
	return found;
}

describe("the codes the SSO plugin answers with", () => {
	const inline = inlineCodes();

	it("declares every code written in place, or lists it as not translated", () => {
		expect([...inline.keys()].sort()).toEqual(
			[...Object.keys(SSO_ERROR_CODES), ...NOT_TRANSLATED].sort(),
		);
	});

	it("keeps the status of each declared code", () => {
		const statuses = Object.fromEntries(
			Object.keys(SSO_ERROR_CODES).map((code) => [
				code,
				[...(inline.get(code) ?? [])].sort(),
			]),
		);
		expect(statuses).toEqual({
			DOMAIN_VERIFIED: ["CONFLICT"],
			IDENTIFIER_TOO_LONG: ["BAD_REQUEST"],
			NO_PENDING_VERIFICATION: ["NOT_FOUND"],
			DOMAIN_VERIFICATION_FAILED: ["BAD_GATEWAY", "INTERNAL_SERVER_ERROR"],
			INVALID_DOMAIN: ["BAD_REQUEST"],
			SSO_PROVIDER_CHANGED: ["CONFLICT"],
			SSO_PROVIDER_MUTATION_REJECTED: ["CONFLICT"],
			SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH: ["BAD_REQUEST"],
			SAML_INVALID_SP_METADATA: ["BAD_REQUEST"],
			SSO_PROVIDER_REGISTRATION_DISABLED: ["FORBIDDEN"],
			SSO_PROVIDER_LIMIT_REACHED: ["FORBIDDEN"],
			SSO_NOT_AN_ORGANIZATION_MEMBER: ["BAD_REQUEST"],
			SSO_ORGANIZATION_ADMIN_REQUIRED: ["FORBIDDEN"],
			SSO_PROVIDER_ID_RESERVED: ["UNPROCESSABLE_ENTITY"],
			SSO_PROVIDER_ALREADY_EXISTS: ["UNPROCESSABLE_ENTITY"],
			SSO_PROVIDER_NOT_FOUND: ["NOT_FOUND"],
			SSO_DOMAIN_NOT_VERIFIED: ["UNAUTHORIZED"],
			SSO_INVALID_PROVIDER: ["BAD_REQUEST"],
			SSO_PROVIDER_PRIVATE_ADDRESS: ["BAD_REQUEST"],
			SSO_PROVIDER_ORIGIN_NOT_ALLOWED: ["BAD_REQUEST"],
			SSO_PROVIDER_ACCESS_DENIED: ["FORBIDDEN"],
			SSO_PROVIDER_HAS_LINKED_ACCOUNTS: ["CONFLICT"],
			MISSING_USER_INFO: ["BAD_REQUEST"],
			SSO_PROFILE_MAPPING_FAILED: ["INTERNAL_SERVER_ERROR"],
			SSO_USER_RESOLUTION_FAILED: ["INTERNAL_SERVER_ERROR"],
		});
	});

	/**
	 * What is left without a code answers the identity provider (the metadata
	 * it fetches, the response it posts) or a callback's own navigation, where
	 * no client of the application reads the body. An error with a message and
	 * no code anywhere else was a mistake once: an application could tell it
	 * from another only by its English wording.
	 */
	it("leaves an error without a code only where the identity provider is answered", () => {
		const bare: Record<string, number> = {};
		for (const file of sourceFiles(import.meta.dirname)) {
			const source = readFileSync(file, "utf8");
			for (const match of source.matchAll(
				/new APIError\(\s*"[A-Z_]+",\s*\{/g,
			)) {
				let depth = 0;
				let end = match.index + match[0].length - 1;
				for (; end < source.length; end++) {
					if (source[end] === "{") depth++;
					else if (source[end] === "}" && --depth === 0) break;
				}
				if (/\bcode\b/.test(source.slice(match.index, end))) continue;
				const name = relative(import.meta.dirname, file);
				bare[name] = (bare[name] ?? 0) + 1;
			}
		}
		expect(bare).toEqual({
			"routes/saml-pipeline.ts": 5,
			"routes/sso.ts": 4,
			"saml/timestamp.ts": 5,
			"saml-state.ts": 1,
		});
	});

	it("declares no code twice", () => {
		const shared = Object.keys(SSO_ERROR_CODES).filter(
			(code) => code in SAML_ERROR_CODES,
		);
		expect(shared).toEqual([]);
	});

	it("exports them from the client entry, and both plugins carry them", () => {
		expect(clientEntry.SSO_ERROR_CODES).toBe(SSO_ERROR_CODES);
		expect(clientEntry.SAML_ERROR_CODES).toBe(SAML_ERROR_CODES);
		const all = { ...SSO_ERROR_CODES, ...SAML_ERROR_CODES };
		expect(clientEntry.ssoClient().$ERROR_CODES).toEqual(all);
		expect(sso().$ERROR_CODES).toEqual(all);
	});
});
