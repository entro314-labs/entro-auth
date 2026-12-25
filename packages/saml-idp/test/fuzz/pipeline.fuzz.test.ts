// Property-based fuzzing of everything that reads attacker-controlled input, and of what the IdP
// issues. Hostile input only ever yields a clean rejection (never a crash or another error type),
// and whatever the user data, the issued Response is well-formed, schema-valid and verifies.
import { deflateRawSync } from "node:zlib";
import type { Element } from "@xmldom/xmldom";
import * as fc from "fast-check";
import { describe, expect, inject, it } from "vitest";
import { compileAttributeMap } from "../../src/attributes";
import { resolveOptions } from "../../src/options";
import { rootIdentity } from "../../src/saml/identity";
import { parseLogoutRequest, parseLogoutResponse } from "../../src/saml/logout";
import {
	decodeAuthnRequest,
	isSamlRequestError,
	logSafe,
	NS_ASSERTION,
	parseAuthnRequest,
	parseRedirectQuery,
} from "../../src/saml/request";
import { buildSignedResponse, escapeXml } from "../../src/saml/response";
import {
	isSpMetadataError,
	serviceProviderFromMetadata,
} from "../../src/saml/sp-metadata";
import { libxml2Validator } from "../../src/saml/validator";
import { isXmlParseError, parseXmlStrict } from "../../src/saml/xml";
import type { XmlDocument } from "../../src/saml/xml";
import { verifyEnvelopedSignature } from "../../src/saml/xmldsig";
import cloudflareMetadata from "../fixtures/sp-metadata/cloudflare-access.xml?raw";
import { baseOptions } from "../support/config";
import { FUZZ_TIMEOUT, fuzzRuns } from "../support/fuzz";

const keys = inject("keys");
const validator = libxml2Validator();
const now = new Date("2026-09-26T00:00:30Z");

/** The characters XML 1.0 can't carry, U+FFFD and lone surrogates. */
const NOT_XML_CHAR =
	// oxlint-disable-next-line no-control-regex -- matching control characters is the point
	/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD-\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const NS =
	'xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"';
const EMAIL = "urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress";
const AUTHN_REQUEST =
	`<samlp:AuthnRequest ${NS} ID="_abc" Version="2.0" IssueInstant="2026-09-26T00:00:00Z" ` +
	`Destination="https://idp.test/sso" AssertionConsumerServiceURL="https://sp.test/acs">` +
	`<saml:Issuer>https://sp.test/metadata</saml:Issuer><samlp:NameIDPolicy Format="${EMAIL}"/></samlp:AuthnRequest>`;
const LOGOUT_REQUEST =
	`<samlp:LogoutRequest ${NS} ID="_lr" Version="2.0" IssueInstant="2026-09-26T00:00:00Z" Destination="https://idp.test/slo">` +
	`<saml:Issuer>https://sp.test/metadata</saml:Issuer><saml:NameID Format="${EMAIL}">a@b.test</saml:NameID>` +
	`<samlp:SessionIndex>_s</samlp:SessionIndex></samlp:LogoutRequest>`;
const LOGOUT_RESPONSE =
	`<samlp:LogoutResponse ${NS} ID="_lp" Version="2.0" IssueInstant="2026-09-26T00:00:00Z" Destination="https://idp.test/slo" InResponseTo="_x">` +
	`<saml:Issuer>https://sp.test/metadata</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status></samlp:LogoutResponse>`;

/** Runs `fn`; only the package's own refusals may escape it, never a TypeError or the like. */
async function onlyCleanErrors(fn: () => unknown): Promise<void> {
	try {
		await fn();
	} catch (e) {
		if (!isSamlRequestError(e) && !isXmlParseError(e) && !isSpMetadataError(e))
			throw e;
	}
}

/**
 * Text may contain anything a database can hold: Unicode, markup, quotes, C0 controls,
 * U+FFFE/U+FFFF and lone surrogates (the last three found the D-036 bug).
 */
const hostile = fc.constantFrom(
	"\u0000",
	"\u0001",
	"\u0008",
	"\u000b",
	"\u001f",
	"\u007f",
	"\ufffd",
	"\ufffe",
	"\uffff",
	"\ud800",
	"\udc00",
	"<",
	"&",
	'"',
	"'",
	"]]>",
	"\t",
	"\n",
	"\r",
	"\u0085",
	"\u2028",
	"\u2029",
);
const anyText = fc.oneof(
	fc.string({ unit: "grapheme", maxLength: 60 }),
	fc
		.array(fc.oneof(fc.string({ unit: "grapheme", maxLength: 4 }), hostile), {
			maxLength: 20,
		})
		.map((parts) => parts.join("")),
);

type Edit = [at: number, op: "insert" | "delete" | "replace", text: string];

/** Random insertions, deletions and replacements, for a valid document. */
const edits: fc.Arbitrary<Edit[]> = fc.array(
	fc.tuple(
		fc.nat(),
		fc.constantFrom("insert", "delete", "replace"),
		fc.string({ minLength: 1, maxLength: 12 }),
	),
	{ minLength: 1, maxLength: 4 },
);

