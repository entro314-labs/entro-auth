// Property-based fuzzing of the XML signature verifier (D-025): whatever an attacker does to a
// correctly signed message, it must never verify.
import * as fc from "fast-check";
import { describe, expect, inject, it } from "vitest";
import { SignedXml } from "xml-crypto";
import { isElement, parseXmlStrict } from "../../src/saml/xml";
import type { XmlDocument } from "../../src/saml/xml";
import { verifyEnvelopedSignature } from "../../src/saml/xmldsig";
import { FUZZ_TIMEOUT, fuzzRuns } from "../support/fuzz";

const keys = inject("keys");
const EXC = "http://www.w3.org/2001/10/xml-exc-c14n#";
const NS =
	'xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"';

function signedRequest(): string {
	const xml =
		`<samlp:AuthnRequest ${NS} ID="_orig" Version="2.0" IssueInstant="2026-09-26T00:00:00Z" ` +
		`Destination="https://idp.test/sso" AssertionConsumerServiceURL="https://sp.test/acs">` +
		`<saml:Issuer>https://sp.test/metadata</saml:Issuer></samlp:AuthnRequest>`;
	const sig = new SignedXml({
		privateKey: keys.sp.privateKey,
		signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
		canonicalizationAlgorithm: EXC,
	});
	sig.addReference({
		xpath: "/*",
		transforms: ["http://www.w3.org/2000/09/xmldsig#enveloped-signature", EXC],
		digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
	});
	sig.computeSignature(xml, {
		prefix: "ds",
		location: { reference: "/*/*[local-name(.)='Issuer']", action: "after" },
	});
	return sig.getSignedXml();
}

const ORIGINAL = signedRequest();
/** The one match of `re` in the original; the tests below cut it there. */
function find(re: RegExp): RegExpExecArray {
	const m = re.exec(ORIGINAL);
	if (!m) throw new Error(`${re} not found in the signed request`);
	return m;
}
const SIG = find(/<ds:Signature[\s\S]*<\/ds:Signature>/)[0];

/** Does `xml` verify as a signed root element? A parse failure counts as "no". */
function verifies(xml: string): boolean {
	let doc: XmlDocument;
	try {
		doc = parseXmlStrict(xml);
	} catch {
		return false;
	}
	return (
		verifyEnvelopedSignature(
			xml,
			doc,
			doc.documentElement,
			[keys.sp.certificate],
			{ allowSha1: false },
		).valid === true
	);
}

