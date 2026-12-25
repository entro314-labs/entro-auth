import { X509Certificate } from "node:crypto";
import {
	isElement,
	MAX_METADATA_BYTES,
	parseXmlStrict,
	precheckXml,
} from "@entro-auth/saml-idp/tools";
import type { XmlDocument } from "@entro-auth/saml-idp/tools";
import { inputError, readFileInput, reasonOf } from "./input";
import type { Report } from "./report";

export type XmlElement = XmlDocument["documentElement"];

export const NS = {
	md: "urn:oasis:names:tc:SAML:2.0:metadata",
	samlp: "urn:oasis:names:tc:SAML:2.0:protocol",
	saml: "urn:oasis:names:tc:SAML:2.0:assertion",
	ds: "http://www.w3.org/2000/09/xmldsig#",
	xenc: "http://www.w3.org/2001/04/xmlenc#",
	xenc11: "http://www.w3.org/2009/xmlenc11#",
} as const;

/**
 * Parses a document the way the identity provider does: within a size, without a DOCTYPE or
 * entities, and refusing whatever two parsers could read differently.
 */
export function parseXml(xml: string, maxBytes: number): XmlDocument {
	const problems = precheckXml(xml, maxBytes);
	if (problems.length)
		throw inputError(`refusing to parse: ${problems.join("; ")}`);
	try {
		return parseXmlStrict(xml);
	} catch (e) {
		throw inputError(`not well-formed XML: ${reasonOf(e)}`);
	}
}

export const children = (
	el: XmlElement | undefined,
	ns: string,
	name: string,
): XmlElement[] =>
	Array.from(el?.childNodes ?? [])
		.filter(isElement)
		.filter((n) => n.namespaceURI === ns && n.localName === name);

export const child = (
	el: XmlElement | undefined,
	ns: string,
	name: string,
): XmlElement | undefined => children(el, ns, name)[0];

export const text = (el: XmlElement | undefined): string | undefined =>
	el && (el.textContent ?? "").trim();

/** The last part of a SAML URN: `HTTP-POST` of `urn:…:bindings:HTTP-POST`. */
export const shortUrn = (urn: string): string => urn.split(":").at(-1) ?? urn;

/** Every certificate in PEM files given on the command line. */
export async function readCertificates(paths: string[]): Promise<string[]> {
	const found = await Promise.all(
		paths.map(async (path) => {
			const blocks = (await readFileInput(path, "the certificate")).match(
				/-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\s]+-----END CERTIFICATE-----/g,
			);
			if (!blocks) throw inputError(`${path}: no PEM certificate found`);
			return blocks;
		}),
	);
	return found.flat();
}

const toPem = (base64: string) =>
	`-----BEGIN CERTIFICATE-----\n${(base64.replace(/\s+/g, "").match(/.{1,64}/g) ?? []).join("\n")}\n-----END CERTIFICATE-----\n`;

export interface IdpMetadata {
	entityId: string;
	sso: { binding: string; location: string }[];
	slo: { binding: string; location: string }[];
	nameIdFormats: string[];
	wantAuthnRequestsSigned: boolean;
	signingCertificates: string[];
	signed: boolean;
}

export function readIdpMetadata(xml: string): IdpMetadata {
	const root = parseXml(xml, MAX_METADATA_BYTES).documentElement;
	const idp = child(root, NS.md, "IDPSSODescriptor");
	if (
		root.namespaceURI !== NS.md ||
		root.localName !== "EntityDescriptor" ||
		!idp
	)
		throw inputError("this is not an identity provider's metadata");
	const services = (name: string) =>
		children(idp, NS.md, name).map((service) => ({
			binding: service.getAttribute("Binding") ?? "",
			location: service.getAttribute("Location") ?? "",
		}));
	return {
		entityId: root.getAttribute("entityID") ?? "",
		sso: services("SingleSignOnService"),
		slo: services("SingleLogoutService"),
		nameIdFormats: children(idp, NS.md, "NameIDFormat").map(
			(format) => text(format) ?? "",
		),
		wantAuthnRequestsSigned:
			idp.getAttribute("WantAuthnRequestsSigned") === "true",
		signingCertificates: children(idp, NS.md, "KeyDescriptor")
			.filter((key) => (key.getAttribute("use") ?? "signing") === "signing")
			.flatMap((key) =>
				Array.from(key.getElementsByTagNameNS(NS.ds, "X509Certificate")),
			)
			.map((certificate) => toPem(text(certificate) ?? "")),
		signed: child(root, NS.ds, "Signature") !== undefined,
	};
}

const withoutSlashes = (path: string) => path.replace(/^\/+|(?<!\/)\/+$/g, "");

/**
 * The metadata URL of an identity provider given by its origin, its base path, or that URL
 * itself (the root's, or a tenant's `…/saml2/idp/metadata/<tenant key>`).
 */
export function metadataUrl(idp: URL, basePath: string): URL {
	const path = withoutSlashes(idp.pathname);
	if (/(^|\/)(metadata|saml2\/idp\/metadata\/[^/]+)$/.test(path)) return idp;
	const base = withoutSlashes(basePath);
	const mounted =
		path === base || path.endsWith(`/${base}`)
			? path
			: [path, base].filter(Boolean).join("/");
	return new URL(
		`/${[mounted, "saml2/idp/metadata"].filter(Boolean).join("/")}`,
		idp,
	);
}

/** Describes a certificate in a section of its own, and checks its dates and key. */
export function reportCertificate(
	report: Report,
	title: string,
	pem: string,
): void {
	let certificate: X509Certificate;
	try {
		certificate = new X509Certificate(pem);
	} catch (e) {
		report.fail(`${title}: not a certificate (${reasonOf(e)})`);
		return;
	}
	const { asymmetricKeyType: type = "unknown", asymmetricKeyDetails } =
		certificate.publicKey;
	const bits = asymmetricKeyDetails?.modulusLength;
	const expires = new Date(certificate.validTo);
	const days = Math.floor((expires.getTime() - Date.now()) / 86_400_000);
	report.section(title, {
		Subject: certificate.subject.split("\n"),
		Key: bits ? `${type.toUpperCase()} ${bits}` : type,
		Expires: `${expires.toISOString().slice(0, 10)} (${days} days)`,
		"SHA-256": certificate.fingerprint256,
	});
	if (days < 0) report.fail(`${title}: expired ${-days} days ago`);
	else if (days <= 30)
		report.warn(`${title}: expires in ${days} days, plan a rotation`);
	else report.pass(`${title}: valid for ${days} more days`);
	if (type !== "rsa")
		report.fail(`${title}: ${type} key, service providers expect RSA`);
	else if ((bits ?? 0) < 2048)
		report.fail(`${title}: an RSA key of ${bits} bits is too small (2048)`);
}
