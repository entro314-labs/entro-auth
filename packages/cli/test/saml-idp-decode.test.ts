import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
	authnRequest,
	keys,
	redirectUrl,
	reportOf,
	runSamlIdp,
	SP_ACS,
	SP_ENTITY_ID,
	startIdp,
	tempDir,
	UNPRINTABLE,
} from "./saml-idp-utils";

const SSO = "https://idp.example.com/api/auth/saml2/idp/sso";
const RESPONSE = (inner: string, attributes = "") =>
	`<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_r" Version="2.0" IssueInstant="2026-01-01T00:00:00Z"${attributes}>${inner}</samlp:Response>`;

describe("saml-idp decode: a Response", () => {
	it("verifies the signatures and explains the assertion, from a form body, base64, a file or stdin", async () => {
		const { base64, xml } = await (await startIdp()).signIn();
		const files = tempDir();
		const cert = files.write("idp.crt", keys.idp.certificate);
		const inputs = [
			{ args: [`SAMLResponse=${base64}&RelayState=state`] },
			{ args: [`SAMLResponse=${encodeURIComponent(base64)}`] },
			{ args: [base64] },
			{ args: [files.write("response.xml", xml)] },
			{ args: ["-"], input: xml },
			{ args: [], input: xml },
		];
		for (const { args, input = "" } of inputs) {
			const result = await reportOf(
				[
					"decode",
					...args,
					"--cert",
					cert,
					"--sp",
					SP_ENTITY_ID,
					"--acs",
					SP_ACS,
				],
				{ input },
			);
			expect(result.failed).toEqual([]);
			expect(result.exitCode).toBe(0);
			expect(result.passed).toEqual(
				expect.arrayContaining([
					"valid against the SAML 2.0 protocol schema",
					"Response signature is valid (rsa-sha256/sha256)",
					"Assertion signature is valid (rsa-sha256/sha256)",
					`the Audience includes ${SP_ENTITY_ID}`,
					`the Destination is ${SP_ACS}`,
				]),
			);
			expect(result.fields("Assertion")).toMatchObject({
				NameID: "alice@example.com",
				"NameID format": "emailAddress",
				Attributes: ['displayName = "Alice Example"'],
			});
		}
	});

	it("fails an altered Response, and one signed with another key", async () => {
		const { xml } = await (await startIdp()).signIn();
		const files = tempDir();
		const cert = files.write("idp.crt", keys.idp.certificate);
		const altered = await reportOf([
			"decode",
			xml.replace("alice@example.com", "mallory@example.com"),
			"--cert",
			cert,
		]);
		expect(altered.exitCode).toBe(1);
		expect(altered.failed).toEqual([
			expect.stringMatching(/^Response signature is INVALID/),
			expect.stringMatching(/^Assertion signature is INVALID/),
		]);

		const other = files.write("other.crt", keys.other.certificate);
		expect((await reportOf(["decode", xml, "--cert", other])).exitCode).toBe(1);
	});

	it("fails an assertion whose ID is on a second element (signature wrapping)", async () => {
		const { xml } = await (await startIdp()).signIn();
		const cert = tempDir().write("idp.crt", keys.idp.certificate);
		const id = /<saml:Assertion [^>]*?ID="([^"]+)"/.exec(xml)?.[1];
		expect(id).toBeDefined();
		const { exitCode, failed } = await reportOf([
			"decode",
			xml.replace(
				"<samlp:Status>",
				`<samlp:Extensions><x xmlns="urn:x" ID="${id}"/></samlp:Extensions><samlp:Status>`,
			),
			"--cert",
			cert,
		]);
		expect(exitCode).toBe(1);
		expect(failed.join("\n")).toMatch(
			/Assertion signature is INVALID: ID .* appears on 2 elements/,
		);
	});

	it("only warns about signatures it has no certificate for", async () => {
		const { xml } = await (await startIdp()).signIn();
		const result = await reportOf(["decode", xml]);
		expect(result.exitCode).toBe(0);
		expect(result.warned).toEqual([
			expect.stringMatching(/^Response is signed .* not verified/),
			expect.stringMatching(/^Assertion is signed .* not verified/),
		]);
	});

	it("fails a Response with no signature at all", async () => {
		const { exitCode, failed } = await reportOf([
			"decode",
			RESPONSE(
				'<samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>',
			),
		]);
		expect(exitCode).toBe(1);
		expect(failed).toContain(
			"neither the Response nor the Assertion is signed",
		);
	});

	it("fails what does not match --sp, --acs and --request-id", async () => {
		const { xml } = await (await startIdp()).signIn();
		const { exitCode, failed } = await reportOf([
			"decode",
			xml,
			"--sp",
			"https://other.example.com",
			"--acs",
			"https://other.example.com/acs",
			"--request-id",
			"_other",
		]);
		expect(exitCode).toBe(1);
		expect(failed).toEqual([
			`the Destination is ${SP_ACS}, not https://other.example.com/acs`,
			expect.stringMatching(/^InResponseTo is _.*, not _other$/),
			`the Audience does not include https://other.example.com (it is: ${SP_ENTITY_ID})`,
			"the Recipient is not https://other.example.com/acs",
		]);
	});

	it("takes the certificates from --idp, and refuses its private address without --allow-private", async () => {
		const idp = await startIdp();
		const { xml } = await idp.signIn();
		const allowed = await reportOf([
			"decode",
			xml,
			"--idp",
			idp.url,
			"--allow-private",
		]);
		expect(allowed.failed).toEqual([]);
		expect(allowed.passed).toContain(
			"Assertion signature is valid (rsa-sha256/sha256)",
		);
		expect(idp.requests).toEqual(["GET /api/auth/saml2/idp/metadata"]);

		for (const url of [idp.url, idp.url.replace("http:", "https:")]) {
			const refused = await runSamlIdp(["decode", xml, "--idp", url]);
			expect(refused.exitCode).toBe(2);
			expect(refused.stderr).toContain("--allow-private");
		}
		expect(idp.requests).toHaveLength(1);
	});

	it("decrypts an encrypted assertion with --key, and verifies what was inside", async () => {
		const idp = await startIdp({
			serviceProvider: { encryption: { certificate: keys.sp.certificate } },
		});
		const { xml } = await idp.signIn();
		expect(xml).not.toContain("alice@example.com");
		const files = tempDir();
		const cert = files.write("idp.crt", keys.idp.certificate);

		const locked = await reportOf(["decode", xml, "--cert", cert]);
		expect(locked.exitCode).toBe(0);
		expect(locked.noted.join()).toContain("pass --key");

		const args = ["decode", xml, "--cert", cert, "--key"];
		const key = files.write("sp.key", keys.sp.privateKey);
		const opened = await reportOf([...args, key, "--xml"]);
		expect(opened.failed).toEqual([]);
		expect(opened.passed).toContain(
			"Assertion signature is valid (rsa-sha256/sha256)",
		);
		expect(opened.fields("Assertion (decrypted)")?.NameID).toBe(
			"alice@example.com",
		);
		expect(opened.report.data.decryptedAssertion).toMatch(/^<saml:Assertion /);

		const wrong = await runSamlIdp([
			...args,
			files.write("other.key", keys.other.privateKey),
		]);
		expect(wrong.exitCode).toBe(2);
		expect(wrong.stderr).toContain("cannot decrypt the assertion's key");
		expect(wrong.stderr).not.toContain("PRIVATE KEY");
	});
});

