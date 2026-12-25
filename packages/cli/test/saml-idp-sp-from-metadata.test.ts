import { describe, expect, it } from "vitest";
import {
	keys,
	runSamlIdp,
	serve,
	SP_ACS,
	SP_ENTITY_ID,
	startIdp,
	tempDir,
	UNPRINTABLE,
} from "./saml-idp-utils";

const certificate = keys.sp.certificate.replace(/-----[^-]+-----|\s/g, "");
const keyDescriptor = (use: string) =>
	`<md:KeyDescriptor use="${use}"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${certificate}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>`;
const NS =
	'xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#"';
const entity = (entityId = SP_ENTITY_ID, keysXml = keyDescriptor("signing")) =>
	`<md:EntityDescriptor ${NS} entityID="${entityId}"><md:SPSSODescriptor AuthnRequestsSigned="true" protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">${keysXml}<md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${SP_ACS}" index="0"/></md:SPSSODescriptor></md:EntityDescriptor>`;

const run = (args: string[], input?: string) =>
	runSamlIdp(["sp-from-metadata", ...args], { input });

describe("saml-idp sp-from-metadata", () => {
	it("prints an entry the plugin accepts, alone on standard output, from a file or stdin", async () => {
		const file = tempDir().write("sp.xml", entity());
		for (const { args, input } of [
			{ args: [file] },
			{ args: ["-"], input: entity() },
		]) {
			const { exitCode, stdout, stderr } = await run(
				[...args, "--id", "my-sp"],
				input,
			);
			expect(exitCode).toBe(0);
			const entry = JSON.parse(stdout);
			expect(entry).toEqual({
				id: "my-sp",
				entityId: SP_ENTITY_ID,
				acsUrls: [SP_ACS],
				requestSignatures: "require",
				spCertificates: [expect.stringContaining("BEGIN CERTIFICATE")],
			});
			expect(stderr).toContain(SP_ACS);
			expect(stderr).toContain("review the entry");
			await startIdp({ serviceProvider: entry });
		}
	});

	it("turns encryption on when the metadata has a certificate for it, and says so", async () => {
		const { stdout, stderr } = await run(
			["--id", "my-sp"],
			entity(SP_ENTITY_ID, keyDescriptor("encryption")),
		);
		expect(JSON.parse(stdout).encryption.certificate).toContain(
			"BEGIN CERTIFICATE",
		);
		expect(stderr).toContain("remove `encryption`");
	});

	it("takes one service provider out of several with --entity-id", async () => {
		const several = `<md:EntitiesDescriptor ${NS}>${entity("https://one.example.com")}${entity("https://two.example.com")}</md:EntitiesDescriptor>`;
		const unsaid = await run(["--id", "two"], several);
		expect(unsaid.exitCode).toBe(2);
		expect(unsaid.stderr).toContain("2 entities");
		const { stdout } = await run(
			["--id", "two", "--entity-id", "https://two.example.com"],
			several,
		);
		expect(JSON.parse(stdout).entityId).toBe("https://two.example.com");
	});

	it("fetches a URL, a private one only with --allow-private, and never through a redirect", async () => {
		const seen: string[] = [];
		const url = await serve((req, res) => {
			seen.push(req.url ?? "");
			if (req.url === "/moved") res.writeHead(302, { location: "/sp" }).end();
			else res.end(entity());
		});
		const refused = await run([`${url}/sp`, "--id", "my-sp"]);
		expect(refused.exitCode).toBe(2);
		expect(refused.stderr).toContain("--allow-private");
		expect(seen).toEqual([]);

		const allowed = ["--id", "my-sp", "--allow-private"];
		const moved = await run([`${url}/moved`, ...allowed]);
		expect(moved.exitCode).toBe(2);
		expect(moved.stderr).toContain("HTTP 302 redirect (not followed)");
		const fetched = await run([`${url}/sp`, ...allowed]);
		expect(JSON.parse(fetched.stdout).entityId).toBe(SP_ENTITY_ID);
		expect(seen).toEqual(["/moved", "/sp"]);
	});

	it.each([
		["a DOCTYPE", `<!DOCTYPE x>${entity()}`, "DOCTYPE is not allowed"],
		["something else", "<a/>", "not schema-valid"],
	])("refuses %s, and prints no entry", async (_, xml, reason) => {
		const { exitCode, stdout, stderr } = await run(["--id", "my-sp"], xml);
		expect(exitCode).toBe(2);
		expect(stdout).toBe("");
		expect(stderr).toContain(reason);
	});

	it("prints an entry that cannot drive the terminal, and reads back as it was", async () => {
		const entityId = "https://sp.example.com/\u009b2J\u202e";
		const { stdout, stderr } = await run(["--id", "my-sp"], entity(entityId));
		expect(stdout + stderr).not.toMatch(UNPRINTABLE);
		expect(JSON.parse(stdout).entityId).toBe(entityId);
	});

	it("refuses an --id the plugin would refuse", async () => {
		const { exitCode, stderr } = await run(["--id", "my sp"], entity());
		expect(exitCode).toBe(2);
		expect(stderr).toContain("--id");
	});
});
