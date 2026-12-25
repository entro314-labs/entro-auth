import { createPrivateKey } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { base64 } from "@entro-auth/core/utils/base64";
import * as z from "zod";
import { checkUrl, getMetadata } from "./fetch";
import { inputError, readFileInput } from "./input";
import { createReport } from "./report";
import { metadataUrl, NS, readIdpMetadata } from "./saml";
import { escapeXml, newSamlId, redirectBindingUrl, signElement } from "./tools";

const optionsSchema = z.object({
	sp: z.string(),
	acs: z.string().optional(),
	binding: z.string(),
	relayState: z.string().optional(),
	forceAuthn: z.boolean().default(false),
	passive: z.boolean().default(false),
	nameIdFormat: z.string().optional(),
	authnContext: z.string().optional(),
	signKey: z.string().optional(),
	sigAlg: z.string(),
	basePath: z.string(),
	allowPrivate: z.boolean().default(false),
	json: z.boolean().default(false),
});

const BINDING = new Map([
	["redirect", "HTTP-Redirect"],
	["post", "HTTP-POST"],
]);

const NAMEID_FORMAT = new Map([
	["email", "urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress"],
	["unspecified", "urn:oasis:names:tc:SAML:1.1:nameid-format:unspecified"],
	["persistent", "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent"],
	["transient", "urn:oasis:names:tc:SAML:2.0:nameid-format:transient"],
]);

const DIGEST = { "rsa-sha256": "sha256", "rsa-sha512": "sha512" } as const;
const isSignatureAlgorithm = (name: string): name is keyof typeof DIGEST =>
	Object.hasOwn(DIGEST, name);

async function readSigningKey(path: string): Promise<KeyObject> {
	const pem = await readFileInput(path, "the signing key");
	let key: KeyObject;
	try {
		key = createPrivateKey(pem);
	} catch {
		throw inputError(
			`${path} is not a private key this can read: it takes PEM without a passphrase`,
		);
	}
	if (key.asymmetricKeyType !== "rsa")
		throw inputError(
			`${path} has a key of type ${key.asymmetricKeyType}: SAML requests are signed with RSA`,
		);
	return key;
}

/** Not `escapeXml`, which alters characters XML cannot carry: a RelayState is sent as it is. */
const escapeHtml = (value: string) =>
	value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Makes an AuthnRequest to open in a browser. Only the metadata is fetched; nothing is sent. */
export async function request(idp: string, rawOptions: unknown) {
	const options = optionsSchema.parse(rawOptions);
	const { sp, acs, relayState, sigAlg, allowPrivate } = options;
	const binding = BINDING.get(options.binding);
	if (!binding) throw inputError("--binding must be redirect or post");
	const nameIdFormat =
		options.nameIdFormat &&
		(NAMEID_FORMAT.get(options.nameIdFormat) ?? options.nameIdFormat);
	if (nameIdFormat && !nameIdFormat.includes(":"))
		throw inputError(
			`--name-id-format must be ${[...NAMEID_FORMAT.keys()].join(", ")} or a URN`,
		);
	if (!isSignatureAlgorithm(sigAlg))
		throw inputError(`--sig-alg must be ${Object.keys(DIGEST).join(" or ")}`);
	const signing = options.signKey
		? {
				keyObject: await readSigningKey(options.signKey),
				signatureAlgorithm: sigAlg,
				digestAlgorithm: DIGEST[sigAlg],
			}
		: undefined;

	const report = createReport();
	const url = metadataUrl(checkUrl(idp, allowPrivate), options.basePath);
	const metadata = readIdpMetadata((await getMetadata(url, allowPrivate)).xml);
	const destination = metadata.sso.find((service) =>
		service.binding.endsWith(`:${binding}`),
	)?.location;
	if (!destination)
		throw inputError(`the metadata has no SSO URL for ${binding}`);
	// It becomes a link or a form's target, so it must be a web address.
	const sso = checkUrl(destination, allowPrivate);
	sso.hash = "";
	if (sso.origin !== url.origin)
		report.warn(
			`the SSO URL ${sso.href} is on another host than the metadata: open it only if you know that host`,
		);

	const id = newSamlId();
	const attributes = {
		ID: id,
		Version: "2.0",
		IssueInstant: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
		Destination: destination,
		AssertionConsumerServiceURL: acs,
		ProtocolBinding: "urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST",
		ForceAuthn: options.forceAuthn ? "true" : undefined,
		IsPassive: options.passive ? "true" : undefined,
	};
	const plain =
		`<samlp:AuthnRequest xmlns:samlp="${NS.samlp}" xmlns:saml="${NS.saml}"` +
		Object.entries(attributes)
			.map(([name, value]) => value && ` ${name}="${escapeXml(value)}"`)
			.filter(Boolean)
			.join("") +
		`><saml:Issuer>${escapeXml(sp)}</saml:Issuer>` +
		(nameIdFormat
			? `<samlp:NameIDPolicy Format="${escapeXml(nameIdFormat)}" AllowCreate="true"/>`
			: "") +
		(options.authnContext
			? `<samlp:RequestedAuthnContext Comparison="exact"><saml:AuthnContextClassRef>${escapeXml(options.authnContext)}</saml:AuthnContextClassRef></samlp:RequestedAuthnContext>`
			: "") +
		"</samlp:AuthnRequest>";
	report.section("AuthnRequest", {
		Binding: binding,
		ID: id,
		Issuer: sp,
		Destination: destination,
		"ACS URL": acs ?? "not sent: the first one registered is used",
		ForceAuthn: attributes.ForceAuthn,
		IsPassive: attributes.IsPassive,
		"NameID format": nameIdFormat,
		RequestedAuthnContext: options.authnContext,
		RelayState: relayState,
		Signature: signing ? sigAlg : "none",
	});
	if (!signing && metadata.wantAuthnRequestsSigned)
		report.warn(
			"the identity provider wants signed requests, and this one is not: pass --sign-key",
		);

	if (binding === "HTTP-Redirect") {
		const output = redirectBindingUrl(
			sso.href,
			"SAMLRequest",
			plain,
			relayState,
			signing,
		);
		report.info(
			"not sent: open the URL in a browser, and give what comes back to `saml-idp decode`",
		);
		Object.assign(report.data, { id, xml: plain, url: output });
		return options.json ? { report } : { report, output };
	}
	// The schema wants the signature right after the Issuer.
	const xml = signing
		? signElement(
				plain,
				"/*",
				{ reference: "/*/*[local-name(.)='Issuer']", action: "after" },
				signing,
			)
		: plain;
	const output = [
		`<!doctype html><meta charset="utf-8"><title>SAML sign-in request</title>`,
		`<form method="post" action="${escapeHtml(sso.href)}">`,
		`<input type="hidden" name="SAMLRequest" value="${base64.encode(xml)}">`,
		...(relayState === undefined
			? []
			: [
					`<input type="hidden" name="RelayState" value="${escapeHtml(relayState)}">`,
				]),
		`<button>Send the request to ${escapeHtml(sso.host)}</button></form>`,
	].join("\n");
	report.info(
		"not sent: save the page to a file, open it in a browser and press its button",
	);
	Object.assign(report.data, { id, xml, html: output });
	return options.json ? { report } : { report, output };
}
