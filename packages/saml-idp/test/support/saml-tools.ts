// What the tests need to read a SAML message the way the plugin does.
import { precheckXml } from "../../src/saml/validator";
import { parseXmlStrict } from "../../src/saml/xml";
import { verifyEnvelopedSignature } from "../../src/saml/xmldsig";
import type { EnvelopedSignatureResult } from "../../src/saml/xmldsig";

const MAX_DOC_BYTES = 4 * 1024 * 1024;

/** Parses a document with the plugin's own prechecks and strict parser. */
export function parseDoc(xml: string) {
	const pre = precheckXml(xml, MAX_DOC_BYTES);
	if (pre.length) throw new Error(`refusing to parse: ${pre.join("; ")}`);
	return parseXmlStrict(xml);
}

type VerifyArgs = Parameters<typeof verifyEnvelopedSignature>;

/**
 * Verifies the ds:Signature that is a direct child of `el` with the plugin's
 * own verifier, so a test sees what the identity provider would accept.
 */
export function verifyEnveloped(
	xml: string,
	doc: VerifyArgs[1],
	el: VerifyArgs[2],
	certs: string[],
): EnvelopedSignatureResult {
	return verifyEnvelopedSignature(xml, doc, el, certs, { allowSha1: true });
}