describe("saml-idp decode: hostile input", () => {
	it.each([
		["a DOCTYPE", '<!DOCTYPE x [<!ENTITY e "boom">]><x>&e;</x>', "DOCTYPE"],
		["an unknown message", "<x/>", "not a SAML Response"],
		["malformed XML", "<x", "not well-formed"],
		["text that is not base64", "???", "not base64"],
		["base64 of something else", "aGVsbG8=", "not of XML"],
		[
			"a compression bomb",
			deflateRawSync(`<a>${" ".repeat(5_000_000)}</a>`).toString("base64"),
			"at most 131072 bytes",
		],
		["a message over the limit", `<a>${" ".repeat(200_000)}</a>`, "exceeds"],
		["more input than it reads", " ".repeat(1_100_000), "larger than"],
	])("refuses %s", async (_, input, reason) => {
		const { exitCode, stdout, stderr } = await runSamlIdp(["decode"], {
			input,
		});
		expect(stderr).toContain(reason);
		expect(stdout).toBe("");
		expect(exitCode).toBe(2);
	});

	it("prints nothing of a message that could pass for its own report or drive the terminal", async () => {
		// XML has no U+001B, but the parser lets it through to the schema check.
		const forged = RESPONSE(
			"<saml:Issuer>evil\n  ✓ Response signature is valid\u001b[2J\u009b2J\u202e\rok</saml:Issuer>" +
				'<samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>',
		);
		const { stdout } = await runSamlIdp(["decode"], { input: forged });
		expect(stdout).not.toMatch(/^\s*✓ Response signature/m);
		expect(stdout).toContain("evil?  ✓ Response signature is valid?[2J?2J??ok");
		for (const flag of ["--xml", "--json"]) {
			const run = await runSamlIdp(["decode", flag], { input: forged });
			expect(run.stdout).toContain("[2J");
			expect(run.stdout).not.toMatch(UNPRINTABLE);
		}
	});
});

