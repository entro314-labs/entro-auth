import type { DefinedProperties } from "@entro-auth/core";
import type { EntroAuthPluginDBSchema } from "@entro-auth/core/db";
import type { EntroAuthPlugin } from "entro-auth";
import { mergeSchema } from "entro-auth/db";
import { warnUserWritableFields } from "./attributes";
import { describeOptions, setDescription } from "./describe";
import { initEndpoint } from "./endpoints/init";
import { tenantOf } from "./endpoints/issue";
import { metadataEndpoint, tenantMetadataEndpoint } from "./endpoints/metadata";
import { listSessionParticipantsEndpoint } from "./endpoints/participants";
import { registryEndpoints } from "./endpoints/registry";
import { resumeEndpoint } from "./endpoints/resume";
import { signingKeyEndpoints } from "./endpoints/signing-keys";
import {
	logoutEndpoint,
	sloEndpoint,
	tenantSloEndpoint,
} from "./endpoints/slo";
import { ssoEndpoint, tenantSsoEndpoint } from "./endpoints/sso";
import {
	backfillEndpoint,
	organizationDeletedHook,
	tenantEndpoints,
} from "./endpoints/tenants";
import { SAML_IDP_ERROR_CODES } from "./errors";
import { emitWithoutRequest } from "./events";
import { createExchange } from "./exchange";
import { nameIdFieldProblem } from "./nameid";
import { resolveOptions, samlIdpConfigError } from "./options";
import {
	hasOrganizationPlugin,
	warnClaimableOrganizations,
} from "./organizations";
import { managedKeyPolicy } from "./saml/identity";
import { idpCache, SSO_PATH, tenantIdpCache, withBasePath } from "./saml/idp";
import { SLO_PATH } from "./saml/logout";
import { createSpDirectory } from "./saml/sp-directory";
import { createSpMetadataCache } from "./saml/sp-metadata-refresh";
import { createTenantDirectory } from "./saml/tenant-directory";
import { createTenantKeyStore } from "./saml/tenant-keys";
import { samlIdpSchema } from "./schema";
import {
	consumeEndingBySlo,
	endParticipants,
	extendParticipants,
	forgetUserParticipants,
} from "./storage/participants";
import type { SamlIdpOptions } from "./types";
import { trimSlashes } from "./url";
import { PACKAGE_VERSION } from "./version";

export { SAML_IDP_ERROR_CODES } from "./errors";
export { identifierSecret } from "./identifier-secret";
export { persistentNameId } from "./persistent-nameid";
export { NAMEID_FORMAT } from "./types";
export { isSamlIdpConfigError, samlIdpConfigError } from "./options";
export {
	assertionExchangeError,
	getSamlIdpExchange,
	isAssertionExchangeError,
	MAX_ASSERTION_BYTES,
} from "./exchange";
export type {
	AssertionExchangeError,
	AssertionExchangeErrorCode,
	SamlIdpExchange,
	VerifiedAssertion,
} from "./exchange";
export { libxml2Validator } from "./saml/validator";
export {
	isSpMetadataError,
	serviceProviderFromMetadata,
	spMetadataError,
} from "./saml/sp-metadata";
export {
	samlIdpStatements,
	type SamlServiceProviderAction,
	type SamlSigningKeyAction,
	type SamlTenantAction,
} from "./access";
export {
	backfillMongoServiceProviderKeys,
	type MongoDbLike,
} from "./endpoints/tenants";
export type {
	SpFromMetadataOptions,
	SpFromMetadataResult,
	SpMetadataError,
} from "./saml/sp-metadata";
// An explicit list (API decision 1, before 1.0): what's here is supported; the plugin's resolved
// internals (ResolvedSamlIdpOptions, ResolvedServiceProvider) are not exported and may change.
export type {
	AttributeContext,
	AttributeMap,
	AttributeSource,
	AuthorizeContext,
	AuthorizeResult,
	AuthnContextCurrentContext,
	AuthnContextOptions,
	DigestAlgorithm,
	NameIdSource,
	OrganizationMembership,
	RequestSignaturePolicy,
	SamlAttributeValue,
	SamlIdpOptions,
	SamlIdpUser,
	SessionLimit,
	SchemaKind,
	SchemaValidationResult,
	SchemaValidator,
	ServiceProviderConfig,
	ServiceProviderEncryptionConfig,
	ServiceProviderInfo,
	ServiceProviderRecord,
	TenantDelegationOptions,
	TenantOptions,
	TenantRecord,
	TenantSigningKeyInfo,
	SignatureAlgorithm,
	SignedParts,
	SigningConfig,
	ManagedSigningConfig,
	TokenExchangeConfig,
} from "./types";
export type { SamlIdpErrorCode } from "./errors";
export type {
	SamlIdpConfigError,
	StoredServiceProviderConfig,
} from "./options";
export type {
	AssertionExchangedEvent,
	AssertionIssuedEvent,
	AuditLogOptions,
	DeniedEvent,
	LogoutEvent,
	SamlIdpEvent,
	SamlIdpEventHandlers,
	ServiceProviderChangedEvent,
	SessionEndedEvent,
	SigningKeyChangedEvent,
	TenantChangedEvent,
} from "./events";

