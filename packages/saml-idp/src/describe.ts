import type {
	AttributeSource,
	RequestSignaturePolicy,
	ResolvedSamlIdpOptions,
	ResolvedServiceProvider,
	SignedParts,
} from "./types";

/**
 * What an identity provider is configured to do, as `samlIdp()` resolved it. It never holds a
 * private key, a secret, or a fixed attribute value.
 */
export interface SamlIdpDescription {
	entityId: string;
	/** With the base path; undefined when the URLs follow Entro Auth's own, or the request's Host. */
	baseURL: string | undefined;
	loginPage: string;
	signing: {
		algorithm: string;
		digest: string;
		parts: SignedParts;
		/** The plugin makes and keeps the key: there is no certificate to describe. */
		managed: boolean;
		/** The one that signs first, then those only published. */
		certificates: string[];
	};
	signMetadata: boolean;
	singleLogout: boolean;
	registry: boolean;
	tenants: boolean;
	assertionLifetimeSeconds: number;
	accountPolicy: ResolvedSamlIdpOptions["accountPolicy"];
	serviceProviders: {
		id: string;
		entityId: string;
		acsUrls: string[];
		nameIdFormat: string;
		parts: SignedParts;
		requestSignatures: RequestSignaturePolicy;
		certificates: string[];
		encryption:
			| { dataAlgorithm: string; keyAlgorithm: string; certificate: string }
			| undefined;
		allowIdpInitiated: boolean;
		metadataUrl: string | undefined;
		/** Name and source; undefined when a function decides. */
		attributes: Record<string, string> | undefined;
	}[];
	/** What the plugin warned of, at startup too once Entro Auth has started. */
	warnings: string[];
}

function sourceOf(source: AttributeSource): string {
	if (typeof source === "string") return source;
	if ("value" in source) return "a fixed value";
	if ("organization" in source) return `organization ${source.organization}`;
	return source.field;
}

const toPem = (base64: string) =>
	`-----BEGIN CERTIFICATE-----\n${base64.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END CERTIFICATE-----\n`;

const describeServiceProvider = (
	sp: ResolvedServiceProvider,
): SamlIdpDescription["serviceProviders"][number] => ({
	id: sp.id,
	entityId: sp.entityId,
	acsUrls: sp.acsUrls,
	nameIdFormat: sp.nameIdFormat,
	parts: sp.sign,
	requestSignatures: sp.requestSignatures,
	certificates: sp.spCertificates,
	encryption: sp.encryption && {
		dataAlgorithm: sp.encryption.dataAlgorithm,
		keyAlgorithm: sp.encryption.keyAlgorithm,
		certificate: toPem(sp.encryption.certificateBase64),
	},
	allowIdpInitiated: sp.allowIdpInitiated,
	metadataUrl: sp.metadata?.url,
	attributes:
		sp.attributeMap &&
		Object.fromEntries(
			Object.entries(sp.attributeMap).map(([name, source]) => [
				name,
				sourceOf(source),
			]),
		),
});

/** The names are listed one by one, so an option added later stays private until it is added here. */
export const describeOptions = (
	o: ResolvedSamlIdpOptions,
	warnings: Iterable<string>,
): SamlIdpDescription => ({
	entityId: o.entityId,
	baseURL: o.baseURL,
	loginPage: o.loginPage,
	signing: {
		algorithm: o.signing.signatureAlgorithm,
		digest: o.signing.digestAlgorithm,
		parts: o.signing.sign,
		managed: o.signing.managed,
		certificates: o.signing.managed
			? []
			: [o.signing.certificate, ...o.signing.additionalCertificates],
	},
	signMetadata: o.signMetadata,
	singleLogout: o.singleLogout,
	registry: o.registry !== undefined,
	tenants: o.tenants !== undefined,
	assertionLifetimeSeconds: o.assertionLifetimeSeconds,
	accountPolicy: o.accountPolicy,
	serviceProviders: o.serviceProviders.map(describeServiceProvider),
	warnings: [...warnings],
});

/**
 * Registered, so a tool with its own copy of this package can read the plugin of an application.
 * That copy may be of another version: raise the number when `SamlIdpDescription` changes.
 */
const DESCRIBE = Symbol.for("@entro-auth/saml-idp:describe:1");

/** Lets `describeSamlIdp` describe `plugin`, on a property that is not listed. */
export function setDescription(
	plugin: object,
	describe: () => SamlIdpDescription,
): void {
	Object.defineProperty(plugin, DESCRIBE, { value: describe });
}

/**
 * Describes the plugin `samlIdp()` returned. Undefined for anything else, and for a plugin made
 * by a version of this package that describes itself differently or not at all.
 */
export function describeSamlIdp(
	plugin: unknown,
): SamlIdpDescription | undefined {
	if (typeof plugin !== "object" || plugin === null) return undefined;
	const { [DESCRIBE]: describe } = plugin as {
		[DESCRIBE]?: () => SamlIdpDescription;
	};
	return describe?.();
}
