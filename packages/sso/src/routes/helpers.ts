import type { DBAdapter } from "@entro-auth/core/db/adapter";
import type { AuthContext, Verification } from "entro-auth";
import { APIError } from "entro-auth/api";
import { getWithHooks } from "entro-auth/db";
import { DEFAULT_CLOCK_SKEW_MS } from "../constants";
import { resolveOrigins } from "../private-origins";
import { resolveSigningCerts } from "../saml";
import { parseSAMLServiceProviderMetadata } from "../saml/response-binding";
import { saml } from "../samlify";
import type {
	SAMLAuthnRequestOptions,
	SAMLConfig,
	SAMLSessionRecord,
	SSOOptions,
	SSOProvider,
} from "../types";
import { normalizePem, safeJsonParse } from "../utils";

/**
 * Same as `normalizePem`, but applied across the resolved list of IdP signing
 * certificates so multi-cert rotation configs survive the line-trim step.
 */
function normalizePemList(certs: string[] | undefined): string[] | undefined {
	if (!certs) return certs;
	return certs.map((pem) => normalizePem(pem) ?? pem);
}

export async function findSAMLProvider(
	providerId: string,
	options: SSOOptions | undefined,
	adapter: Pick<DBAdapter, "findOne">,
): Promise<SSOProvider<SSOOptions> | null> {
	if (options?.defaultSSO?.length) {
		const match = options.defaultSSO.find((p) => p.providerId === providerId);
		if (match) {
			return {
				...match,
				userId: "default",
				issuer: match.samlConfig?.issuer || "",
				...(options.domainVerification?.enabled
					? { domainVerified: true }
					: {}),
			} as SSOProvider<SSOOptions>;
		}
	}

	const res = await adapter.findOne<SSOProvider<SSOOptions>>({
		model: "ssoProvider",
		where: [{ field: "providerId", value: providerId }],
	});

	if (!res) return null;

	return {
		...res,
		samlConfig: res.samlConfig
			? safeJsonParse<SAMLConfig>(res.samlConfig as unknown as string) ||
				undefined
			: undefined,
	};
}

export function createSP(
	config: SAMLConfig,
	baseURL: string,
	providerId: string,
	opts?: {
		clockSkew?: number;
		relayState?: string;
		/**
		 * Whether samlify checks `Audience`, `Destination` and `Recipient`
		 * against the SP metadata alone. Default `true`.
		 */
		wantAudienceCheck?: boolean;
		sloOptions?: {
			wantLogoutRequestSigned?: boolean;
			wantLogoutResponseSigned?: boolean;
		};
	},
) {
	const spData = config.spMetadata;
	const clockSkew = opts?.clockSkew ?? DEFAULT_CLOCK_SKEW_MS;
	const sloLocation = `${baseURL}/sso/saml2/sp/slo/${providerId}`;
	const acsUrl = `${baseURL}/sso/saml2/sp/acs/${providerId}`;

	// When no SP metadata XML is provided, generate it so samlify can read
	// authnRequestsSigned and other flags that only work via metadata.
	let metadata = spData?.metadata;
	assertSAMLServiceProviderMetadataPolicy(config);
	if (!metadata) {
		metadata =
			saml
				.SPMetadata({
					entityID: spData?.entityID || config.issuer,
					assertionConsumerService: [
						{
							Binding: "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST",
							Location: acsUrl,
						},
					],
					singleLogoutService: opts?.sloOptions
						? [
								{
									Binding: "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST",
									Location: sloLocation,
								},
								{
									Binding: "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect",
									Location: sloLocation,
								},
							]
						: undefined,
					wantAssertionsSigned: config.wantAssertionsSigned || false,
					authnRequestsSigned: config.authnRequestsSigned || false,
					nameIDFormat: config.identifierFormat
						? [config.identifierFormat]
						: undefined,
				})
				.getMetadata() || "";
	}

	const provider = saml.ServiceProvider({
		metadata,
		allowCreate: true,
		wantLogoutRequestSigned: opts?.sloOptions?.wantLogoutRequestSigned ?? false,
		wantLogoutResponseSigned:
			opts?.sloOptions?.wantLogoutResponseSigned ?? false,
		privateKey: normalizePem(spData?.privateKey || config.privateKey),
		privateKeyPass: spData?.privateKeyPass,
		isAssertionEncrypted: spData?.isAssertionEncrypted || false,
		encPrivateKey: normalizePem(spData?.encPrivateKey),
		encPrivateKeyPass: spData?.encPrivateKeyPass,
		relayState: opts?.relayState,
		wantAudienceCheck: opts?.wantAudienceCheck ?? true,
		// samlify checks the assertion window before the pipeline's own
		// timestamp step and defaults to zero tolerance, so the documented
		// default must reach it too.
		clockDrifts: [-clockSkew, clockSkew],
	});
	return provider;
}

