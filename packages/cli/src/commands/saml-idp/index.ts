import chalk from "chalk";
import { Command } from "commander";
import type { Report } from "./report";

/** What a command hands back to be printed. */
interface Result {
	report: Report;
	/** Printed after the report. */
	appendix?: string;
	/** What the command is for, alone on standard output; the report then goes to standard error. */
	output?: string;
}

/**
 * Prints a command's result. Exit codes: 0 when every check passed, 1 when one failed, and 2 when
 * the command could not do its work.
 */
async function print(json: boolean, run: () => Promise<Result>): Promise<void> {
	const refuse = (message: string) => {
		console.error(chalk.red(`Error: ${message}`));
		process.exitCode = 2;
	};
	// Loaded when a command runs: the rest of the CLI, and the help, work without the SAML package.
	const { isInputError } = await import("./input");
	let tools: typeof import("./tools");
	try {
		tools = await import("./tools");
	} catch (e) {
		if (!isInputError(e)) throw e;
		return refuse(e.message);
	}
	const { hasFailed, renderJson, renderText } = await import("./report");
	let result: Result;
	try {
		result = await run();
	} catch (e) {
		if (!isInputError(e)) throw e;
		return refuse(tools.logSafe(e.message, 1000));
	}
	const { report, appendix, output } = result;
	const rendered = json ? renderJson(report) : renderText(report);
	if (output === undefined) console.log(rendered);
	else {
		console.error(rendered);
		console.log(output);
	}
	if (appendix && !json) console.log(`\n${appendix}`);
	process.exitCode = hasFailed(report) ? 1 : 0;
}

const collect = (value: string, previous: string[] = []) => [
	...previous,
	value,
];

const EXIT_CODES =
	"\nExit codes: 0 every check passed, 1 a check failed, 2 the command could not run.";

const basePath = [
	"--base-path <path>",
	"where Entro Auth is mounted on the identity provider",
	"/api/auth",
] as const;
const allowPrivate = [
	"--allow-private",
	"allow http:// URLs and private or local addresses, such as localhost",
] as const;
const json = ["--json", "print the report as JSON"] as const;

const decode = new Command("decode")
	.description(
		"explain a captured SAMLRequest or SAMLResponse, and check it as its receiver would",
	)
	.argument(
		"[input]",
		"a URL, a form body, base64 or XML; a file that holds it; or - for standard input",
	)
	.option(
		"--cert <file>",
		"certificate to verify with: the identity provider's for a Response, the service provider's for a request (repeatable)",
		collect,
	)
	.option(
		"--idp <url>",
		"take the certificates of a Response from this identity provider's metadata",
	)
	.option(
		"--key <file>",
		"the service provider's private key, to decrypt an encrypted assertion",
	)
	.option("--sp <entity-id>", "check that the assertion is for this audience")
	.option("--acs <url>", "check that the Response was sent to this ACS URL")
	.option("--request-id <id>", "check that the Response answers this request")
	.option("--sso <url>", "check that the request was sent to this SSO URL")
	.option("--xml", "also print the message, and the decrypted assertion")
	.option(...basePath)
	.option(...allowPrivate)
	.option(...json)
	.addHelpText(
		"after",
		`
A SAMLResponse signs somebody in until it expires, and holds their data: prefer
standard input or a file to an argument, which the shell keeps in its history.
Only --idp makes a request, for the metadata; the message is not sent anywhere.
${EXIT_CODES}`,
	)
	.action((input: string | undefined, options: { json?: boolean }) =>
		print(options.json === true, async () =>
			(await import("./decode")).decode(input, options),
		),
	);

const inspect = new Command("inspect")
	.description(
		"read an identity provider's metadata as a service provider does, and check it",
	)
	.argument(
		"<idp-url>",
		"the identity provider's origin, such as https://auth.example.com, or its metadata URL",
	)
	.option(
		"--cert <file>",
		"certificate the metadata must be signed with (repeatable)",
		collect,
	)
	.option(...basePath)
	.option(...allowPrivate)
	.option(...json)
	.addHelpText("after", EXIT_CODES)
	.action((idp: string, options: { json?: boolean }) =>
		print(options.json === true, async () =>
			(await import("./inspect")).inspect(idp, options),
		),
	);

const keygen = new Command("keygen")
	.description(
		"make an RSA signing key and a self-signed certificate for an identity provider",
	)
	.requiredOption("--cert-out <file>", "where to write the certificate")
	.option(
		"--key-out <file>",
		"where to write the private key, readable by you only (mode 0600)",
	)
	.option(
		"--print-key",
		"print the private key on standard output instead, alone, to pipe it into a secret store",
	)
	.option("--cn <name>", "the certificate's common name", "saml-idp")
	.option("--days <days>", "how long the certificate is valid", "730")
	.option("--bits <bits>", "the key's size: 2048, 3072 or 4096", "3072")
	.option("--force", "replace files that exist")
	.option(...json)
	.addHelpText("after", EXIT_CODES)
	.action((options: { json?: boolean }) =>
		print(options.json === true, async () =>
			(await import("./keygen")).keygen(options),
		),
	);