function edited(xml: string, list: Edit[]): string {
	let out = xml;
	for (const [position, op, text] of list) {
		const at = position % (out.length + 1);
		out =
			out.slice(0, at) +
			(op === "delete" ? "" : text) +
			out.slice(op === "insert" ? at : at + text.length);
	}
	return out;
}

describe(
	"fuzz: inbound input only ever produces clean rejections",
	{ timeout: FUZZ_TIMEOUT },
	() => {
		it("parseRedirectQuery: any query string", async () => {
			await fc.assert(
				fc.asyncProperty(
					fc.oneof(
						fc.string({ maxLength: 400 }),
						fc
							.array(
								fc.tuple(
									fc.constantFrom(
										"SAMLRequest",
										"RelayState",
										"SigAlg",
										"Signature",
										"SAMLResponse",
										"Relay%53tate",
										"x",
									),
									fc.string({ maxLength: 60 }),
								),
								{ maxLength: 6 },
							)
							.map((pairs) => pairs.map(([k, v]) => `${k}=${v}`).join("&")),
					),
					(query) => onlyCleanErrors(() => parseRedirectQuery(query)),
				),
				fuzzRuns(),
			);
		});

		it("decodeAuthnRequest: any base64, any DEFLATE, either binding", async () => {
			await fc.assert(
				fc.asyncProperty(
					fc.oneof(
						fc.string({ maxLength: 300 }),
						fc
							.uint8Array({ maxLength: 300 })
							.map((b) => Buffer.from(b).toString("base64")),
						fc
							.uint8Array({ maxLength: 300 })
							.map((b) => deflateRawSync(b).toString("base64")),
						fc
							.string({ maxLength: 300 })
							.map((s) => deflateRawSync(Buffer.from(s)).toString("base64")),
					),
					fc.constantFrom("redirect", "post"),
					(samlRequest, binding) =>
						onlyCleanErrors(() =>
							decodeAuthnRequest({
								binding,
								samlRequest,
								relayState: undefined,
							}),
						),
				),
				fuzzRuns(),
			);
		});

		it("parseAuthnRequest: random edits in a valid request", async () => {
			const parse = (xml: string) =>
				parseAuthnRequest(xml, validator, {
					now,
					clockSkewSeconds: 60,
					ssoUrl: "https://idp.test/sso",
				});
			// The original must parse, or the property proves nothing. So too below.
			await parse(AUTHN_REQUEST);
			await fc.assert(
				fc.asyncProperty(edits, (list) =>
					onlyCleanErrors(async () => {
						const info = await parse(edited(AUTHN_REQUEST, list));
						// Anything accepted must still be a coherent request.
						expect(info.issuer).not.toBe("");
						expect(info.id).not.toBe("");
					}),
				),
				fuzzRuns(),
			);
		});

		it("parseLogoutRequest and parseLogoutResponse: random edits in valid messages", async () => {
			const options = {
				now,
				clockSkewSeconds: 60,
				sloUrl: "https://idp.test/slo",
			};
			await parseLogoutRequest(LOGOUT_REQUEST, validator, options);
			await parseLogoutResponse(LOGOUT_RESPONSE, validator, options);
			await fc.assert(
				fc.asyncProperty(edits, fc.boolean(), (list, request) =>
					onlyCleanErrors(async () => {
						const info = request
							? await parseLogoutRequest(
									edited(LOGOUT_REQUEST, list),
									validator,
									options,
								)
							: await parseLogoutResponse(
									edited(LOGOUT_RESPONSE, list),
									validator,
									options,
								);
						expect(info.issuer).not.toBe("");
					}),
				),
				fuzzRuns(),
			);
		});

		it("serviceProviderFromMetadata: random edits in real SP metadata (Cloudflare Access)", async () => {
			await serviceProviderFromMetadata(cloudflareMetadata, { id: "cf" });
			await fc.assert(
				fc.asyncProperty(edits, (list) =>
					onlyCleanErrors(async () => {
						const { serviceProvider } = await serviceProviderFromMetadata(
							edited(cloudflareMetadata, list),
							{ id: "cf" },
						);
						// Anything accepted is a usable SP entry.
						expect(serviceProvider.entityId).not.toBe("");
						expect(serviceProvider.acsUrls.length).toBeGreaterThan(0);
					}),
				),
				fuzzRuns(),
			);
		});

		it("parseXmlStrict: any string, in bounded time", async () => {
			const attempt = (xml: string): number => {
				const start = performance.now();
				try {
					parseXmlStrict(xml);
				} catch (e) {
					if (!isXmlParseError(e)) throw e;
				}
				return performance.now() - start;
			};
			await fc.assert(
				fc.property(
					fc.oneof(
						fc.string({ maxLength: 2000 }),
						fc.string({ maxLength: 200 }).map((s) => `<a ${s}>`),
						fc
							.string({ maxLength: 200 })
							.map((s) => `<a xmlns:p="u" p:x="1" ${s}/>`),
					),
					// A busy machine can stall one attempt; an input that is slow to parse is slow each time.
					(xml) => [1, 2, 3].some(() => attempt(xml) < 500),
				),
				fuzzRuns(2),
			);
		});

		it("logSafe: never returns control characters, always bounded", async () => {
			await fc.assert(
				fc.property(
					fc.oneof(fc.string({ unit: "binary", maxLength: 500 }), anyText),
					fc.integer({ min: 1, max: 200 }),
					(s, max) => {
						const out = logSafe(s, max);
						// oxlint-disable-next-line no-control-regex -- checking for control characters
						return !/[\u0000-\u001f\u007f]/.test(out) && out.length <= max + 1;
					},
				),
				fuzzRuns(),
			);
		});

		it("escapeXml: no markup character unescaped, and no character XML can't carry", async () => {
			await fc.assert(
				fc.property(
					fc.oneof(fc.string({ unit: "binary", maxLength: 200 }), anyText),
					(s) => {
						const out = escapeXml(s);
						return (
							!/[<>"'\r]|&(?!(?:amp|lt|gt|quot|apos);)/.test(out) &&
							!NOT_XML_CHAR.test(out)
						);
					},
				),
				fuzzRuns(),
			);
		});
	},
);

describe(
	"fuzz: whatever the user data, the issued Response is valid and verifies",
	{ timeout: FUZZ_TIMEOUT },
	() => {
		const options = resolveOptions(baseOptions());
		const identity = rootIdentity(options, "https://auth.test/api/auth");
		/** What an SP reads back: without what XML can't carry, and with the line ends parsers write. */
		const asSent = (v: string) =>
			v
				.replace(new RegExp(NOT_XML_CHAR, "g"), "")
				.replace(/\r[\n\u0085]?|[\u0085\u2028\u2029]/g, "\n");

		const descendants = (el: XmlDocument | Element, name: string) =>
			Array.from(el.getElementsByTagNameNS(NS_ASSERTION, name));
		const isSigned = (xml: string, doc: XmlDocument, el: Element | undefined) =>
			verifyEnvelopedSignature(xml, doc, el, [keys.idp.certificate], {
				allowSha1: false,
			}).valid === true;

		it("NameID and attribute values arrive as sent, in a schema-valid, signed Response", async () => {
			await fc.assert(
				fc.asyncProperty(
					anyText,
					fc.array(
						fc.tuple(
							fc.stringMatching(/^[A-Za-z][A-Za-z0-9._:-]{0,20}$/),
							anyText,
						),
						{ maxLength: 4 },
					),
					async (nameId, entries) => {
						// The IdP refuses an empty NameID, or one with such characters, before it builds;
						// here the builder gets it as it is.
						fc.pre(nameId !== "");
						const attributes = Object.fromEntries(entries);
						const { xml, base64 } = buildSignedResponse(options, identity, {
							requestId: "_r1",
							acsUrl: "https://sp.test/acs",
							audience: "https://sp.test/metadata",
							nameId,
							nameIdFormat: EMAIL,
							attributes,
							authnInstant: now,
							sessionIndex: "_s",
							now,
						});
						const doc = parseXmlStrict(xml);
						expect(await validator.validate(xml, "protocol")).toEqual({
							valid: true,
						});
						expect(isSigned(xml, doc, doc.documentElement)).toBe(true);
						expect(isSigned(xml, doc, descendants(doc, "Assertion")[0])).toBe(
							true,
						);
						expect(descendants(doc, "NameID")[0]?.textContent).toBe(
							asSent(nameId),
						);
						expect(
							descendants(doc, "Attribute").map((a) => [
								a.getAttribute("Name"),
								descendants(a, "AttributeValue")[0]?.textContent,
							]),
						).toEqual(
							Object.entries(attributes).map(([k, v]) => [k, asSent(v)]),
						);
						// The bytes actually sent (UTF-8, as in the POST form) still verify.
						const sent = new TextDecoder().decode(
							Buffer.from(base64, "base64"),
						);
						const sentDoc = parseXmlStrict(sent);
						expect(isSigned(sent, sentDoc, sentDoc.documentElement)).toBe(true);
					},
				),
				fuzzRuns(),
			);
		});

		it("attribute maps never throw on any user object, and only emit strings or string arrays", async () => {
			const map = compileAttributeMap({
				a: "anything",
				b: { field: "anything", split: "," },
				c: { field: "anything", part: "first" },
				d: { field: "other", part: "last" },
				e: { value: ["x", "y"] },
				f: { organization: "roles" },
			});
			const USER = {
				id: "u1",
				name: "Alice",
				email: "alice@example.com",
				emailVerified: true,
				createdAt: now,
				updatedAt: now,
			};
			const isString = (v: unknown) => typeof v === "string";
			await fc.assert(
				fc.property(
					fc
						.dictionary(
							fc.constantFrom("anything", "other", "__proto__", "constructor"),
							fc.anything(),
						)
						.map((fields) => Object.assign(fields, USER)),
					(user) =>
						Object.values(
							map(user, {
								organizations: [],
								organization: undefined,
							}),
						).every(
							(v) => isString(v) || (Array.isArray(v) && v.every(isString)),
						),
				),
				fuzzRuns(),
			);
		});
	},
);