/**
 * Ensures custom SP metadata cannot weaken the configured assertion-signing
 * policy. This is safe to call before persisting a provider configuration.
 */
export function assertSAMLServiceProviderMetadataPolicy(
	config: SAMLConfig,
): void {
	const policy = deriveSAMLServiceProviderPolicy(config);
	if (config.wantAssertionsSigned !== true || policy.wantAssertionsSigned) {
		return;
	}

	throw new APIError("BAD_REQUEST", {
		code: "SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH",
		message: "SAML service provider metadata must require signed assertions",
	});
}

export interface SAMLServiceProviderPolicy {
	/** Effective assertion-signing requirement advertised by SP metadata. */
	wantAssertionsSigned: boolean;
}

export function assertSAMLMetadataSize(
	metadata: string | undefined,
	kind: "IdP" | "SP",
	maxMetadataSize: number,
): void {
	if (metadata && new TextEncoder().encode(metadata).length > maxMetadataSize) {
		throw new APIError("BAD_REQUEST", {
			code: "SAML_METADATA_TOO_LARGE",
			message: `${kind} metadata exceeds maximum allowed size (${maxMetadataSize} bytes)`,
		});
	}
}

/**
 * Parses custom SP metadata and returns its effective verification policy.
 *
 * Configurations without custom metadata use the code-defined policy directly.
 * Invalid or unusable custom metadata throws an API error with the
 * `SAML_INVALID_SP_METADATA` code.
 */
export function deriveSAMLServiceProviderPolicy(
	config: Pick<SAMLConfig, "spMetadata" | "wantAssertionsSigned">,
): SAMLServiceProviderPolicy {
	const metadata = config.spMetadata?.metadata;
	if (!metadata) {
		return { wantAssertionsSigned: config.wantAssertionsSigned === true };
	}
	try {
		const parsedMetadata = parseSAMLServiceProviderMetadata(metadata);
		if (!parsedMetadata.postAssertionConsumerServiceUrls.length) {
			throw new Error("Unusable SAML service provider metadata");
		}
		return {
			wantAssertionsSigned: parsedMetadata.wantAssertionsSigned,
		};
	} catch {
		throw new APIError("BAD_REQUEST", {
			code: "SAML_INVALID_SP_METADATA",
			message: "Invalid SAML service provider metadata",
		});
	}
}

export function assertSAMLIdentityProviderAuthority<
	Config extends {
		idpMetadata?:
			| {
					metadata?: string | undefined;
					entityID?: string | undefined;
			  }
			| undefined;
	},
>(
	config: Config,
): asserts config is Config & {
	idpMetadata: NonNullable<Config["idpMetadata"]> &
		(
			| { metadata: string; entityID?: string | undefined }
			| { metadata?: undefined; entityID: string }
		);
} {
	if (config.idpMetadata?.metadata || config.idpMetadata?.entityID) {
		return;
	}

	throw new APIError("BAD_REQUEST", {
		code: "SAML_IDP_ENTITY_ID_REQUIRED",
		message:
			"SAML manual IdP configuration requires idpMetadata.entityID; issuer identifies the service provider and cannot identify the IdP",
	});
}

export function createIdP(config: SAMLConfig) {
	assertSAMLIdentityProviderAuthority(config);
	const idpData = config.idpMetadata;
	if (idpData?.metadata) {
		return saml.IdentityProvider({
			metadata: idpData.metadata,
			privateKey: normalizePem(idpData.privateKey),
			privateKeyPass: idpData.privateKeyPass,
			isAssertionEncrypted: idpData.isAssertionEncrypted,
			encPrivateKey: normalizePem(idpData.encPrivateKey),
			encPrivateKeyPass: idpData.encPrivateKeyPass,
		});
	}
	return saml.IdentityProvider({
		entityID: idpData.entityID,
		singleSignOnService: idpData.singleSignOnService || [
			{
				Binding: "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect",
				Location: config.entryPoint,
			},
		],
		singleLogoutService: idpData.singleLogoutService,
		signingCert: normalizePemList(resolveSigningCerts(config)),
		wantAuthnRequestsSigned: config.authnRequestsSigned || false,
		isAssertionEncrypted: idpData.isAssertionEncrypted || false,
		encPrivateKey: normalizePem(idpData.encPrivateKey),
		encPrivateKeyPass: idpData.encPrivateKeyPass,
	});
}