describe("fuzz: the XML signature verifier", { timeout: FUZZ_TIMEOUT }, () => {
	it("the untouched signed request verifies, or the properties below prove nothing", () => {
		expect(verifies(ORIGINAL)).toBe(true);
	});

	it("changing any character of any signed value (root attributes, Issuer) never verifies", async () => {
		// Spans of signed content: every root attribute value, and the Issuer text.
		const spans: [start: number, end: number][] = [];
		for (const m of find(/^<samlp:AuthnRequest [^>]*>/)[0].matchAll(
			/="([^"]*)"/g,
		))
			spans.push([m.index + 2, m.index + m[0].length - 1]);
		const issuer = find(/(?<=<saml:Issuer>)[^<]*/);
		spans.push([issuer.index, issuer.index + issuer[0].length]);
		expect(spans.length).toBeGreaterThan(5);
		await fc.assert(
			fc.property(
				fc.constantFrom(...spans),
				fc.nat(),
				// Characters that keep the document well-formed there.
				fc.stringMatching(/^[A-Za-z0-9_.:/ -]$/),
				([start, end], offset, ch) => {
					const at = start + (offset % (end - start));
					fc.pre(ORIGINAL[at] !== ch);
					return !verifies(ORIGINAL.slice(0, at) + ch + ORIGINAL.slice(at + 1));
				},
			),
			fuzzRuns(),
		);
	});

	it("wrapping the signed request anywhere inside an attacker's request never verifies the outer one", async () => {
		const inner = ORIGINAL.replace(SIG, "");
		await fc.assert(
			fc.property(
				fc.stringMatching(/^_[A-Za-z0-9]{1,12}$/),
				fc.constantFrom("samlp:Extensions", "x:w", "x:a"),
				fc.integer({ min: 0, max: 3 }),
				fc.boolean(),
				(outerId, wrapper, depth, keepOriginalId) => {
					let payload = inner;
					for (let i = 0; i < depth; i++)
						payload = `<x:d${i} xmlns:x="urn:x">${payload}</x:d${i}>`;
					const wrapped = wrapper.startsWith("samlp")
						? `<${wrapper}><x:w xmlns:x="urn:x">${payload}</x:w></${wrapper}>`
						: `<${wrapper} xmlns:x="urn:x">${payload}</${wrapper}>`;
					return !verifies(
						`<samlp:AuthnRequest ${NS} ID="${keepOriginalId ? "_orig" : outerId}" Version="2.0" IssueInstant="2026-09-26T00:00:00Z" ForceAuthn="true">` +
							`<saml:Issuer>https://sp.test/metadata</saml:Issuer>${SIG}${wrapped}</samlp:AuthnRequest>`,
					);
				},
			),
			fuzzRuns(),
		);
	});

	it("adding an element carrying the signed ID (ID, Id or id, any namespace, any position) never verifies", async () => {
		await fc.assert(
			fc.property(
				fc.constantFrom("ID", "Id", "id", "x:ID", "x:Id"),
				fc.constantFrom(
					"</saml:Issuer>",
					"<saml:Issuer>",
					"</samlp:AuthnRequest>",
				),
				(attribute, tag) => {
					const el = `<x:c xmlns:x="urn:x" ${attribute}="_orig"/>`;
					// Before the request's end tag, after either tag of the Issuer.
					return !verifies(
						ORIGINAL.replace(
							tag,
							tag === "</samlp:AuthnRequest>" ? el + tag : tag + el,
						),
					);
				},
			),
			fuzzRuns(),
		);
	});

	it.each(
		Object.entries({
			duplicated: ORIGINAL.replace(SIG, SIG + SIG),
			"inside the Issuer": ORIGINAL.replace(SIG, "").replace(
				"</saml:Issuer>",
				`${SIG}</saml:Issuer>`,
			),
			"wrapped, at the end": ORIGINAL.replace(SIG, "").replace(
				"</samlp:AuthnRequest>",
				`<x:e xmlns:x="urn:x">${SIG}</x:e></samlp:AuthnRequest>`,
			),
			"wrapped, in its place": ORIGINAL.replace(
				SIG,
				`<x:w xmlns:x="urn:x">${SIG}</x:w>`,
			),
			"in its place and nested again": ORIGINAL.replace(
				SIG,
				`${SIG}<x:w xmlns:x="urn:x"><x:v>${SIG}</x:v></x:w>`,
			),
		}),
	)(
		"a Signature moved, repeated or re-parented never verifies: %s",
		(_, xml) => {
			expect(xml).not.toBe(ORIGINAL);
			expect(verifies(xml)).toBe(false);
		},
	);

	it("any random byte flip anywhere never produces a verified *different* document", async () => {
		// A flip may land in insignificant whitespace between attributes, or turn base64 padding in
		// the SignatureValue into whitespace (same signature bytes), and still verify; that's fine as
		// long as what the application reads (the signed content, outside the Signature) is unchanged.
		const read = (xml: string) => {
			const root = parseXmlStrict(xml).documentElement;
			return [
				...[
					"ID",
					"Destination",
					"AssertionConsumerServiceURL",
					"IssueInstant",
				].map((name) => root.getAttribute(name)),
				...Array.from(root.childNodes)
					.filter((n) => !isElement(n) || n.localName !== "Signature")
					.map((n) => n.textContent),
			].join("|");
		};
		const expected = read(ORIGINAL);
		await fc.assert(
			fc.property(
				fc.nat({ max: ORIGINAL.length - 1 }),
				fc.integer({ min: 32, max: 126 }),
				(at, code) => {
					const mutated =
						ORIGINAL.slice(0, at) +
						String.fromCharCode(code) +
						ORIGINAL.slice(at + 1);
					return !verifies(mutated) || read(mutated) === expected;
				},
			),
			fuzzRuns(4),
		);
	});
});
