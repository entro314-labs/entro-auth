import { inflateRawSync } from "node:zlib";
import {
	decodeAuthnRequest,
	defaultSchemaValidator,
	parseAuthnRequest,
	parseRedirectQuery,
	verifyEnvelopedSignature,
	verifyMessageSignature,
} from "@entro-auth/saml-idp/tools";
import type {
	EnvelopedSignatureResult,
	RawAuthnRequest,
	XmlDocument,
} from "@entro-auth/saml-idp/tools";
import * as z from "zod";
import { decryptAssertion, readEncrypted } from "./decrypt";
import {
	decodeBase64,
	decodeUtf8,
	inputError,
	readFileInput,
	readInput,
	reasonOf,
} from "./input";
import { createReport, renderXml } from "./report";
import type { Report } from "./report";
import { checkUrl, getMetadata } from "./request";
import {
	child,
	children,
	metadataUrl,
	NS,
	parseXml,
	readCertificates,
	readIdpMetadata,
	shortUrn,
	text,
} from "./saml";
import type { XmlElement } from "./saml";

/** The most the schema validator takes for a message, so the most this can say much about. */
const MAX_MESSAGE_BYTES = 128 * 1024;

const optionsSchema = z.object({
	cert: z.array(z.string()).default([]),
	idp: z.string().optional(),
	key: z.string().optional(),
	sp: z.string().optional(),
	acs: z.string().optional(),
	requestId: z.string().optional(),
	sso: z.string().optional(),
	basePath: z.string(),
	xml: z.boolean().default(false),
	allowPrivate: z.boolean().default(false),
});
type Options = z.infer<typeof optionsSchema>;

interface Message {
	xml: string;
	/** How it was sent, when the input shows it. */
	binding?: "redirect" | "post";
	/** An AuthnRequest as it was sent, with what a query signature covers. */
	raw?: RawAuthnRequest;
	relayState?: string | undefined;
}

/** A message in base64, compressed or not. */
function fromBase64(input: string): string {
	const bytes = decodeBase64(input, "the input");
	if (/^\s*</.test(new TextDecoder().decode(bytes.subarray(0, 64))))
		return decodeUtf8(bytes, "the message");
	let inflated: Uint8Array;
	try {
		inflated = inflateRawSync(bytes, { maxOutputLength: MAX_MESSAGE_BYTES });
	} catch {
		throw inputError(
			`the input is base64, but not of XML nor of compressed XML of at most ${MAX_MESSAGE_BYTES} bytes`,
		);
	}
	return decodeUtf8(inflated, "the message");
}

