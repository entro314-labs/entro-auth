import { createPrivateKey } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { selfSignedCertificate } from "@entro-auth/saml-idp/tools";
import { describe, expect, it, onTestFinished } from "vitest";
import {
	keys,
	reportOf,
	runSamlIdp,
	SP_ACS,
	SP_ENTITY_ID,
} from "./saml-idp-utils";

const SECRET = "test-secret-that-is-at-least-32-characters-long";
const ENTITY_ID = "https://auth.example.com/api/auth/saml2/idp";
const sp = { id: "app", entityId: SP_ENTITY_ID, acsUrls: [SP_ACS] };

/** A project inside the workspace, where its `auth.ts` finds the packages it imports. */
function createProject(authFile: string | undefined) {
	const cache = path.join(process.cwd(), "node_modules", ".cache");
	fs.mkdirSync(cache, { recursive: true });
	const cwd = fs.mkdtempSync(path.join(cache, "check-config-"));
	onTestFinished(() => fs.rmSync(cwd, { recursive: true, force: true }));
	if (authFile !== undefined)
		fs.writeFileSync(path.join(cwd, "auth.ts"), authFile);
	return cwd;
}

/** A project whose identity provider has these options, which JSON can say, over valid ones. */
const projectWith = (
	saml: object = {},
	{ auth = {} }: { auth?: object } = {},
) =>
	createProject(`import { samlIdp } from "@entro-auth/saml-idp";
import { entroAuth } from "entro-auth";

export const auth = entroAuth({
	baseURL: "https://auth.example.com",
	secret: "${SECRET}",
	...${JSON.stringify(auth)},
	plugins: [
		samlIdp(${JSON.stringify({
			entityId: ENTITY_ID,
			loginPage: "/sign-in",
			signing: keys.idp,
			serviceProviders: [sp],
			...saml,
		})}),
	],
});
`);

const check = (cwd: string, ...args: string[]) => [
	"check-config",
	"--cwd",
	cwd,
	...args,
];

/** Like `reportOf`; the application's own log may be on standard error. */
async function configReport(cwd: string) {
	const run = await runSamlIdp(check(cwd, "--json"));
	const report: {
		sections: { title: string; fields: Record<string, string | string[]> }[];
		checks: { status: string; message: string }[];
	} = JSON.parse(run.stdout);
	const messages = (status: string) =>
		report.checks.filter((c) => c.status === status).map((c) => c.message);
	return {
		exitCode: run.exitCode,
		passed: messages("pass"),
		warned: messages("warn"),
		failed: messages("fail"),
		noted: messages("info"),
		fields: (title: string) =>
			report.sections.find((section) => section.title === title)?.fields,
	};
}