/**
 * Every address a browser can be sent to at a SAML identity provider: the
 * sign-on and logout locations as samlify read them, which are the ones it
 * uses, and the `entryPoint` beside them.
 */
function identityProviderLocations(
	config: SAMLConfig,
	idp: ReturnType<typeof createIdP>,
): string[] {
	const locations: string[] = [];
	// samlify keeps one location as a string, several as a list, either under
	// its binding as the key or beside it as `{ binding, location }`.
	const collect = (value: unknown, key?: string) => {
		if (typeof value === "string") {
			if (key?.toLowerCase() !== "binding") locations.push(value);
		} else if (Array.isArray(value)) {
			for (const entry of value) collect(entry, key);
		} else if (typeof value === "object" && value !== null) {
			for (const [name, entry] of Object.entries(value)) collect(entry, name);
		}
	};
	const meta: { singleSignOnService?: unknown; singleLogoutService?: unknown } =
		idp.entityMeta.meta;
	collect(meta.singleSignOnService);
	collect(meta.singleLogoutService);
	if (config.entryPoint) locations.push(config.entryPoint);
	return locations;
}

/**
 * Refuses a SAML connection with an address outside `saml.allowedOrigins`.
 * Does nothing when the option is not set.
 */
export function assertSAMLOriginsAllowed(
	config: SAMLConfig,
	options: SSOOptions | undefined,
	idp: ReturnType<typeof createIdP>,
) {
	const allowedOrigins = options?.saml?.allowedOrigins;
	if (!allowedOrigins) return;
	const allowed = resolveOrigins(allowedOrigins, "saml.allowedOrigins");
	for (const location of identityProviderLocations(config, idp)) {
		if (!URL.canParse(location) || !allowed.has(new URL(location).origin)) {
			throw new APIError("BAD_REQUEST", {
				code: "SSO_PROVIDER_ORIGIN_NOT_ALLOWED",
				message:
					"This SSO provider has an address that is not on the list of allowed addresses",
			});
		}
	}
}

/**
 * The identity provider a SAML configuration that somebody submitted
 * describes. Metadata samlify cannot read is the submitter's mistake.
 */
export function readIdentityProvider(config: SAMLConfig) {
	try {
		return createIdP(config);
	} catch {
		throw new APIError("BAD_REQUEST", {
			code: "SAML_INVALID_CONFIGURATION",
			message: "Invalid SAML configuration",
		});
	}
}

/**
 * The identity provider of a stored SAML connection, for a request that uses
 * it. A connection outside `saml.allowedOrigins` is refused.
 */
export function createAllowedIdP(
	config: SAMLConfig,
	options: SSOOptions | undefined,
) {
	const idp = createIdP(config);
	assertSAMLOriginsAllowed(config, options, idp);
	return idp;
}

const SAML_NAME_ID_POLICY_ELEMENT = /<samlp:NameIDPolicy\b[^>]*\/>/;
const SAML_AUTHN_REQUEST_END = "</samlp:AuthnRequest>";

/**
 * Applies the provider's `authnRequest` settings to samlify's AuthnRequest
 * template.
 */
function shapeSAMLAuthnRequestTemplate(
	template: string,
	authnRequest: SAMLAuthnRequestOptions | undefined,
): string {
	const omitNameIDPolicy = authnRequest?.nameIDPolicy === false;
	const requestedAuthnContext = authnRequest?.requestedAuthnContext;
	let shaped = omitNameIDPolicy
		? template.replace(SAML_NAME_ID_POLICY_ELEMENT, "")
		: template;
	if (requestedAuthnContext) {
		// saml-core §3.4.1: <RequestedAuthnContext> follows <NameIDPolicy>
		// and <Conditions>, the last elements samlify's template renders.
		const classRefs = requestedAuthnContext.authnContextClassRefs
			.map(
				(_, index) =>
					`<saml:AuthnContextClassRef>{AuthnContextClassRef${index}}</saml:AuthnContextClassRef>`,
			)
			.join("");
		shaped = shaped.replace(
			SAML_AUTHN_REQUEST_END,
			`<samlp:RequestedAuthnContext Comparison="{AuthnContextComparison}">${classRefs}</samlp:RequestedAuthnContext>${SAML_AUTHN_REQUEST_END}`,
		);
	}
	return shaped;
}

