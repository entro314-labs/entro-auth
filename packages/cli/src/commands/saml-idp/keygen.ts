import { generateKeyPair, X509Certificate } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { selfSignedCertificate } from "@entro-auth/saml-idp/tools";
import * as z from "zod";
import { inputError, reasonOf } from "./input";
import { createReport } from "./report";
import { reportCertificate } from "./saml";

const optionsSchema = z.object({
	certOut: z.string(),
	keyOut: z.string().optional(),
	printKey: z.boolean().default(false),
	cn: z.string(),
	days: z.string(),
	bits: z.string(),
	force: z.boolean().default(false),
});

interface NewFile {
	file: string;
	content: string;
	mode: number;
}

/**
 * Writes all the files or none. Each is always a new one: a file that was there would keep its
 * own permissions, and a link would send the key somewhere else. To replace files, the new ones
 * are complete before the first old one goes.
 */
async function writeFiles(files: NewFile[], replace: boolean): Promise<void> {
	const created: string[] = [];
	const suffix = replace ? `.${crypto.randomUUID()}.tmp` : "";
	let current = "";
	try {
		for (const { file, content, mode } of files) {
			current = file;
			await writeFile(file + suffix, content, { mode, flag: "wx" });
			created.push(file + suffix);
		}
		if (!replace) return;
		for (const { file } of files) {
			current = file;
			await rename(file + suffix, file);
		}
	} catch (e) {
		for (const file of created) await rm(file, { force: true });
		throw inputError(
			e instanceof Error && "code" in e && e.code === "EEXIST"
				? `${current} exists: pass --force to replace it`
				: `cannot write ${current}: ${reasonOf(e)}`,
		);
	}
}

/** Makes an RSA signing key and a self-signed certificate for an identity provider. */
export async function keygen(rawOptions: unknown) {
	const options = optionsSchema.parse(rawOptions);
	const { certOut, keyOut, printKey } = options;
	if ((keyOut === undefined) !== printKey)
		throw inputError(
			"say where the private key goes: --key-out <file>, or --print-key for standard output",
		);
	if (keyOut && path.resolve(keyOut) === path.resolve(certOut))
		throw inputError("--key-out and --cert-out are the same file");
	const days = Number(options.days);
	if (!Number.isInteger(days) || days < 1 || days > 3650)
		throw inputError("--days must be a whole number from 1 to 3650");
	const bits = Number(options.bits);
	if (![2048, 3072, 4096].includes(bits))
		throw inputError("--bits must be 2048, 3072 or 4096");
	if (!options.cn.trim()) throw inputError("--cn must not be empty");

	const { privateKey } = await promisify(generateKeyPair)("rsa", {
		modulusLength: bits,
	});
	const certificate = selfSignedCertificate(privateKey, {
		commonName: options.cn,
		days,
	});
	const parsed = new X509Certificate(certificate);
	if (!parsed.verify(parsed.publicKey) || !parsed.checkPrivateKey(privateKey))
		throw new Error("the new certificate does not match its key");
	const key = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

	await writeFiles(
		[
			{ file: certOut, content: certificate, mode: 0o644 },
			...(keyOut ? [{ file: keyOut, content: key, mode: 0o600 }] : []),
		],
		options.force,
	);
	const report = createReport();
	reportCertificate(report, "Certificate", certificate);
	report.section("Files", {
		Certificate: `${certOut} (public: give it to your service providers)`,
		"Private key": keyOut
			? `${keyOut} (readable by you only)`
			: "printed on standard output",
	});
	report.info(
		"set them as signing.certificate and signing.privateKey of the samlIdp plugin",
	);
	if (keyOut)
		report.info(`delete ${keyOut} once the key is in your secret store`);
	Object.assign(report.data, { certificate, certOut, keyOut });
	return printKey ? { report, output: key.trimEnd() } : { report };
}
