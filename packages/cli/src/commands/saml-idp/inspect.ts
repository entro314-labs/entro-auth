import {
	defaultSchemaValidator,
	MAX_METADATA_BYTES,
	verifyEnvelopedSignature,
} from "@entro-auth/saml-idp/tools";
import * as z from "zod";
import { createReport } from "./report";
import { checkUrl, getMetadata } from "./request";
import {
	metadataUrl,
	parseXml,
	readCertificates,
	readIdpMetadata,
	reportCertificate,
	shortUrn,
} from "./saml";

const optionsSchema = z.object({
	cert: z.array(z.string()).default([]),
	basePath: z.string(),
	allowPrivate: z.boolean().default(false),
});

/** Reads an identity provider's metadata as a service provider does, and checks it. */
export async function inspect(idp: string, rawOptions: unknown) {
	const options = optionsSchema.parse(rawOptions);
	const report = createReport();
	const pinned = await readCertificates(options.cert);
	const url = metadataUrl(
		checkUrl(idp, options.allowPrivate),
		options.basePath,
	);
	const { xml, headers } = await getMetadata(url, options.allowPrivate);
	const contentType = headers.get("content-type");
	report.section("Metadata", {
		URL: url.href,
		"Content-Type": contentType,
		"Cache-Control": headers.get("cache-control"),
		Vary: headers.get("vary"),
	});
	if (!contentType?.startsWith("application/samlmetadata+xml"))
		report.warn(
			`the Content-Type is ${contentType ?? "missing"}, not application/samlmetadata+xml`,
		);
	const metadata = readIdpMetadata(xml);
	const schema = await defaultSchemaValidator().validate(xml, "metadata");
	if (schema.valid) report.pass("valid against the SAML 2.0 metadata schema");
	else report.fail(`schema: ${schema.errors.slice(0, 3).join("; ")}`);

	Object.assign(report.data, { metadata });
	const services = (list: { binding: string; location: string }[]) =>
		list.map(({ binding, location }) => `${location} (${shortUrn(binding)})`);
	report.section("Identity provider", {
		"Entity ID": metadata.entityId,
		SSO: services(metadata.sso),
		"Single logout": services(metadata.slo),
		"NameID formats": metadata.nameIdFormats.map(shortUrn).join(", "),
		"Wants signed requests": metadata.wantAuthnRequestsSigned ? "yes" : "no",
		"Signed metadata": metadata.signed ? "yes" : "no",
	});
	if (!metadata.sso.some(({ binding }) => binding.endsWith(":HTTP-Redirect")))
		report.warn(
			"no SSO URL for HTTP-Redirect, which most service providers use",
		);
	for (const { location } of [...metadata.sso, ...metadata.slo]) {
		if (!URL.canParse(location)) report.fail(`not a URL: ${location}`);
		else if (new URL(location).host !== url.host)
			report.warn(
				`${location} is on another host than the metadata: is the plugin's baseURL right?`,
			);
	}

	const certificates = metadata.signingCertificates;
	for (const [i, pem] of certificates.entries())
		reportCertificate(report, `Signing certificate ${i + 1}`, pem);
	if (!certificates.length) report.fail("no signing certificate is published");
	if (certificates.length > 1)
		report.info(
			`${certificates.length} signing certificates: a key is being rotated, and service providers should trust them all`,
		);

	if (!metadata.signed) {
		if (pinned.length)
			report.fail("the metadata is not signed, so --cert cannot vouch for it");
		return { report };
	}
	const doc = parseXml(xml, MAX_METADATA_BYTES);
	const verify = (trusted: string[]) =>
		verifyEnvelopedSignature(xml, doc, doc.documentElement, trusted, {
			allowSha1: true,
		});
	const own = verify(pinned.length ? pinned : certificates);
	const by = pinned.length
		? "the certificate given with --cert"
		: "its own certificate";
	if (own.valid)
		report.pass(
			`the metadata's signature verifies with ${by} (${own.algorithm}/${own.digest})`,
		);
	else
		report.fail(
			`the metadata's signature does not verify with ${by}: ${own.problem ?? "no certificate to check it with"}`,
		);
	if (!pinned.length)
		report.info(
			"that shows the metadata is intact, not whose it is: pass --cert with a certificate you trust",
		);
	return { report };
}
