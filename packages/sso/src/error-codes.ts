import { defineErrorCodes } from "@entro314labs/entro-auth-core/utils/error-codes";

/**
 * The codes this plugin answers with as JSON to the application's own client:
 * registering or changing a provider, and verifying a domain. They are
 * declared so that the i18n plugin's packs can translate them and a client
 * can compare against them.
 *
 * The places that raise them still write the code and an English message in
 * place, as upstream does, and some of those messages say more than the one
 * here (the domain that failed, which step saw the provider change). A
 * translation replaces the message by its code, so these are the wordings
 * that hold for every place a code is raised from.
 *
 * Not here, on purpose: the codes of a rejected SAML response and of a failed
 * user resolution, which reach the browser as a redirect with `error=` and
 * are worded by the application, and the ones that name a set-up the plugin
 * cannot run on. `error-codes.test.ts` holds the full list.
 */
export const SSO_ERROR_CODES = defineErrorCodes({
	DOMAIN_VERIFIED: "Domain has already been verified",
	IDENTIFIER_TOO_LONG:
		"Verification identifier exceeds the DNS label limit of 63 characters",
	NO_PENDING_VERIFICATION: "No pending domain verification exists",
	DOMAIN_VERIFICATION_FAILED:
		"Unable to verify domain ownership. Try again later",
	INVALID_DOMAIN: "Invalid domain",
	SSO_PROVIDER_CHANGED:
		"SSO provider changed while the request was in progress. Reload the provider and try again",
	SSO_PROVIDER_MUTATION_REJECTED: "SSO provider mutation is not allowed",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML service provider metadata must require signed assertions",
	SAML_INVALID_SP_METADATA: "Invalid SAML service provider metadata",
});
