import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
	keys,
	reportOf,
	runSamlIdp,
	serve,
	SP_ACS,
	SP_ENTITY_ID,
	startIdp,
	tempDir,
} from "./saml-idp-utils";

const PERSISTENT = "urn:oasis:names:tc:SAML:2.0:nameid-format:persistent";
const MFA = "https://refeds.org/profile/mfa";

const request = (url: string, ...args: string[]) => [
	"request",
	url,
	"--sp",
	SP_ENTITY_ID,
	"--allow-private",
	...args,
];

const samlRequestIn = (html: string) =>
	/name="SAMLRequest" value="([^"]+)"/.exec(html)?.[1] ?? "";

/** An identity provider that accepts only requests signed with the service provider's key. */
const startStrictIdp = () =>
	startIdp({
		serviceProvider: {
			requestSignatures: "require",
			spCertificates: keys.sp.certificate,
		},
	});

/** Serves metadata that names this SSO URL for both bindings. */
const serveMetadata = (sso: string) =>
	serve((_req, res) => {
		const service = (binding: string) =>
			`<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:${binding}" Location="${sso}"/>`;
		res
			.writeHead(200, { "content-type": "application/samlmetadata+xml" })
			.end(
				`<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" entityID="x"><md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">${service("HTTP-Redirect")}${service("HTTP-POST")}</md:IDPSSODescriptor></md:EntityDescriptor>`,
			);
	});

describe("saml-idp request: HTTP-Redirect", () => {
	it("prints a URL the identity provider accepts, and sends it nothing but a request for the metadata", async () => {
		const idp = await startIdp();
		const run = await runSamlIdp(
			request(idp.url, "--acs", SP_ACS, "--relay-state", "a&b=c"),
		);
		expect(run.exitCode).toBe(0);
		expect(idp.requests).toEqual(["GET /api/auth/saml2/idp/metadata"]);
		expect(run.stdout.split("\n")).toEqual([
			expect.stringMatching(/^http:\S+\?SAMLRequest=\S+$/),
			"",
		]);
		expect(run.stderr).toContain("AuthnRequest");

		const url = run.stdout.trim();
		expect(url.startsWith(`${idp.sso}?SAMLRequest=`)).toBe(true);
		const answer = await fetch(url, { redirect: "manual" });
		expect(answer.status).toBe(302);
		expect(answer.headers.get("location")).toContain("/sign-in");
		const decoded = await reportOf(["decode", url, "--sso", idp.sso]);
		expect(decoded.failed).toEqual([]);
		expect(decoded.fields("AuthnRequest")).toMatchObject({
			Issuer: SP_ENTITY_ID,
			Destination: idp.sso,
			"ACS URL": SP_ACS,
			RelayState: "a&b=c",
		});
	});

	it("asks for what the options say", async () => {
		const idp = await startIdp();
		const plain = await reportOf(request(idp.url));
		expect(plain.fields("AuthnRequest")?.["ACS URL"]).toMatch(/not sent/);
		expect(plain.report.data.xml).not.toMatch(
			/ForceAuthn|IsPassive|NameIDPolicy|RequestedAuthnContext|AssertionConsumerServiceURL/,
		);

		const full = await reportOf(
			request(
				idp.url,
				"--force-authn",
				"--passive",
				"--name-id-format",
				"persistent",
				"--authn-context",
				MFA,
			),
		);
		const { url } = full.report.data;
		if (typeof url !== "string") throw new Error("no URL in the report");
		const decoded = await reportOf(["decode", url]);
		expect(decoded.failed).toEqual([]);
		expect(decoded.fields("AuthnRequest")).toMatchObject({
			ForceAuthn: "true",
			IsPassive: "true",
			"NameID format": "persistent",
			RequestedAuthnContext: `exact: ${MFA}`,
		});
		expect(full.report.data.xml).toContain(`Format="${PERSISTENT}"`);
	});

	it.each(["rsa-sha256", "rsa-sha512"])(
		"signs the query with %s, as an identity provider that requires it accepts",
		async (algorithm) => {
			const idp = await startStrictIdp();
			const files = tempDir();
			const key = files.write("sp.key", keys.sp.privateKey);
			const run = await runSamlIdp(
				request(
					idp.url,
					"--relay-state",
					"state",
					"--sign-key",
					key,
					"--sig-alg",
					algorithm,
				),
			);
			expect(run.exitCode).toBe(0);
			expect(run.stdout + run.stderr).not.toContain("PRIVATE KEY");
			const url = run.stdout.trim();
			expect((await fetch(url, { redirect: "manual" })).status).toBe(302);
			const own = files.write("sp.crt", keys.sp.certificate);
			const decoded = await reportOf(["decode", url, "--cert", own]);
			expect(decoded.passed).toContain("the query's signature is valid");
			expect(decoded.fields("AuthnRequest")?.SigAlg).toContain(algorithm);
			const other = files.write("other.crt", keys.other.certificate);
			const wrong = await reportOf(["decode", url, "--cert", other]);
			expect(wrong.failed.join()).toContain("signature");
		},
	);

	it("warns when the identity provider wants signed requests and this one is not", async () => {
		const idp = await startStrictIdp();
		const unsigned = await reportOf(request(idp.url));
		expect(unsigned.exitCode).toBe(0);
		expect(unsigned.warned.join()).toContain("--sign-key");
		const { url } = unsigned.report.data;
		expect((await fetch(String(url), { redirect: "manual" })).status).toBe(400);
	});
});

