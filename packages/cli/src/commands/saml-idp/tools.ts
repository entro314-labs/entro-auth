import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cliVersion } from "../../version";
import { inputError, project, reasonOf } from "./input";

/**
 * What the commands use of `@entro-auth/saml-idp`, an optional peer dependency. This is the only
 * module that loads it, and only a command that runs loads this one. When the package is missing
 * or does not fit, importing this module fails with an input error that says what to install.
 */

const PACKAGE = "@entro-auth/saml-idp";

const installError = (problem: string, spec: string) =>
	inputError(
		[
			problem,
			"In a project, add it and run the command there:",
			`  npm install ${spec}   (or pnpm add, yarn add, bun add)`,
			"Anywhere else, have npx fetch both packages:",
			`  npx -p @entro-auth/cli@latest -p ${PACKAGE}@latest entro-auth saml-idp ...`,
		].join("\n"),
	);

/** All packages are released together, and what `/tools` exports may change in any release. */
function misfit(): never {
	throw installError(
		`the installed ${PACKAGE} does not fit this CLI: the saml-idp commands need version ${cliVersion} of it.`,
		`${PACKAGE}@${cliVersion}`,
	);
}

/**
 * Finds the package next to the CLI, else in the project the command is about: npx installs the
 * CLI in a folder of its own, from where a project's packages are not found.
 */
function locate(): string {
	for (const from of [
		import.meta.url,
		path.join(path.resolve(project.dir), "package.json"),
	]) {
		try {
			return createRequire(from).resolve(`${PACKAGE}/tools`);
		} catch (e) {
			const code = e instanceof Error && "code" in e ? e.code : undefined;
			// Installed, but from before it had this entry.
			if (code === "ERR_PACKAGE_PATH_NOT_EXPORTED") misfit();
			if (code !== "MODULE_NOT_FOUND") throw e;
		}
	}
	throw installError(
		`the saml-idp commands need the package ${PACKAGE}, which is not installed.`,
		PACKAGE,
	);
}

type Tools = typeof import("@entro-auth/saml-idp/tools");

const { href } = pathToFileURL(locate());
const tools: Partial<Tools> = await import(href).catch((e: unknown) => {
	throw inputError(`cannot load ${PACKAGE}: ${reasonOf(e)}`);
});

export const {
	decodeAuthnRequest = misfit(),
	defaultSchemaValidator = misfit(),
	describeSamlIdp = misfit(),
	escapeXml = misfit(),
	fetchMetadata = misfit(),
	isElement = misfit(),
	isSamlIdpConfigError = misfit(),
	isSpMetadataError = misfit(),
	logSafe = misfit(),
	MAX_METADATA_BYTES = misfit(),
	newSamlId = misfit(),
	parseAuthnRequest = misfit(),
	parseRedirectQuery = misfit(),
	parseXmlStrict = misfit(),
	precheckXml = misfit(),
	readLimited = misfit(),
	redirectBindingUrl = misfit(),
	selfSignedCertificate = misfit(),
	serviceProviderFromMetadata = misfit(),
	signElement = misfit(),
	verifyEnvelopedSignature = misfit(),
	verifyMessageSignature = misfit(),
} = tools;
