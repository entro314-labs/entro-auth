import { describe, expect, it } from "vitest";
import {
	keys,
	reportOf,
	runSamlIdp,
	serve,
	SP_ACS,
	SP_ENTITY_ID,
	startIdp,
} from "./saml-idp-utils";

const smoke = (url: string, sp = SP_ENTITY_ID, acs = SP_ACS) =>
	reportOf(["smoke", url, "--sp", sp, "--acs", acs, "--allow-private"]);

describe("saml-idp smoke", () => {
	it("passes every check against a running identity provider", async () => {
		const idp = await startIdp();
		const result = await smoke(idp.url);
		expect(result.failed).toEqual([]);
		expect(result.exitCode).toBe(0);
		expect(result.passed).toHaveLength(17);
		// What --help says it sends.
		expect(idp.requests.length).toBeGreaterThan(15);
		expect(idp.requests.length).toBeLessThan(25);
		for (const request of idp.requests)
			expect(request).toMatch(
				/^(GET|POST) \/api\/auth\/saml2\/idp\/(metadata|sso|resume)\b/,
			);
	});

	it("stops when the service provider cannot be played", async () => {
		const idp = await startIdp();
		const stranger = await smoke(idp.url, "https://unregistered.example.com");
		expect(stranger.exitCode).toBe(1);
		expect(stranger.failed).toEqual([
			expect.stringContaining(
				"https://unregistered.example.com is not a service provider there",
			),
		]);
		const elsewhere = await smoke(
			idp.url,
			SP_ENTITY_ID,
			"https://sp.example.com/other",
		);
		expect(elsewhere.failed).toEqual([
			expect.stringContaining("not one of its ACS URLs"),
		]);
		const signing = await startIdp({
			serviceProvider: {
				requestSignatures: "require",
				spCertificates: keys.sp.certificate,
			},
		});
		expect((await smoke(signing.url)).failed).toEqual([
			expect.stringContaining("must sign its requests"),
		]);
	});

	it("fails a server that lets through what it should refuse", async () => {
		const idp = await startIdp();
		const metadata = await (
			await fetch(`${idp.base}/saml2/idp/metadata`)
		).text();
		let own = "";
		// Publishes the same metadata for itself, and sends everything on to a login page.
		own = await serve((req, res) => {
			if (req.url?.endsWith("/metadata"))
				res.end(metadata.replaceAll(idp.url, own));
			else res.writeHead(302, { location: "/login" }).end();
		});
		const { exitCode, failed, passed } = await smoke(own);
		expect(exitCode).toBe(1);
		expect(passed).toEqual([
			"a valid request is sent on to the login page",
			"a RelayState of 200 bytes is accepted",
		]);
		expect(failed).toContain(
			"a request sent twice is refused the second time: expected HTTP 400 DUPLICATE_REQUEST_ID, got HTTP 302",
		);
		expect(failed).toHaveLength(15);
	});

	it("sends nothing to a private address without the flag, nor to a host the metadata names", async () => {
		const idp = await startIdp();
		const args = ["--sp", SP_ENTITY_ID, "--acs", SP_ACS];
		const refused = await runSamlIdp(["smoke", idp.url, ...args]);
		expect(refused.exitCode).toBe(2);
		expect(refused.stderr).toContain("--allow-private");
		expect(idp.requests).toEqual([]);

		const metadata = await (
			await fetch(`${idp.base}/saml2/idp/metadata`)
		).text();
		const before = idp.requests.length;
		const lure = await serve((_req, res) => {
			res.end(metadata);
		});
		const redirected = await runSamlIdp([
			"smoke",
			lure,
			...args,
			"--allow-private",
		]);
		expect(redirected.exitCode).toBe(2);
		expect(redirected.stderr).toContain("names an SSO URL on another host");
		expect(idp.requests).toHaveLength(before);
	});

	it("says in its help what it sends", async () => {
		const { stdout } = await runSamlIdp(["smoke", "--help"]);
		expect(stdout).toContain("What it sends: about 20 requests");
		expect(stdout).toContain("Run it only against a server you operate");
	});
});