/**
 * The samlify options for an SP-initiated HTTP-Redirect AuthnRequest: the
 * provider's `authnRequest` settings plus a per-sign-in `ForceAuthn`.
 */
export function getSAMLLoginRequestOptions(
	sp: ReturnType<typeof createSP>,
	idp: ReturnType<typeof createIdP>,
	authnRequest: SAMLAuthnRequestOptions | undefined,
	forceAuthnRequested: boolean | undefined,
): {
	forceAuthn?: boolean;
	customTagReplacement?: (template: string) => { id: string; context: string };
} {
	const forceAuthn =
		authnRequest?.forceAuthn === true || forceAuthnRequested === true
			? true
			: undefined;
	const customTagReplacement = (template: string) => {
		const shaped = shapeSAMLAuthnRequestTemplate(template, authnRequest);
		const spSetting = sp.entitySetting;
		const nameIDFormat = spSetting.nameIDFormat;
		const id = spSetting.generateID?.() ?? `_${crypto.randomUUID()}`;
		const classRefs =
			authnRequest?.requestedAuthnContext?.authnContextClassRefs ?? [];
		// The same tags samlify renders for its own redirect AuthnRequest.
		// Class refs come last, so no other value is read as a placeholder.
		const tags: Record<string, string | boolean | undefined> = {
			ID: id,
			Destination: idp.entityMeta.getSingleSignOnService("redirect") as string,
			Issuer: sp.entityMeta.getEntityID(),
			IssueInstant: new Date().toISOString(),
			NameIDFormat: Array.isArray(nameIDFormat)
				? nameIDFormat[0]
				: nameIDFormat,
			ProtocolBinding: "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST",
			AssertionConsumerServiceURL: sp.entityMeta.getAssertionConsumerService(
				"post",
			) as string,
			AssertionConsumerServiceIndex: undefined,
			EntityID: sp.entityMeta.getEntityID(),
			AllowCreate: spSetting.allowCreate,
			ForceAuthn: forceAuthn,
			AuthnContextComparison: authnRequest?.requestedAuthnContext?.comparison,
			...Object.fromEntries(
				classRefs.map((classRef, index) => [
					`AuthnContextClassRef${index}`,
					classRef,
				]),
			),
		};
		return {
			id,
			context: saml.SamlLib.replaceTagsByValue(shaped, tags),
		};
	};
	const shapesTemplate =
		authnRequest?.nameIDPolicy === false ||
		authnRequest?.requestedAuthnContext !== undefined;
	return {
		...(forceAuthn ? { forceAuthn } : {}),
		...(shapesTemplate ? { customTagReplacement } : {}),
	};
}

/**
 * Derive the verified SAML identity-provider entity ID using the same metadata
 * parsing and manual-configuration validation as SAML authentication.
 */
export function deriveSAMLIdentityProviderEntityID(config: SAMLConfig): string {
	return createIdP(config).entityMeta.getEntityID();
}

function escapeHtml(str: string | undefined | null): string {
	if (!str) return "";
	return String(str)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function isSAMLPostBindingLocation(value: string): boolean {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return false;
	}
	return url.protocol === "http:" || url.protocol === "https:";
}

export function createSAMLPostForm(
	action: string,
	samlParam: string,
	samlValue: string,
	relayState?: string,
): Response {
	// `action` is an IdP-supplied endpoint (e.g. the SLO Location); only emit
	// http(s) URLs into the auto-submitting form.
	if (!isSAMLPostBindingLocation(action)) {
		throw new APIError("BAD_REQUEST", {
			code: "SAML_INVALID_POST_BINDING_LOCATION",
			message:
				"SAML POST binding location must be an absolute http or https URL",
		});
	}
	const safeAction = escapeHtml(action);
	const safeSamlParam = escapeHtml(samlParam);
	const safeSamlValue = escapeHtml(samlValue);
	const safeRelayState = relayState ? escapeHtml(relayState) : undefined;

	const html = `<!DOCTYPE html><html><body onload="document.forms[0].submit();"><form method="POST" action="${safeAction}"><input type="hidden" name="${safeSamlParam}" value="${safeSamlValue}" />${safeRelayState ? `<input type="hidden" name="RelayState" value="${safeRelayState}" />` : ""}<noscript><input type="submit" value="Continue" /></noscript></form></body></html>`;
	return new Response(html, { headers: { "Content-Type": "text/html" } });
}

