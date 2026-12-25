import { generateKeyPairSync } from "node:crypto";
import { selfSignedCertificate } from "@entro-auth/saml-idp/tools";
import { describe, expect, it } from "vitest";
import { metadataUrl } from "../src/commands/saml-idp/saml";
import {
	keys,
	reportOf,
	runSamlIdp,
	serve,
	startIdp,
	tempDir,
} from "./saml-idp-utils";

/** Metadata of an identity provider at another host, with the certificate given. */
const metadata = (certificate: string, location = "https://idp.test/sso") =>
	`<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" entityID="https://idp.test"><md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol"><md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${certificate.replace(/-----[^-]+-----|\s/g, "")}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor><md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${location}"/></md:IDPSSODescriptor></md:EntityDescriptor>`;

const serveMetadata = (xml: string) =>
	serve((_req, res) => {
		res.writeHead(200, { "content-type": "application/xml" }).end(xml);
	});

const inspect = (...args: string[]) =>
	reportOf(["inspect", ...args, "--allow-private"]);

describe("saml-idp inspect: which metadata a URL stands for", () => {
	const root = "https://a.test/api/auth/saml2/idp/metadata";
	it.each([
		["https://a.test", "/api/auth", root],
		["https://a.test/", "api/auth/", root],
		["https://a.test/api/auth/", "/api/auth", root],
		[root, "/api/auth", root],
		[`${root}/acme`, "/api/auth", `${root}/acme`],
		["https://a.test/app", "/api/auth", root.replace("/api", "/app/api")],
		["https://a.test", "/", "https://a.test/saml2/idp/metadata"],
	])("%s with base path %s", (url, basePath, expected) => {
		expect(metadataUrl(new URL(url), basePath).href).toBe(expected);
	});
});

describe("saml-idp inspect", () => {
	it("reports the entity ID, the URLs and the certificate, from the origin or the metadata URL", async () => {
		const idp = await startIdp();
		for (const url of [idp.url, idp.base, `${idp.base}/saml2/idp/metadata`]) {
			const result = await inspect(url);
			expect(result.exitCode).toBe(0);
			expect(result.failed).toEqual([]);
			expect(result.warned).toEqual([]);
			expect(result.passed).toEqual([
				"valid against the SAML 2.0 metadata schema",
				expect.stringMatching(
					/^Signing certificate 1: valid for 36\d more days/,
				),
			]);
			expect(result.fields("Identity provider")).toMatchObject({
				"Entity ID": `${idp.base}/saml2/idp`,
				SSO: [`${idp.sso} (HTTP-Redirect)`, `${idp.sso} (HTTP-POST)`],
			});
			expect(result.fields("Signing certificate 1")).toMatchObject({
				Subject: ["CN=test-idp"],
				Key: "RSA 2048",
			});
		}
	});

	it("verifies signed metadata against its own certificate, or the one given", async () => {
		const idp = await startIdp({ saml: { signMetadata: true } });
		const files = tempDir();
		expect((await inspect(idp.url)).passed).toContain(
			"the metadata's signature verifies with its own certificate (rsa-sha256/sha256)",
		);
		const cert = files.write("idp.crt", keys.idp.certificate);
		expect((await inspect(idp.url, "--cert", cert)).passed).toContain(
			"the metadata's signature verifies with the certificate given with --cert (rsa-sha256/sha256)",
		);
		const other = files.write("other.crt", keys.other.certificate);
		const refused = await inspect(idp.url, "--cert", other);
		expect(refused.exitCode).toBe(1);
		expect(refused.failed).toEqual([
			expect.stringMatching(/does not verify with the certificate given/),
		]);
	});

	it("fails unsigned metadata when a certificate is to vouch for it", async () => {
		const idp = await startIdp();
		const cert = tempDir().write("idp.crt", keys.idp.certificate);
		const { exitCode, failed } = await inspect(idp.url, "--cert", cert);
		expect(exitCode).toBe(1);
		expect(failed).toEqual([
			"the metadata is not signed, so --cert cannot vouch for it",
		]);
	});

	it("points out what service providers trip over", async () => {
		const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 1024 });
		const expired = selfSignedCertificate(privateKey, {
			commonName: "old",
			days: 1,
			now: new Date(Date.now() - 10 * 86_400_000),
		});
		const { exitCode, failed, warned } = await inspect(
			`${await serveMetadata(metadata(expired))}/metadata`,
		);
		expect(exitCode).toBe(1);
		expect(failed).toEqual([
			expect.stringMatching(/^Signing certificate 1: expired \d+ days ago$/),
			"Signing certificate 1: an RSA key of 1024 bits is too small (2048)",
		]);
		expect(warned).toEqual([
			"the Content-Type is application/xml, not application/samlmetadata+xml",
			"no SSO URL for HTTP-Redirect, which most service providers use",
			expect.stringMatching(/^https:\/\/idp\.test\/sso is on another host/),
		]);
	});

	it("reports a certificate and a URL that are not ones", async () => {
		const url = await serveMetadata(metadata("AAAA", "sso"));
		const { exitCode, failed } = await inspect(`${url}/metadata`);
		expect(exitCode).toBe(1);
		expect(failed).toEqual([
			"not a URL: sso",
			expect.stringMatching(/^Signing certificate 1: not a certificate/),
		]);
	});

	it("exits with 2 when there is no metadata to inspect", async () => {
		const idp = await startIdp();
		const run = (...args: string[]) => runSamlIdp(["inspect", ...args]);
		const wrongPath = await run(
			idp.url,
			"--base-path",
			"/auth",
			"--allow-private",
		);
		expect(wrongPath.exitCode).toBe(2);
		expect(wrongPath.stderr).toContain("/auth/saml2/idp/metadata: HTTP 404");

		const html = await serveMetadata("<html/>");
		const notMetadata = await run(`${html}/metadata`, "--allow-private");
		expect(notMetadata.exitCode).toBe(2);
		expect(notMetadata.stderr).toContain("not an identity provider's metadata");

		const seen = idp.requests.length;
		const refused = await run(idp.url);
		expect(refused.exitCode).toBe(2);
		expect(refused.stderr).toContain("--allow-private");
		expect(idp.requests).toHaveLength(seen);
	});
});
