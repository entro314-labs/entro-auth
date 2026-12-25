import { spawnSync } from "node:child_process";
import { createPrivateKey, X509Certificate } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runSamlIdp, startIdp, tempDir } from "./saml-idp-utils";

const PRIVATE_KEY = /-----BEGIN PRIVATE KEY-----/;
const modeOf = (file: string) => fs.statSync(file).mode & 0o777;

function files() {
	const { dir, write } = tempDir();
	const cert = path.join(dir, "idp.crt");
	const key = path.join(dir, "idp.key");
	return {
		dir,
		write,
		cert,
		key,
		args: ["--cert-out", cert, "--key-out", key],
	};
}

const keygen = (...args: string[]) =>
	runSamlIdp(["keygen", "--bits", "2048", ...args]);

describe("saml-idp keygen", () => {
	it("writes a key only its owner can read, and a certificate the plugin accepts", async () => {
		const { cert, key, args } = files();
		const run = await keygen(...args, "--cn", "My IdP", "--days", "365");
		expect(run.exitCode).toBe(0);
		expect(run.stdout + run.stderr).not.toMatch(PRIVATE_KEY);
		if (process.platform !== "win32") expect(modeOf(key)).toBe(0o600);

		const signing = {
			privateKey: fs.readFileSync(key, "utf8"),
			certificate: fs.readFileSync(cert, "utf8"),
		};
		const certificate = new X509Certificate(signing.certificate);
		expect(certificate.subject).toBe("CN=My IdP");
		expect(
			certificate.checkPrivateKey(createPrivateKey(signing.privateKey)),
		).toBe(true);
		const days = (Date.parse(certificate.validTo) - Date.now()) / 86_400_000;
		expect(Math.round(days)).toBe(365);
		const idp = await startIdp({ saml: { signing } });
		expect((await idp.signIn()).xml).toContain("status:Success");
	});

	it("makes a certificate OpenSSL can read", async ({ skip }) => {
		const { cert, args } = files();
		expect((await keygen(...args)).exitCode).toBe(0);
		const openssl = spawnSync(
			"openssl",
			["x509", "-in", cert, "-noout", "-text"],
			{ encoding: "utf8" },
		);
		if (openssl.error) skip("no openssl here");
		expect(openssl.stdout).toContain("Version: 3");
		expect(openssl.stdout).toContain("sha256WithRSAEncryption");
		expect(openssl.stdout).toContain("CA:FALSE");
	});

	it("prints the key only when asked to, alone on standard output", async () => {
		const { dir, cert } = files();
		const run = await keygen("--cert-out", cert, "--print-key");
		expect(run.exitCode).toBe(0);
		expect(run.stdout).toMatch(
			/^-----BEGIN PRIVATE KEY-----\n[A-Za-z0-9+/=\n]+\n-----END PRIVATE KEY-----\n$/,
		);
		expect(run.stderr).toContain("printed on standard output");
		expect(run.stderr).not.toMatch(PRIVATE_KEY);
		expect(fs.readdirSync(dir)).toEqual(["idp.crt"]);
	});

	it("writes nothing until told where the private key goes", async () => {
		const { dir, cert, args } = files();
		for (const wrong of [
			["--cert-out", cert],
			[...args, "--print-key"],
			["--cert-out", cert, "--key-out", cert, "--force"],
		]) {
			const run = await keygen(...wrong);
			expect(run.exitCode).toBe(2);
			expect(run.stdout).toBe("");
		}
		expect(fs.readdirSync(dir)).toEqual([]);
	});

	it("leaves files that exist alone, and nothing behind when it could not write both", async () => {
		const { dir, write, key, args } = files();
		write("idp.key", "mine");
		const run = await keygen(...args);
		expect(run.exitCode).toBe(2);
		expect(run.stderr).toContain("idp.key exists: pass --force");
		expect(fs.readFileSync(key, "utf8")).toBe("mine");
		expect(fs.readdirSync(dir)).toEqual(["idp.key"]);

		// --force must not lose the old key when the certificate cannot be written.
		const cert = path.join(dir, "missing", "idp.crt");
		const forced = await keygen(
			"--cert-out",
			cert,
			"--key-out",
			key,
			"--force",
		);
		expect(forced.exitCode).toBe(2);
		expect(forced.stderr).toContain("cannot write");
		expect(fs.readFileSync(key, "utf8")).toBe("mine");
		expect(fs.readdirSync(dir)).toEqual(["idp.key"]);
	});

	it.skipIf(process.platform === "win32")(
		"with --force, replaces a readable file or a link instead of writing into it",
		async () => {
			const { dir, write, key, args } = files();
			const target = write("target", "untouched");
			fs.symlinkSync(target, key);
			expect((await keygen(...args, "--force")).exitCode).toBe(0);
			expect(fs.readFileSync(target, "utf8")).toBe("untouched");
			expect(fs.lstatSync(key).isFile()).toBe(true);

			fs.chmodSync(key, 0o644);
			expect((await keygen(...args, "--force")).exitCode).toBe(0);
			expect(modeOf(key)).toBe(0o600);
			expect(fs.readdirSync(dir).sort()).toEqual([
				"idp.crt",
				"idp.key",
				"target",
			]);
		},
	);

	it.each([
		["--days", "0"],
		["--days", "4000"],
		["--bits", "1024"],
		["--cn", " "],
	])("refuses %s %s", async (option, value) => {
		const { dir, args } = files();
		const run = await keygen(...args, option, value);
		expect(run.exitCode).toBe(2);
		expect(run.stderr).toContain(option);
		expect(fs.readdirSync(dir)).toEqual([]);
	});
});