type SAMLSessionRecordContext = Pick<
	AuthContext,
	"adapter" | "internalAdapter" | "options"
>;

const SAML_SESSION_RECORD_PAGE_SIZE = 100;

export function parseSAMLSessionRecord(
	rawValue: string | null | undefined,
): SAMLSessionRecord | null {
	if (!rawValue) return null;
	const parsed = safeJsonParse<SAMLSessionRecord>(rawValue);
	return parsed && typeof parsed === "object" ? parsed : null;
}

/**
 * Secondary storage without the database keeps one value per key, so every
 * SAML session of a NameID shares the record of its latest sign-in.
 */
export function isSecondaryStorageOnly(
	ctx: Pick<AuthContext, "options">,
): boolean {
	return Boolean(
		ctx.options.secondaryStorage && !ctx.options.verification?.storeInDatabase,
	);
}

/**
 * Every database row stored under a SAML session identifier, newest first.
 * Each sign-in with the same provider and NameID adds a row, one per browser.
 *
 * @param identifier the identifier as stored, from a found row
 */
export async function findSAMLSessionRecords(
	ctx: Pick<AuthContext, "adapter">,
	identifier: string,
	predicate: (record: Verification) => boolean = () => true,
): Promise<Verification[]> {
	const records: Verification[] = [];
	for (let offset = 0; ; offset += SAML_SESSION_RECORD_PAGE_SIZE) {
		const page = await ctx.adapter.findMany<Verification>({
			model: "verification",
			where: [{ field: "identifier", value: identifier }],
			sortBy: { field: "createdAt", direction: "desc" },
			limit: SAML_SESSION_RECORD_PAGE_SIZE,
			offset,
		});
		records.push(...page.filter(predicate));
		if (page.length < SAML_SESSION_RECORD_PAGE_SIZE) return records;
	}
}

/**
 * The calling session's own record among those sharing
 * `saml-session:${providerId}:${nameID}`.
 */
export async function findOwnSAMLSessionRecord(
	ctx: SAMLSessionRecordContext,
	samlSessionKey: string,
	sessionId: string,
): Promise<Verification | undefined> {
	const latest =
		await ctx.internalAdapter.findVerificationValue(samlSessionKey);
	if (!latest) {
		return undefined;
	}
	const isOwnRecord = (record: Verification) =>
		parseSAMLSessionRecord(record.value)?.sessionId === sessionId;
	if (isOwnRecord(latest)) {
		return latest;
	}
	if (isSecondaryStorageOnly(ctx)) {
		return undefined;
	}
	const [record] = await findSAMLSessionRecords(
		ctx,
		latest.identifier,
		isOwnRecord,
	);
	return record;
}

/**
 * Deletes one SAML session record by row ID, leaving the rows of other
 * sessions with the same identifier, and evicts a cached copy so reads fall
 * back to the remaining rows. Runs the application's
 * `databaseHooks.verification.delete` hooks; hooks that plugins add are not
 * run for this single-row delete.
 */
export async function deleteSAMLSessionRecord(
	ctx: SAMLSessionRecordContext,
	samlSessionKey: string,
	record: Pick<Verification, "id" | "identifier">,
): Promise<void> {
	if (isSecondaryStorageOnly(ctx)) {
		await ctx.internalAdapter.deleteVerificationByIdentifier(samlSessionKey);
		return;
	}
	const databaseHooks = ctx.options.databaseHooks;
	const { deleteWithHooks } = getWithHooks(ctx.adapter, {
		options: ctx.options,
		hooks: databaseHooks ? [{ source: "user", hooks: databaseHooks }] : [],
	});
	await deleteWithHooks([{ field: "id", value: record.id }], "verification");
	await ctx.options.secondaryStorage?.delete(
		`verification:${record.identifier}`,
	);
}

export async function deleteOwnSAMLSessionRecord(
	ctx: SAMLSessionRecordContext,
	samlSessionKey: string,
	sessionId: string,
): Promise<void> {
	const record = await findOwnSAMLSessionRecord(ctx, samlSessionKey, sessionId);
	if (record) {
		await deleteSAMLSessionRecord(ctx, samlSessionKey, record);
	}
}