describe("saml-idp check-config", () => {
	it("passes a valid configuration and says what it does", async () => {
		const cwd = projectWith({
			serviceProviders: [
				{
					...sp,
					nameIdFormat: "persistent",
					allowIdpInitiated: true,
					requestSignatures: "require",
					spCertificates: keys.sp.certificate,
					encryption: { certificate: keys.other.certificate },
					attributes: { mail: "email", plan: { value: "fixed-value" } },
				},
			],
		});
		const result = await reportOf(check(cwd));
		expect(result.failed).toEqual([]);
		expect(result.exitCode).toBe(0);
		expect(result.passed).toEqual([
			"samlIdp() accepts its options",
			"Signing certificate: valid for 364 more days",
			"app: request certificate 1: valid for 364 more days",
			"app: encryption certificate: valid for 364 more days",
		]);
		expect(result.fields("Identity provider")).toMatchObject({
			"Entity ID": ENTITY_ID,
			"Base URL": "https://auth.example.com/api/auth",
			"Login page": "/sign-in",
			Signs: "the Response and the Assertion, with rsa-sha256/sha256",
			"Unverified emails": "refused",
		});
		expect(result.fields("Service provider app")).toMatchObject({
			"Entity ID": SP_ENTITY_ID,
			"ACS URLs": [SP_ACS],
			"NameID format": "persistent",
			"Signed requests": "require",
			Encryption: expect.stringContaining("aes256-gcm"),
			"Started from the identity provider": "allowed",
			Attributes: ["mail = email", "plan = a fixed value"],
		});
		expect(result.fields("Signing certificate")?.Subject).toEqual([
			"CN=test-idp",
		]);
	});

	it("prints no key and no secret, as text or as JSON", async () => {
		const cwd = projectWith({
			identifierSecret: "identifier-secret-of-at-least-32-characters",
			serviceProviders: [
				{ ...sp, attributes: { plan: { value: "fixed-value" } } },
			],
		});
		for (const args of [check(cwd), check(cwd, "--json")]) {
			const run = await runSamlIdp(args);
			const output = run.stdout + run.stderr;
			expect(output).toContain(ENTITY_ID);
			expect(output).not.toContain("PRIVATE KEY");
			expect(output).not.toContain(
				keys.idp.privateKey.split("\n")[1] ?? "missing",
			);
			expect(output).not.toContain(SECRET);
			expect(output).not.toContain("identifier-secret");
			expect(output).not.toContain("fixed-value");
		}
	});

	it("lists every problem of refused options, and exits with 1", async () => {
		const refused = await reportOf(
			check(
				projectWith({
					loginPage: "//evil.example",
					serviceProviders: [{ ...sp, acsUrls: [] }],
				}),
			),
		);
		expect(refused.exitCode).toBe(1);
		expect(refused.passed).toEqual([]);
		expect(refused.failed).toEqual([
			expect.stringMatching(/^loginPage: /),
			expect.stringMatching(/^serviceProviders\.0\.acsUrls: /),
		]);

		const mismatch = await reportOf(
			check(
				projectWith({
					signing: {
						privateKey: keys.idp.privateKey,
						certificate: keys.sp.certificate,
					},
				}),
			),
		);
		expect(mismatch.exitCode).toBe(1);
		expect(mismatch.failed).toEqual([
			"signing.certificate: does not match signing.privateKey",
		]);
	});

	it("reports what the plugin refuses only once Entro Auth starts", async () => {
		const { exitCode, failed } = await configReport(
			projectWith({
				registry: { enabled: true, permissions: true },
				tenants: { enabled: true },
			}),
		);
		expect(exitCode).toBe(1);
		expect(failed).toEqual([
			expect.stringContaining("requires Entro Auth's organization plugin"),
		]);
	});

	it("warns of what the plugin warns of, and of loose policies", async () => {
		const { exitCode, warned, fields } = await configReport(
			projectWith(
				{
					accountPolicy: { requireEmailVerified: false },
					assertionLifetimeSeconds: 600,
				},
				{ auth: { baseURL: "" } },
			),
		);
		expect(exitCode).toBe(0);
		expect(warned.join("\n")).toMatch(/assertionLifetimeSeconds is 600/);
		expect(warned.join("\n")).toMatch(/no baseURL: .* Host header/);
		expect(warned.join("\n")).toMatch(/unverified email addresses/);
		expect(fields("Identity provider")?.["Base URL"]).toMatch(/Host header/);
	});

	it("fails on a certificate that has expired", async () => {
		const certificate = selfSignedCertificate(
			createPrivateKey(keys.idp.privateKey),
			{ commonName: "old", days: 10, now: new Date("2020-01-01") },
		);
		const { exitCode, failed } = await configReport(
			projectWith({
				signing: { privateKey: keys.idp.privateKey, certificate },
			}),
		);
		expect(exitCode).toBe(1);
		expect(failed).toEqual([
			expect.stringMatching(/^Signing certificate: expired \d+ days ago$/),
		]);
	});

	it("describes a managed key without looking for one", async () => {
		const { exitCode, fields, failed } = await configReport(
			projectWith({
				signing: { managed: true },
				registry: { enabled: true, permissions: true },
			}),
		);
		expect(failed).toEqual([]);
		expect(exitCode).toBe(0);
		expect(fields("Identity provider")?.["Signing key"]).toContain("managed");
		expect(fields("Signing certificate")).toBeUndefined();
	});

	it("never connects to the database, and ends although the application keeps running", async () => {
		const cwd = createProject(`import { samlIdp } from "@entro-auth/saml-idp";
import { entroAuth } from "entro-auth";

setInterval(() => {}, 1000);
export default entroAuth({
	baseURL: "https://auth.example.com",
	secret: "${SECRET}",
	database: { connect: async () => { console.error("CONNECTED"); throw new Error("no"); } },
	plugins: [samlIdp(${JSON.stringify({ entityId: ENTITY_ID, loginPage: "/sign-in", signing: keys.idp, serviceProviders: [sp] })})],
});
`);
		const run = await runSamlIdp(check(cwd, "--config", "auth.ts"));
		expect(run.stdout).toContain("samlIdp() accepts its options");
		expect(run.stdout + run.stderr).not.toContain("CONNECTED");
		expect(run.exitCode).toBe(0);
	});
});

describe("saml-idp check-config: what it cannot check", () => {
	it.each([
		["no configuration", undefined, "no Entro Auth configuration found"],
		[
			"no samlIdp plugin",
			`import { entroAuth } from "entro-auth";
export const auth = entroAuth({ secret: "${SECRET}", baseURL: "https://auth.example.com" });`,
			"has no samlIdp() plugin",
		],
		[
			"a configuration that throws",
			`throw new Error("SAML_IDP_PRIVATE_KEY is required");`,
			"SAML_IDP_PRIVATE_KEY is required",
		],
		[
			"a plugin that cannot be described",
			`import { entroAuth } from "entro-auth";
export const auth = entroAuth({ secret: "${SECRET}", baseURL: "https://auth.example.com", plugins: [{ id: "saml-idp" }] });`,
			"too old to be checked",
		],
	])("exits with 2 for %s", async (_, authFile, message) => {
		const run = await runSamlIdp(check(createProject(authFile)));
		expect(run.stderr).toContain(message);
		expect(run.stdout).toBe("");
		expect(run.exitCode).toBe(2);
	});
});