const spFromMetadata = new Command("sp-from-metadata")
	.description(
		"print an entry of the plugin's serviceProviders, as JSON, from a service provider's metadata",
	)
	.argument(
		"[input]",
		"the metadata's https URL, a file that holds it, or - for standard input",
	)
	.requiredOption("--id <id>", "a short name for the service provider")
	.option(
		"--entity-id <entity-id>",
		"which service provider to take, when the metadata describes several",
	)
	.option(...allowPrivate)
	.addHelpText(
		"after",
		`
The entry alone goes to standard output, and what to review in it to standard
error.
${EXIT_CODES}`,
	)
	.action((input: string | undefined, options: object) =>
		print(false, async () =>
			(await import("./sp-from-metadata")).spFromMetadata(input, options),
		),
	);

const smoke = new Command("smoke")
	.description(
		"send a running identity provider requests it must refuse, and check that it does",
	)
	.argument(
		"<idp-url>",
		"the identity provider's origin, such as https://auth.example.com, or its metadata URL",
	)
	.requiredOption(
		"--sp <entity-id>",
		"the entity ID of a service provider registered there",
	)
	.requiredOption("--acs <url>", "one of that service provider's ACS URLs")
	.option(...basePath)
	.option(...allowPrivate)
	.option(...json)
	.addHelpText(
		"after",
		`
What it sends: about 20 requests, all to <idp-url>. They read the metadata, then
play the service provider: valid AuthnRequests, which end at the login page, and
broken ones (replayed, out of date, malformed, a compression bomb of 5 MB). None
carries a session, so nobody is signed in or out and no user data is read. They
leave rows in the identity provider's database that expire within minutes, and
its log and audit events show the refusals. The service provider is never
contacted. Run it only against a server you operate.
${EXIT_CODES}`,
	)
	.action((idp: string, options: { json?: boolean }) =>
		print(options.json === true, async () =>
			(await import("./smoke")).smoke(idp, options),
		),
	);

const checkConfig = new Command("check-config")
	.description(
		"check the samlIdp() options in your auth config, without starting a server",
	)
	.option(
		"-c, --cwd <cwd>",
		"the working directory. defaults to the current directory.",
		process.cwd(),
	)
	.option("--config <config>", "the path to the Entro Auth configuration file.")
	.option(...json)
	.addHelpText(
		"after",
		`
It loads your auth config file as migrate and check do: that runs the file, with the
environment variables of your .env file, and starts its plugins, but no server. The
command itself does not query the database or contact anyone, and prints no private
key and no secret.
${EXIT_CODES}`,
	)
	.action(async (options: { json?: boolean; cwd: string }) => {
		(await import("./input")).project.dir = options.cwd;
		await print(options.json === true, async () =>
			(await import("./check-config")).checkConfig(options),
		);
		// The application may keep connections or timers open. Not before the output is out.
		process.stdout.write("", () => process.exit());
	});

const request = new Command("request")
	.description(
		"make a sign-in request (AuthnRequest) of a service provider, to try an identity provider by hand",
	)
	.argument(
		"<idp-url>",
		"the identity provider's origin, such as https://auth.example.com, or its metadata URL",
	)
	.requiredOption("--sp <entity-id>", "the service provider's entity ID")
	.option(
		"--acs <url>",
		"ask for the Response at this ACS URL; without it, the identity provider uses the first it has registered",
	)
	.option(
		"--binding <binding>",
		"redirect prints a URL, post an HTML page with a form",
		"redirect",
	)
	.option("--relay-state <value>", "the RelayState to send along")
	.option("--force-authn", "ask that the user signs in again")
	.option("--passive", "ask for an answer without showing the user anything")
	.option(
		"--name-id-format <format>",
		"email, persistent, transient, unspecified or a URN",
	)
	.option(
		"--authn-context <uri>",
		"the authentication context class to require, such as https://refeds.org/profile/mfa",
	)
	.option(
		"--sign-key <file>",
		"sign it with this private key of the service provider",
	)
	.option(
		"--sig-alg <algorithm>",
		"how to sign it: rsa-sha256 or rsa-sha512",
		"rsa-sha256",
	)
	.option(...basePath)
	.option(...allowPrivate)
	.option(...json)
	.addHelpText(
		"after",
		`
What it makes: the URL that carries the request, or with --binding post an HTML
page whose button sends it. That alone goes to standard output, and a report of
what is in it to standard error. It is not sent: this command only fetches the
metadata of <idp-url>, for its SSO URL. The request is sent when you open the URL
in a browser, or press the button. An identity provider takes it once, and for
about 5 minutes. The Response then goes to the service provider's ACS URL.
${EXIT_CODES}`,
	)
	.action((idp: string, options: { json?: boolean }) =>
		print(options.json === true, async () =>
			(await import("./request")).request(idp, options),
		),
	);

export const samlIdp = new Command("saml-idp").description(
	"inspect, debug and set up a SAML identity provider (@entro-auth/saml-idp)",
);
for (const command of [
	decode,
	inspect,
	keygen,
	spFromMetadata,
	request,
	checkConfig,
	smoke,
])
	samlIdp.addCommand(command);
// Commander exits with 1 for a wrong option, which here would read as a check that failed.
for (const command of [samlIdp, ...samlIdp.commands])
	command.exitOverride(({ exitCode }) => process.exit(exitCode && 2));