describe("saml-idp request: HTTP-POST", () => {
	it("prints a page whose form waits for a click", async () => {
		const idp = await startIdp();
		const relayState = `"><script>alert(1)</script>`;
		const run = await runSamlIdp(
			request(idp.url, "--binding", "post", "--relay-state", relayState),
		);
		expect(run.exitCode).toBe(0);
		expect(run.stdout).toMatch(/^<!doctype html>/i);
		expect(run.stdout).toContain(`<form method="post" action="${idp.sso}">`);
		expect(run.stdout).toContain("<button>");
		expect(run.stdout).not.toContain("<script");
		expect(run.stdout).not.toContain("onload");
		expect(idp.requests).toEqual(["GET /api/auth/saml2/idp/metadata"]);
	});

	it("signs the XML, as an identity provider that requires it accepts", async () => {
		const idp = await startStrictIdp();
		const files = tempDir();
		const { report } = await reportOf(
			request(
				idp.url,
				"--binding",
				"post",
				"--sign-key",
				files.write("sp.key", keys.sp.privateKey),
			),
		);
		const message = samlRequestIn(String(report.data.html));
		const decoded = await reportOf([
			"decode",
			`SAMLRequest=${message}`,
			"--cert",
			files.write("sp.crt", keys.sp.certificate),
		]);
		expect(decoded.failed).toEqual([]);
		expect(decoded.passed).toContain("its signature is valid");

		const posted = await fetch(idp.sso, {
			method: "POST",
			redirect: "manual",
			headers: { origin: new URL(SP_ACS).origin },
			body: new URLSearchParams({ SAMLRequest: message }),
		});
		expect(posted.status).toBe(303);
		const next = await fetch(posted.headers.get("location") ?? "", {
			redirect: "manual",
		});
		expect(next.headers.get("location")).toContain("/sign-in");
	});
});

describe("saml-idp request: refusals", () => {
	it.each([
		["--binding", "artifact"],
		["--name-id-format", "emial"],
		["--sig-alg", "rsa-sha1"],
	])("refuses %s %s before it contacts anyone", async (option, value) => {
		const idp = await startIdp();
		const run = await runSamlIdp(request(idp.url, option, value));
		expect(run.exitCode).toBe(2);
		expect(run.stderr).toContain(option);
		expect(run.stdout).toBe("");
		expect(idp.requests).toEqual([]);
	});

	it("refuses a key it cannot sign with, and does not print it", async () => {
		const idp = await startIdp();
		const { write } = tempDir();
		const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
		const ec = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
		for (const [content, reason] of [
			[ec, "RSA"],
			["not a key: hunter2", "not a private key"],
		] as const) {
			const run = await runSamlIdp(
				request(idp.url, "--sign-key", write("sp.key", content)),
			);
			expect(run.exitCode).toBe(2);
			expect(run.stderr).toContain(reason);
			expect(run.stderr).not.toContain("hunter2");
			expect(run.stdout + run.stderr).not.toContain("BEGIN");
		}
	});

	it("needs a service provider, and a flag for a private address", async () => {
		const idp = await startIdp();
		const missing = await runSamlIdp(["request", idp.url, "--allow-private"]);
		expect(missing.exitCode).toBe(2);
		expect(missing.stderr).toContain("--sp");
		const inside = await runSamlIdp(["request", idp.url, "--sp", "x"]);
		expect(inside.exitCode).toBe(2);
		expect(inside.stderr).toContain("--allow-private");
		expect(idp.requests).toEqual([]);
	});

	it.each(["javascript:alert(1)", "/sso"])(
		"refuses metadata whose SSO URL is %s",
		async (sso) => {
			const url = await serveMetadata(sso);
			for (const binding of ["redirect", "post"]) {
				const run = await runSamlIdp(request(url, "--binding", binding));
				expect(run.exitCode).toBe(2);
				expect(run.stderr).toContain(sso);
				expect(run.stderr).toMatch(/not a URL|use https/);
				expect(run.stdout).toBe("");
			}
		},
	);

	it("points out an SSO URL on another host, and keeps its query", async () => {
		const url = await serveMetadata("https://elsewhere.example/sso?tenant=a");
		const { exitCode, warned, report } = await reportOf(request(url));
		expect(exitCode).toBe(0);
		expect(warned.join()).toContain("another host");
		expect(report.data.url).toMatch(
			/^https:\/\/elsewhere\.example\/sso\?tenant=a&SAMLRequest=/,
		);
	});
});

describe("saml-idp request: help", () => {
	it("says what it makes, and that it does not send it", async () => {
		const { stdout, exitCode } = await runSamlIdp(["request", "--help"]);
		expect(exitCode).toBe(0);
		expect(stdout).toContain("It is not sent");
	});
});
