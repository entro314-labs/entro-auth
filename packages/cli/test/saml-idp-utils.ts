import { spawn } from "node:child_process";
import { generateKeyPairSync, sign } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import { createServer } from "node:http";
import type { RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { deflateRawSync } from "node:zlib";
import { samlIdp } from "@entro-auth/saml-idp";
import type { SamlIdpOptions } from "@entro-auth/saml-idp";
import { selfSignedCertificate } from "@entro-auth/saml-idp/tools";
import Database from "better-sqlite3";
import { entroAuth } from "entro-auth";
import { getMigrations } from "entro-auth/db/migration";
import { toNodeHandler } from "entro-auth/node";
import { expect, onTestFinished } from "vitest";
import { cliPath } from "./utils";

export const SP_ENTITY_ID = "https://sp.example.com/metadata";
export const SP_ACS = "https://sp.example.com/acs";

/** What a terminal acts on instead of showing: control characters, and those that turn text. */
export const UNPRINTABLE =
	// oxlint-disable-next-line no-control-regex -- matching control characters is the point
	/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;

/** Runs `entro-auth saml-idp ...` and waits for it, whatever its exit code. */
export async function runSamlIdp(
	args: string[],
	{ input = "", cwd }: { input?: string; cwd?: string } = {},
) {
	const child = spawn(process.execPath, [cliPath, "saml-idp", ...args], {
		cwd,
	});
	onTestFinished(() => {
		child.kill();
	});
	let stdout = "";
	let stderr = "";
	child.stdout.on("data", (chunk) => {
		stdout += chunk;
	});
	child.stderr.on("data", (chunk) => {
		stderr += chunk;
	});
	// A command that refuses early does not read all of it.
	child.stdin.on("error", () => {});
	child.stdin.end(input);
	const [exitCode] = await once(child, "close");
	return { exitCode, stdout, stderr };
}

interface JsonReport {
	ok: boolean;
	sections: { title: string; fields: Record<string, string | string[]> }[];
	checks: { status: "pass" | "warn" | "fail" | "info"; message: string }[];
	data: Record<string, unknown>;
}

/** Runs a command with `--json` and sorts its checks by status. */
export async function reportOf(args: string[], options?: { input?: string }) {
	const run = await runSamlIdp([...args, "--json"], options);
	expect(run.stderr).toBe("");
	const report: JsonReport = JSON.parse(run.stdout);
	const messages = (status: JsonReport["checks"][number]["status"]) =>
		report.checks
			.filter((check) => check.status === status)
			.map((check) => check.message);
	return {
		exitCode: run.exitCode,
		report,
		passed: messages("pass"),
		warned: messages("warn"),
		failed: messages("fail"),
		noted: messages("info"),
		fields: (title: string) =>
			report.sections.find((section) => section.title === title)?.fields,
	};
}

export function tempDir() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "entro-saml-idp-"));
	onTestFinished(() => fs.rmSync(dir, { recursive: true, force: true }));
	return {
		dir,
		write(name: string, content: string) {
			const file = path.join(dir, name);
			fs.writeFileSync(file, content);
			return file;
		},
	};
}

function keyPair(commonName: string) {
	const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
	return {
		privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
		certificate: selfSignedCertificate(privateKey, { commonName, days: 365 }),
	};
}

export const keys = {
	idp: keyPair("test-idp"),
	sp: keyPair("test-sp"),
	other: keyPair("someone-else"),
};

/** Serves requests on 127.0.0.1 until the test ends. */
export async function serve(listener: RequestListener): Promise<string> {
	const server = createServer(listener);
	onTestFinished(() => {
		server.close();
		server.closeAllConnections();
	});
	await once(server.listen(0, "127.0.0.1"), "listening");
	const { port } = server.address() as AddressInfo;
	return `http://127.0.0.1:${port}`;
}

type ServiceProvider = SamlIdpOptions["serviceProviders"][number];

/** A running identity provider with one service provider and one signed-in user. */
export async function startIdp({
	serviceProvider,
	saml,
}: {
	serviceProvider?: Partial<ServiceProvider>;
	saml?: Partial<SamlIdpOptions>;
} = {}) {
	let handler: RequestListener | undefined;
	const requests: string[] = [];
	const url = await serve((req, res) => {
		requests.push(`${req.method} ${req.url}`);
		handler?.(req, res);
	});
	const base = `${url}/api/auth`;
	const database = new Database(":memory:");
	onTestFinished(() => {
		database.close();
	});
	const auth = entroAuth({
		baseURL: url,
		secret: "test-secret-that-is-at-least-32-characters-long",
		database,
		emailAndPassword: { enabled: true },
		plugins: [
			samlIdp({
				entityId: `${base}/saml2/idp`,
				loginPage: "/sign-in",
				signing: keys.idp,
				accountPolicy: { requireEmailVerified: false },
				serviceProviders: [
					{
						id: "test-sp",
						entityId: SP_ENTITY_ID,
						acsUrls: [SP_ACS],
						attributes: { displayName: "name" },
						...serviceProvider,
					},
				],
				...saml,
			}),
		],
	});
	await (await getMigrations((await auth.$context).options)).runMigrations();
	handler = toNodeHandler(auth);
	const sso = `${base}/saml2/idp/sso`;

	/** Signs a user in at the service provider and returns the Response sent to it. */
	async function signIn(user: { name?: string } = {}) {
		const signUp = await auth.handler(
			new Request(`${base}/sign-up/email`, {
				method: "POST",
				headers: { "content-type": "application/json", origin: url },
				body: JSON.stringify({
					email: "alice@example.com",
					password: "correct-horse-battery",
					name: "Alice Example",
					...user,
				}),
			}),
		);
		expect(signUp.status).toBe(200);
		const answer = await auth.handler(
			new Request(redirectUrl(sso), {
				headers: {
					cookie: signUp.headers
						.getSetCookie()
						.map((cookie) => cookie.split(";")[0])
						.join("; "),
				},
			}),
		);
		const base64 = /name="SAMLResponse" value="([^"]+)"/.exec(
			await answer.text(),
		)?.[1];
		if (!base64) throw new Error(`no SAMLResponse (${answer.status})`);
		return { base64, xml: Buffer.from(base64, "base64").toString("utf8") };
	}
	return { url, base, sso, requests, signIn };
}

/** An AuthnRequest of the test service provider. */
export function authnRequest(
	sso: string,
	{ id = `_${crypto.randomUUID()}`, issuedAt = new Date() } = {},
): string {
	return (
		`<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"` +
		` ID="${id}" Version="2.0" IssueInstant="${issuedAt.toISOString()}" Destination="${sso}" AssertionConsumerServiceURL="${SP_ACS}">` +
		`<saml:Issuer>${SP_ENTITY_ID}</saml:Issuer></samlp:AuthnRequest>`
	);
}

/** The HTTP-Redirect URL that carries `xml`; signed when a key is given. */
export function redirectUrl(
	sso: string,
	{
		xml = authnRequest(sso),
		signWith,
	}: { xml?: string; signWith?: string } = {},
): string {
	let query = `SAMLRequest=${encodeURIComponent(deflateRawSync(xml).toString("base64"))}`;
	if (signWith) {
		query += `&SigAlg=${encodeURIComponent("http://www.w3.org/2001/04/xmldsig-more#rsa-sha256")}`;
		query += `&Signature=${encodeURIComponent(sign("sha256", Buffer.from(query), signWith).toString("base64"))}`;
	}
	return `${sso}?${query}`;
}