/** Takes whatever can be copied out of a browser: a URL, a form body, base64 or XML. */
async function readMessage(input: string): Promise<Message> {
	const given = input.trim();
	if (given.startsWith("<")) return { xml: given };
	if (!/(^|[?&\s])SAML(Request|Response)=/.test(given)) {
		let base64 = given;
		if (given.includes("%"))
			try {
				base64 = decodeURIComponent(given);
			} catch {
				throw inputError("the input has malformed percent-encoding");
			}
		return { xml: fromBase64(base64) };
	}
	const isUrl = /^https?:\/\//i.test(given);
	const binding = isUrl ? "redirect" : "post";
	// Cut by hand: a URL parser may re-encode the query, which a signature covers as it is.
	const query = isUrl
		? given.slice(given.indexOf("?") + 1).replace(/#.*$/s, "")
		: given.replace(/\s+/g, "");
	const form = new URLSearchParams(query);
	// Form decoding turns "+" into a space, which base64 never has.
	const base64 = (name: string) => (form.get(name) ?? "").replaceAll(" ", "+");
	const relayState = form.get("RelayState") ?? undefined;
	if (!form.has("SAMLRequest"))
		return { xml: fromBase64(base64("SAMLResponse")), binding, relayState };
	try {
		const raw: RawAuthnRequest = isUrl
			? parseRedirectQuery(query)
			: { binding, samlRequest: base64("SAMLRequest"), relayState };
		return {
			xml: await decodeAuthnRequest(raw),
			binding,
			raw,
			relayState: raw.relayState,
		};
	} catch (e) {
		throw inputError(`cannot decode the SAMLRequest: ${reasonOf(e)}`);
	}
}

const BINDING = { redirect: "HTTP-Redirect", post: "HTTP-POST" } as const;

/** `3m ago`, or `in 3m`. */
function since(date: Date, now: Date): string {
	const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
	const abs = Math.abs(seconds);
	const span =
		abs < 90
			? `${abs}s`
			: abs < 5400
				? `${Math.round(abs / 60)}m`
				: abs < 172_800
					? `${Math.round(abs / 3600)}h`
					: `${Math.round(abs / 86_400)}d`;
	return seconds >= 0 ? `${span} ago` : `in ${span}`;
}

const dateOf = (value: string | null | undefined): Date | undefined => {
	const date = new Date(value ?? "");
	return Number.isNaN(date.getTime()) ? undefined : date;
};

const time = (value: string | null | undefined, now: Date) => {
	const date = dateOf(value);
	return value && `${value} (${date ? since(date, now) : "not a date"})`;
};

/** The status codes from the top down: `Responder / NoPassive`. */
function statusOf(response: XmlElement): string {
	const codes: string[] = [];
	for (
		let code = child(
			child(response, NS.samlp, "Status"),
			NS.samlp,
			"StatusCode",
		);
		code;
		code = child(code, NS.samlp, "StatusCode")
	)
		codes.push(shortUrn(code.getAttribute("Value") ?? ""));
	return codes.join(" / ");
}

function reportSignature(
	report: Report,
	what: string,
	signature: EnvelopedSignatureResult,
): void {
	if (!signature.present) return;
	const algorithms = `${signature.algorithm}/${signature.digest}`;
	if (signature.valid)
		report.pass(`${what} signature is valid (${algorithms})`);
	else if (signature.valid === false)
		report.fail(`${what} signature is INVALID: ${signature.problem}`);
	else
		report.warn(
			`${what} is signed (${algorithms}) but not verified: pass --cert <idp.crt> or --idp <url>`,
		);
	if (algorithms.includes("sha1"))
		report.warn(`${what} signature uses SHA-1, which most parties refuse`);
}

interface ResponseContext {
	report: Report;
	options: Options;
	certificates: string[];
	response: XmlElement;
	now: Date;
}

/**
 * Explains an assertion. `xml` and `doc` are the document it is verified in: the whole Response
 * for a plain assertion, as a service provider does, and its own once decrypted.
 */
function explainAssertion(
	title: string,
	assertion: XmlElement,
	xml: string,
	doc: XmlDocument,
	{ report, options, certificates, response, now }: ResponseContext,
): void {
	const issuer = text(child(assertion, NS.saml, "Issuer"));
	const subject = child(assertion, NS.saml, "Subject");
	const nameId = child(subject, NS.saml, "NameID");
	const confirmation = child(subject, NS.saml, "SubjectConfirmation");
	const confirmed = child(confirmation, NS.saml, "SubjectConfirmationData");
	const conditions = child(assertion, NS.saml, "Conditions");
	const audiences = children(conditions, NS.saml, "AudienceRestriction")
		.flatMap((restriction) => children(restriction, NS.saml, "Audience"))
		.map((audience) => text(audience) ?? "");
	const authn = child(assertion, NS.saml, "AuthnStatement");
	const recipient = confirmed?.getAttribute("Recipient");
	const from = conditions?.getAttribute("NotBefore");
	const until = conditions?.getAttribute("NotOnOrAfter");
	report.section(title, {
		ID: assertion.getAttribute("ID"),
		Issuer: issuer,
		IssueInstant: time(assertion.getAttribute("IssueInstant"), now),
		NameID: text(nameId),
		"NameID format": shortUrn(nameId?.getAttribute("Format") ?? ""),
		Confirmation: shortUrn(confirmation?.getAttribute("Method") ?? ""),
		Recipient: recipient,
		"Confirm until": time(confirmed?.getAttribute("NotOnOrAfter"), now),
		"Confirm InResponseTo": confirmed?.getAttribute("InResponseTo"),
		NotBefore: time(from, now),
		NotOnOrAfter: time(until, now),
		Audience: audiences,
		AuthnInstant: time(authn?.getAttribute("AuthnInstant"), now),
		SessionIndex: authn?.getAttribute("SessionIndex"),
		AuthnContext: text(
			child(
				child(authn, NS.saml, "AuthnContext"),
				NS.saml,
				"AuthnContextClassRef",
			),
		),
		Attributes: children(
			child(assertion, NS.saml, "AttributeStatement"),
			NS.saml,
			"Attribute",
		).map(
			(attribute) =>
				`${attribute.getAttribute("Name")} = ${children(
					attribute,
					NS.saml,
					"AttributeValue",
				)
					.map((value) => JSON.stringify(text(value)))
					.join(", ")}`,
		),
	});

	reportSignature(
		report,
		"Assertion",
		verifyEnvelopedSignature(xml, doc, assertion, certificates, {
			allowSha1: true,
		}),
	);
	const responseIssuer = text(child(response, NS.saml, "Issuer"));
	if (responseIssuer && issuer !== responseIssuer)
		report.fail(
			`the Assertion's Issuer ${issuer} is not the Response's, ${responseIssuer}`,
		);
	if (
		confirmation?.getAttribute("Method") !==
		"urn:oasis:names:tc:SAML:2.0:cm:bearer"
	)
		report.warn("the SubjectConfirmation is not bearer");
	const destination = response.getAttribute("Destination");
	if (destination && recipient && recipient !== destination)
		report.fail(
			`the Recipient ${recipient} is not the Response's Destination, ${destination}`,
		);
	if (
		(response.getAttribute("InResponseTo") || null) !==
		(confirmed?.getAttribute("InResponseTo") || null)
	)
		report.fail(
			"the Response and its SubjectConfirmationData differ in InResponseTo",
		);
	if (options.sp) {
		if (audiences.includes(options.sp))
			report.pass(`the Audience includes ${options.sp}`);
		else
			report.fail(
				`the Audience does not include ${options.sp} (it is: ${audiences.join(", ") || "missing"})`,
			);
	}
	if (options.acs && recipient !== options.acs)
		report.fail(`the Recipient is not ${options.acs}`);

	const start = dateOf(from);
	const end = dateOf(until);
	if (end && end <= now)
		report.warn(
			`expired ${since(end, now)}: normal for a captured Response, but refused by a service provider now`,
		);
	else if (end) report.pass(`within its validity (ends ${since(end, now)})`);
	if (start && start.getTime() > now.getTime() + 60_000)
		report.fail(
			`NotBefore is ${since(start, now)}: is one of the clocks wrong?`,
		);
	if (start && end && end.getTime() - start.getTime() > 600_000)
		report.warn(
			`valid for ${Math.round((end.getTime() - start.getTime()) / 60_000)} minutes, where 5 is typical`,
		);
}

async function explainResponse(
	message: Message,
	doc: XmlDocument,
	options: Options,
	report: Report,
): Promise<void> {
	const response = doc.documentElement;
	const now = new Date();
	const certificates = await readCertificates(options.cert);
	const issuer = text(child(response, NS.saml, "Issuer"));
	const status = statusOf(response);
	const destination = response.getAttribute("Destination");
	const inResponseTo = response.getAttribute("InResponseTo");
	report.section("Response", {
		Binding: message.binding && BINDING[message.binding],
		ID: response.getAttribute("ID"),
		Issuer: issuer,
		Destination: destination,
		InResponseTo: inResponseTo ?? "none (sent without a request)",
		IssueInstant: time(response.getAttribute("IssueInstant"), now),
		Status: status,
		StatusMessage: text(
			child(child(response, NS.samlp, "Status"), NS.samlp, "StatusMessage"),
		),
		RelayState: message.relayState,
	});

	if (options.idp) {
		const url = metadataUrl(
			checkUrl(options.idp, options.allowPrivate),
			options.basePath,
		);
		const { xml } = await getMetadata(url, options.allowPrivate);
		const metadata = readIdpMetadata(xml);
		certificates.push(...metadata.signingCertificates);
		report.info(
			`${metadata.signingCertificates.length} certificate(s) taken from ${url.href}`,
		);
		if (issuer !== metadata.entityId)
			report.fail(
				`the Issuer ${issuer} is not that identity provider, ${metadata.entityId}`,
			);
	}
	const schema = await defaultSchemaValidator().validate(
		message.xml,
		"protocol",
	);
	if (schema.valid) report.pass("valid against the SAML 2.0 protocol schema");
	else report.fail(`schema: ${schema.errors.slice(0, 3).join("; ")}`);
	const succeeded = status.startsWith("Success");
	if (succeeded) report.pass("the Status is Success");
	else
		report.warn(
			`the Status is ${status || "missing"}: the service provider signs nobody in`,
		);
	if (options.acs) {
		if (destination === options.acs)
			report.pass(`the Destination is ${options.acs}`);
		else
			report.fail(
				`the Destination is ${destination ?? "missing"}, not ${options.acs}`,
			);
	}
	if (options.requestId) {
		if (inResponseTo === options.requestId)
			report.pass(`InResponseTo is ${options.requestId}`);
		else
			report.fail(
				`InResponseTo is ${inResponseTo ?? "missing"}, not ${options.requestId}`,
			);
	}

	const signature = verifyEnvelopedSignature(
		message.xml,
		doc,
		response,
		certificates,
		{ allowSha1: true },
	);
	reportSignature(report, "Response", signature);
	const context = { report, options, certificates, response, now };
	const plain = children(response, NS.saml, "Assertion");
	const encrypted = children(response, NS.saml, "EncryptedAssertion");
	if (plain.length + encrypted.length > 1)
		report.fail(
			`${plain.length + encrypted.length} assertions, where service providers expect one`,
		);
	let signed = signature.present;
	for (const assertion of plain) {
		signed ||= child(assertion, NS.ds, "Signature") !== undefined;
		explainAssertion("Assertion", assertion, message.xml, doc, context);
	}
	for (const element of encrypted) {
		const parts = readEncrypted(element);
		report.section("EncryptedAssertion", parts.describe);
		if (parts.keyAlgorithm?.endsWith("rsa-1_5"))
			report.fail(
				"the key is encrypted with RSA PKCS#1 v1.5, which is insecure",
			);
		if (parts.dataAlgorithm?.endsWith("cbc"))
			report.warn(
				"AES-CBC does not protect the assertion from changes: use AES-GCM",
			);
		if (!options.key) {
			report.info(
				"the assertion is encrypted: pass --key <sp.key> to decrypt it",
			);
			// It may be signed inside.
			signed = true;
			continue;
		}
		const xml = decryptAssertion(
			parts,
			await readFileInput(options.key, "the private key"),
		);
		report.pass("the assertion decrypts with --key");
		const inner = parseXml(xml, MAX_MESSAGE_BYTES);
		const assertion = inner.documentElement;
		if (
			assertion.namespaceURI !== NS.saml ||
			assertion.localName !== "Assertion"
		) {
			report.fail("what was encrypted is not a saml:Assertion");
			continue;
		}
		signed ||= child(assertion, NS.ds, "Signature") !== undefined;
		explainAssertion("Assertion (decrypted)", assertion, xml, inner, context);
		if (options.xml) report.data.decryptedAssertion = xml;
	}
	if (succeeded && !signed)
		report.fail("neither the Response nor the Assertion is signed");
}

async function explainRequest(
	message: Message,
	doc: XmlDocument,
	options: Options,
	report: Report,
): Promise<void> {
	const request = doc.documentElement;
	const now = new Date();
	const issuedAt = request.getAttribute("IssueInstant");
	const issued = dateOf(issuedAt);
	const policy = child(request, NS.samlp, "NameIDPolicy");
	const authnContext = child(request, NS.samlp, "RequestedAuthnContext");
	const raw = message.raw ?? {
		binding: "post",
		samlRequest: "",
		relayState: undefined,
	};
	report.section("AuthnRequest", {
		Binding: message.binding && BINDING[message.binding],
		ID: request.getAttribute("ID"),
		Issuer: text(child(request, NS.saml, "Issuer")),
		IssueInstant: time(issuedAt, now),
		Destination: request.getAttribute("Destination"),
		"ACS URL": request.getAttribute("AssertionConsumerServiceURL"),
		"ACS index": request.getAttribute("AssertionConsumerServiceIndex"),
		ProtocolBinding: shortUrn(request.getAttribute("ProtocolBinding") ?? ""),
		ForceAuthn: request.getAttribute("ForceAuthn"),
		IsPassive: request.getAttribute("IsPassive"),
		"NameID format": shortUrn(policy?.getAttribute("Format") ?? ""),
		RequestedAuthnContext:
			authnContext &&
			`${authnContext.getAttribute("Comparison") ?? "exact"}: ${children(
				authnContext,
				NS.saml,
				"AuthnContextClassRef",
			)
				.map(text)
				.join(", ")}`,
		Subject: text(child(child(request, NS.saml, "Subject"), NS.saml, "NameID")),
		RelayState: message.relayState,
		SigAlg: raw.signed?.sigAlg,
	});

	try {
		await parseAuthnRequest(message.xml, defaultSchemaValidator(), {
			// Judged as of when it was sent: a captured request is always old.
			now: issued ?? now,
			clockSkewSeconds: 60,
			ssoUrl: options.sso ?? request.getAttribute("Destination")?.trim() ?? "",
		});
		report.pass(
			`a valid AuthnRequest (schema, structure${options.sso ? " and Destination" : ""})`,
		);
	} catch (e) {
		report.fail(`the identity provider would refuse it: ${reasonOf(e)}`);
	}
	const age = issued && now.getTime() - issued.getTime();
	if (age !== undefined && age > 300_000)
		report.info(
			`sent ${since(new Date(now.getTime() - age), now)}: an identity provider takes requests up to 5 minutes old`,
		);
	if (age !== undefined && age < -60_000)
		report.warn(
			"its IssueInstant is in the future: is one of the clocks wrong?",
		);

	const embedded = verifyEnvelopedSignature(message.xml, doc, request, [], {
		allowSha1: true,
	});
	const algorithm = raw.signed?.sigAlg ?? embedded.algorithm ?? "";
	if (raw.binding === "redirect" && embedded.present)
		report.warn(
			"it has a signature in its XML, which is ignored over HTTP-Redirect: that binding signs the query",
		);
	if (!raw.signed && !(raw.binding === "post" && embedded.present)) {
		report.info("it is not signed");
		return;
	}
	if (algorithm.endsWith("sha1") || embedded.digest === "sha1")
		report.warn(
			"it is signed with SHA-1, refused unless signing.allowInsecureSha1 is set",
		);
	const certificates = await readCertificates(options.cert);
	if (!certificates.length) {
		report.warn("it is signed but not verified: pass --cert <sp.crt>");
		return;
	}
	try {
		verifyMessageSignature(raw, message.xml, certificates, {
			allowInsecureSha1: true,
		});
		report.pass(
			raw.signed ? "the query's signature is valid" : "its signature is valid",
		);
	} catch (e) {
		report.fail(`signature: ${reasonOf(e)}`);
	}
}

/** Explains a captured SAMLRequest or SAMLResponse and checks it as its receiver would. */
export async function decode(input: string | undefined, rawOptions: unknown) {
	const options = optionsSchema.parse(rawOptions);
	const report = createReport();
	const message = await readMessage(await readInput(input));
	const doc = parseXml(message.xml, MAX_MESSAGE_BYTES);
	const root = doc.documentElement;
	const kind = root.namespaceURI === NS.samlp ? root.localName : null;
	if (kind === "Response") await explainResponse(message, doc, options, report);
	else if (kind === "AuthnRequest")
		await explainRequest(message, doc, options, report);
	else
		throw inputError(
			`this is a ${root.localName}, not a SAML Response or AuthnRequest`,
		);
	if (!options.xml) return { report };
	report.data.xml = message.xml;
	const { decryptedAssertion } = report.data;
	return {
		report,
		appendix: [message.xml, decryptedAssertion]
			.filter((xml) => typeof xml === "string")
			.map(renderXml)
			.join("\n\n"),
	};
}
