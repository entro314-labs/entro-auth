/**
 * The parsers, checks and signature verifier the identity provider applies, for tools that look
 * at an identity provider or at a captured message from outside, so that they report what it
 * would do. `@entro-auth/cli`'s `saml-idp` commands are built on it.
 *
 * Applications do not need it, and unlike the main entry it may change in any release.
 *
 * @module
 */
export { describeSamlIdp } from "./describe";
export type { SamlIdpDescription } from "./describe";
export { isSamlIdpConfigError } from "./options";
export { selfSignedCertificate } from "./saml/certificate";
export {
	fetchMetadata,
	MAX_METADATA_BYTES,
	readLimited,
} from "./saml/fetch-metadata";
export { redirectBindingUrl } from "./saml/logout";
export {
	decodeAuthnRequest,
	isSamlRequestError,
	logSafe,
	parseAuthnRequest,
	parseRedirectQuery,
	verifyMessageSignature,
} from "./saml/request";
export type { RawAuthnRequest } from "./saml/request";
export { escapeXml, newSamlId, signElement } from "./saml/response";
export {
	isSpMetadataError,
	serviceProviderFromMetadata,
} from "./saml/sp-metadata";
export { defaultSchemaValidator, precheckXml } from "./saml/validator";
export { isElement, isXmlParseError, parseXmlStrict } from "./saml/xml";
export type { XmlDocument } from "./saml/xml";
export { verifyEnvelopedSignature } from "./saml/xmldsig";
export type { EnvelopedSignatureResult } from "./saml/xmldsig";
