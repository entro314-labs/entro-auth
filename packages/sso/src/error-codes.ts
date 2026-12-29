import { defineErrorCodes } from "@entro-auth/core/utils/error-codes";

/**
 * The codes this plugin answers with that a person using the application
 * reads: the ones of registering, changing and reading a provider, of
 * verifying a domain and of starting a sign-in, answered as JSON to the
 * application's own client, and the three a callback sends on to the
 * application's page as `error=<code>`. They are declared so that the i18n
 * plugin's packs can translate them and a client can compare against them.
 *
 * The places that raise them still write the code and an English message in
 * place, as upstream does, and some of those messages say more than the one
 * here (the domain that failed, which step saw the provider change). A
 * translation replaces the message by its code, so these are the wordings
 * that hold for every place a code is raised from.
 *
 * Not here, on purpose: the codes that name an option or a field of the
 * request, which the developer reads; the ones of a rejected SAML response,
 * which answer the identity provider or arrive as `invalid_saml_response`;
 * and the ones that name a set-up the plugin cannot run on.
 * `error-codes.test.ts` holds the full list.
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
	SSO_PROVIDER_REGISTRATION_DISABLED: "SSO provider registration is disabled",
	SSO_PROVIDER_LIMIT_REACHED:
		"You have reached the maximum number of SSO providers",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "You are not a member of the organization",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"You must be an organization owner or admin to register SSO providers",
	SSO_PROVIDER_ID_RESERVED:
		"This providerId is reserved and cannot be used for an SSO provider",
	SSO_PROVIDER_ALREADY_EXISTS:
		"SSO provider with this providerId already exists",
	SSO_PROVIDER_NOT_FOUND: "SSO provider not found",
	SSO_DOMAIN_NOT_VERIFIED: "Provider domain has not been verified",
	SSO_INVALID_PROVIDER: "Invalid SSO provider",
	// A stored provider at sign-in, and sent on by a callback as `error=<code>`.
	// A registrant gets `discovery_private_host`, which names the endpoint.
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"This SSO provider is on a private network and cannot be used",
	// A SAML connection with a sign-on or logout address outside
	// `saml.allowedOrigins`, at registration, on update and when it is used.
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"This SSO provider has an address that is not on the list of allowed addresses",
	SSO_PROVIDER_ACCESS_DENIED: "You don't have access to this provider",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Cannot change SSO provider identity fields while linked accounts exist",
	// Sent on by a callback as `error=<code>`.
	MISSING_USER_INFO:
		"The identity provider did not send a user ID or an email address",
	SSO_PROFILE_MAPPING_FAILED: "Unable to map the SSO profile",
	SSO_USER_RESOLUTION_FAILED: "Unable to resolve the SSO user",
});