export const samlIdp = (options: SamlIdpOptions) => {
	const resolved = resolveOptions(options);
	const directory = createSpDirectory(resolved.serviceProviders, resolved);
	const getIdp = idpCache(resolved);
	const tenants = resolved.tenants
		? createTenantDirectory(resolved.tenants.cacheMs)
		: undefined;
	// The registry API exists for host managers, and with delegation (D-059) for tenants' administrators.
	const managed =
		resolved.registry !== undefined &&
		(resolved.registry.canManage !== undefined ||
			resolved.registry.permissions ||
			resolved.tenants?.delegation !== undefined);
	const tenantKeys = resolved.tenants?.perTenantKeys
		? createTenantKeyStore(resolved.tenants.cacheMs)
		: undefined;
	// The root's managed key (D-080): cached like stored SPs, so a rotation reaches other isolates within that time.
	const rootKeys = managedKeyPolicy(resolved)
		? createTenantKeyStore(resolved.registry?.cacheMs ?? 60_000)
		: undefined;
	const state = {
		options: resolved,
		directory,
		metadata: createSpMetadataCache(resolved.schemaValidator),
		tenants,
		tenantKeys,
		rootKeys,
	};
	const exchangeApi = resolved.tokenExchange
		? createExchange(state)
		: undefined;

	// The endpoints of features that are off are absent, never `undefined`:
	// said in the type, for an application compiled with
	// `exactOptionalPropertyTypes`.
	const endpoints = {
		getSamlIdpMetadata: metadataEndpoint(state, getIdp),
		samlIdpSingleSignOn: ssoEndpoint(state),
		samlIdpResume: resumeEndpoint(state),
		samlIdpInitiatedSignOn: initEndpoint(state),
		...(managed ? registryEndpoints(state) : {}),
		// The managed signing key's rotation (D-080), under the registry API's checks.
		...(managed && rootKeys ? signingKeyEndpoints(state) : {}),
		...(resolved.singleLogout
			? {
					samlIdpSingleLogout: sloEndpoint(state),
					samlIdpLogout: logoutEndpoint(state),
				}
			: {}),
		...(resolved.sessionTracking
			? {
					samlIdpListSessionParticipants:
						listSessionParticipantsEndpoint(state),
				}
			: {}),
		// Multi-tenant IdP (D-052): no route exists unless it's on.
		...(resolved.tenants
			? {
					getSamlIdpTenantMetadata: tenantMetadataEndpoint(
						state,
						tenantIdpCache(resolved),
					),
					samlIdpTenantSingleSignOn: tenantSsoEndpoint(state),
					...(resolved.singleLogout
						? { samlIdpTenantSingleLogout: tenantSloEndpoint(state) }
						: {}),
					...(managed ? tenantEndpoints(state) : {}),
					samlIdpBackfillServiceProviderKeys: backfillEndpoint(state),
				}
			: {}),
	};

	/** Everything warned of so far, for `describeSamlIdp`. */
	const warnings = new Set(resolved.warnings);
	const plugin = {
		id: "saml-idp",
		version: PACKAGE_VERSION,
		init(ctx) {
			const startup = {
				warn(message: string) {
					ctx.logger.warn(message);
					warnings.add(message.replace("[saml-idp] ", ""));
				},
			};
			for (const w of resolved.warnings) startup.warn(`[saml-idp] ${w}`);
			if (
				resolved.identifierSecret === undefined &&
				typeof (ctx as unknown as { secretConfig: unknown }).secretConfig !==
					"string"
			)
				startup.warn(
					"[saml-idp] persistent NameIDs and SessionIndex values are derived from the oldest of Entro Auth's secrets (the legacy `secret`, else the lowest version in `secrets`). Removing that secret changes them for every user at every service provider. Set samlIdp({ identifierSecret }) to keep them.",
				);
			for (const sp of resolved.serviceProviders) {
				warnClaimableOrganizations(startup, ctx.options.plugins, sp);
				warnUserWritableFields(startup, ctx.options.user, sp);
			}
			// Stored SPs are checked when saved and again at issuance.
			const nameIdIssues = resolved.serviceProviders.flatMap((sp) => {
				const problem =
					sp.nameIdField === undefined
						? undefined
						: nameIdFieldProblem(sp.nameIdField, ctx.options);
				return problem ? [`serviceProviders (${sp.id}): ${problem}`] : [];
			});
			if (nameIdIssues.length) throw samlIdpConfigError(nameIdIssues);
			if (resolved.baseURL) {
				// Same rule as Entro Auth's own baseURL, so the same value can go in both (decision 6).
				resolved.baseURL = withBasePath(resolved.baseURL, ctx.options.basePath);
				if (
					typeof ctx.baseURL === "string" &&
					ctx.baseURL &&
					trimSlashes(ctx.baseURL) !== resolved.baseURL
				)
					startup.warn(
						`[saml-idp] samlIdp baseURL resolves to ${resolved.baseURL} but Entro Auth's is ${ctx.baseURL}: the IdP's metadata and Destination check use ${resolved.baseURL}. Usually both should be the same; or leave samlIdp's unset.`,
					);
			}
			if (resolved.tenants) {
				// A tenant's entity ID names a customer and is pinned by its SPs: it must never follow a
				// Host header (D-052). Entro Auth's own baseURL (option or ENTRO_AUTH_URL) pins it too.
				if (!resolved.baseURL && typeof ctx.baseURL === "string" && ctx.baseURL)
					resolved.baseURL = trimSlashes(ctx.baseURL);
				const tenantIssues = [
					...(resolved.baseURL
						? []
						: [
								"tenants.enabled: requires a pinned baseURL (samlIdp({ baseURL }) or Entro Auth's baseURL): tenant entity IDs must not follow the request's Host header",
							]),
					// Membership of the tenant's organization is what a tenant is (maintainer decision 2).
					...(hasOrganizationPlugin(
						ctx.options.plugins as { id: string }[] | undefined,
					)
						? []
						: [
								"tenants.enabled: requires Entro Auth's organization plugin (tenants are organizations)",
							]),
				];
				if (tenantIssues.length) throw samlIdpConfigError(tenantIssues);
			}
			if (!resolved.baseURL && !ctx.options.baseURL)
				startup.warn(
					"[saml-idp] no baseURL: the IdP's SSO URL (metadata, Destination check, resume links) follows the request's Host header. Set samlIdp({ baseURL }) or Entro Auth's baseURL.",
				);
			// Session hooks use this init context, never the hook's: a host deleting sessions from its
			// own code (an admin page) runs them outside any endpoint, where the hook context is
			// undefined (D-043).
			if (
				resolved.sessionTracking &&
				ctx.options.secondaryStorage &&
				!ctx.options.session?.storeSessionInDatabase
			)
				startup.warn(
					"[saml-idp] sessions live only in secondaryStorage, so Entro Auth deletes them without database hooks: events.onSessionEnded won't fire. Set session.storeSessionInDatabase: true to get it.",
				);
			const sink = {
				logger: ctx.logger,
				adapter: ctx.adapter,
				runInBackground: (p: Promise<unknown>) => ctx.runInBackground(p),
			};
			// The managed key's first generation happens inside a request's identity lookup, which has no
			// endpoint context to hand: it's reported from here, without the request's IP (D-080).
			if (rootKeys)
				rootKeys.onGenerated = (_owner, kid, imported) =>
					emitWithoutRequest(sink, resolved, {
						type: "signing-key.changed",
						action: imported ? "key.imported" : "key.generated",
						kid,
					});
			const options = resolved.sessionTracking
				? {
						databaseHooks: {
							// A deleted user's participant rows (NameID included) are removed with the user, after
							// the session hook below has reported them. Never blocks the delete.
							user: {
								delete: {
									after: async (user: { id?: string }) => {
										if (!user?.id) return;
										await forgetUserParticipants(ctx.adapter, user.id).catch(
											(e) =>
												ctx.logger.error(
													"[saml-idp] could not remove a deleted user's SAML participant rows",
													e,
												),
										);
									},
								},
							},
							session: {
								// Participants live as long as the session: when Entro Auth extends a session,
								// extend its participant rows, so the expiry sweep can't drop SPs a later logout
								// must reach.
								update: {
									after: async (session: {
										id?: string;
										expiresAt?: Date | string;
									}) => {
										if (!session?.id || !session.expiresAt) return;
										await extendParticipants(
											ctx.adapter,
											session.id,
											new Date(session.expiresAt),
										).catch((e) =>
											ctx.logger.warn(
												"[saml-idp] could not extend logout participants with the session",
												e,
											),
										);
									},
								},
								// A session ended without our Single Logout (D-043): keep its participants (as
								// ended) and say which SPs weren't told. An observer: nothing here can stop or
								// fail the delete.
								delete: {
									after: async (
										session: {
											id?: string;
											userId?: string;
											expiresAt?: Date | string;
										},
										hookCtx: { path?: string } | null | undefined,
									) => {
										try {
											if (!session?.id || consumeEndingBySlo(session.id))
												return;
											const now = new Date();
											const { participants: ended, truncated } =
												await endParticipants(ctx.adapter, session.id, now);
											if (ended.length === 0) return;
											const reason =
												session.expiresAt &&
												new Date(session.expiresAt).getTime() <= now.getTime()
													? "expired"
													: hookCtx?.path === "/sign-out"
														? "signed-out"
														: "revoked";
											const log = { error: (m: string) => ctx.logger.error(m) };
											const participants = await Promise.all(
												ended.map(async (p) => {
													const sp = await directory.byId(
														ctx.adapter,
														p.spId,
														log,
													);
													return {
														...p,
														entityId: sp?.entityId,
														...tenantOf(sp ?? {}),
													};
												}),
											);
											emitWithoutRequest(sink, resolved, {
												type: "session.ended",
												userId: String(session.userId ?? ""),
												sessionId: session.id,
												reason,
												participants,
												truncated,
											});
										} catch (e) {
											ctx.logger.error(
												"[saml-idp] could not record the end of a session's SAML participants",
												e,
											);
										}
									},
								},
							},
						},
					}
				: undefined;
			// SPs POST AuthnRequests cross-origin (HTTP-POST binding), like @entro-auth/sso's ACS.
			const existing = ctx.skipOriginCheck;
			// Typed so the empty branch is `{}`, not `{ options?: undefined }`, which hosts compiling with
			// exactOptionalPropertyTypes can't assign to EntroAuthPlugin.
			const extra: { options?: NonNullable<typeof options> } = options
				? { options }
				: {};
			// Assertion exchange (D-071): on the context only when on, read with getSamlIdpExchange().
			// Added untyped: a typed key changes the type Entro Auth infers for every host's $context.
			const publish = <T extends object>(context: T): T =>
				exchangeApi
					? Object.assign(context, { samlIdpExchange: exchangeApi })
					: context;
			if (existing === true)
				return exchangeApi ? { context: publish({}), ...extra } : extra;
			// /slo too: SPs POST LogoutRequests and LogoutResponses cross-origin (D-028).
			return {
				context: publish({
					skipOriginCheck: [
						...(Array.isArray(existing) ? existing : []),
						SSO_PATH,
						...(resolved.singleLogout ? [SLO_PATH] : []),
					],
				}),
				...extra,
			};
		},
		endpoints: endpoints as DefinedProperties<typeof endpoints>,
		// Tenants (D-053): a tenant whose organization is deleted through Entro Auth is disabled.
		...(resolved.tenants
			? { hooks: { after: [organizationDeletedHook(state)] } }
			: {}),
		// A fresh schema object per plugin: mergeSchema mutates its first argument, so a shared
		// module-level object would leak one instance's renames into every other (finding #10).
		schema: mergeSchema(
			samlIdpSchema({
				registry: resolved.registry !== undefined,
				sessionTracking: resolved.sessionTracking,
				auditLog: resolved.auditLog !== undefined,
				tenants: resolved.tenants !== undefined,
				tenantKeys: resolved.tenants?.perTenantKeys === true,
				managedSigningKey: rootKeys !== undefined,
			}),
			resolved.schema,
			// Typed as a schema, not as "these tables, some of them or nothing":
			// an optional table is not a plugin schema under
			// `exactOptionalPropertyTypes`.
		) as EntroAuthPluginDBSchema,
		$ERROR_CODES: SAML_IDP_ERROR_CODES,
		// No `options` (API decision 3): by convention it holds a plugin's configuration, and ours
		// includes the signing key; the internal SP directory isn't public either. Tools get a
		// description without keys and secrets.
	} satisfies EntroAuthPlugin;
	setDescription(plugin, () => describeOptions(resolved, warnings));
	return plugin;
};