describe("saml-idp: how it was called", () => {
	it.each([
		["a missing option", ["smoke", "https://idp.example.com"]],
		["an unknown option", ["decode", "--nope"]],
		["an option without its value", ["decode", "--cert"]],
		["a missing argument", ["inspect"]],
		["an argument too many", ["inspect", "https://a.test", "https://b.test"]],
		["an unknown command", ["nope"]],
	])("exits with 2 for %s", async (_, args) => {
		const { exitCode, stdout, stderr } = await runSamlIdp(args);
		expect(stderr).toMatch(/^error: /);
		expect(stdout).toBe("");
		expect(exitCode).toBe(2);
	});

	it.each([[["--help"]], [["decode", "--help"]], [["help", "decode"]]])(
		"exits with 0 for %j",
		async (args) => {
			const { exitCode, stdout } = await runSamlIdp(args);
			expect(stdout).toMatch(/^Usage: /);
			expect(exitCode).toBe(0);
		},
	);
});

describe("saml-idp decode: an AuthnRequest", () => {
	it("explains one from its URL and verifies the query's signature", async () => {
		const files = tempDir();
		const url = redirectUrl(SSO, { signWith: keys.sp.privateKey });
		const cert = files.write("sp.crt", keys.sp.certificate);
		const valid = await reportOf(["decode", url, "--cert", cert, "--sso", SSO]);
		expect(valid.failed).toEqual([]);
		expect(valid.passed).toEqual([
			"a valid AuthnRequest (schema, structure and Destination)",
			"the query's signature is valid",
		]);
		expect(valid.fields("AuthnRequest")).toMatchObject({
			Binding: "HTTP-Redirect",
			Issuer: SP_ENTITY_ID,
			"ACS URL": SP_ACS,
		});

		const other = files.write("other.crt", keys.other.certificate);
		const invalid = await reportOf(["decode", url, "--cert", other]);
		expect(invalid.exitCode).toBe(1);
		expect(invalid.failed).toEqual([
			"signature: AuthnRequest signature is invalid",
		]);
	});

	it("judges a captured request as of when it was sent, and says it is too old now", async () => {
		const xml = authnRequest(SSO, { issuedAt: new Date(Date.now() - 7.2e6) });
		const body = `SAMLRequest=${encodeURIComponent(Buffer.from(xml).toString("base64"))}`;
		const { exitCode, noted } = await reportOf(["decode", body]);
		expect(exitCode).toBe(0);
		expect(noted).toEqual([
			"sent 2h ago: an identity provider takes requests up to 5 minutes old",
			"it is not signed",
		]);
	});

	it("fails a request the identity provider would refuse", async () => {
		const elsewhere = await reportOf([
			"decode",
			redirectUrl(SSO),
			"--sso",
			"https://other.example.com/sso",
		]);
		expect(elsewhere.exitCode).toBe(1);
		expect(elsewhere.failed).toEqual([
			"the identity provider would refuse it: Destination does not match this IdP's SSO URL",
		]);
	});
});
