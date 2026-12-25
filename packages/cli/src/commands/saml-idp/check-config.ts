import path from "node:path";
import * as z from "zod";
import { getAuth } from "../../utils/get-config";
import { cliVersion } from "../../version";
import { inputError, reasonOf } from "./input";
import { createReport } from "./report";
import { reportCertificate, shortUrn } from "./saml";
import { describeSamlIdp, isSamlIdpConfigError } from "./tools";

const optionsSchema = z.object({
	cwd: z.string(),
	config: z.string().optional(),
});

const SIGNED = {
	both: "the Response and the Assertion",
	response: "the Response",
	assertion: "the Assertion",
} as const;

/** Loads the auth config as the other commands do, and starts Entro Auth without a request. */
async function loadPlugins({ cwd, config }: z.infer<typeof optionsSchema>) {
	const auth = await getAuth({
		cwd: path.resolve(cwd),
		...(config === undefined ? {} : { configPath: config }),
		shouldThrowOnError: true,
	}).catch((e: unknown) => {
		if (isSamlIdpConfigError(e)) throw e;
		throw inputError(
			`cannot load the Entro Auth configuration: ${reasonOf(e)}`,
		);
	});
	if (!auth)
		throw inputError(
			"no Entro Auth configuration found: run this in your project, or pass --config",
		);
	const context = await auth.$context.catch((e: unknown) => {
		if (isSamlIdpConfigError(e)) throw e;
		// A database driver's message can carry the connection string, so only its code is shown.
		const code = e instanceof Error && "code" in e ? ` (${e.code})` : "";
		throw inputError(
			`Entro Auth does not start with this configuration${code}`,
		);
	});
	return { plugins: auth.options?.plugins ?? [], baseURL: context.baseURL };
}

/** Checks the `samlIdp()` options of an application, and says what they come to. */
export async function checkConfig(rawOptions: unknown) {
	const report = createReport();
	let loaded: Awaited<ReturnType<typeof loadPlugins>>;
	try {
		loaded = await loadPlugins(optionsSchema.parse(rawOptions));
	} catch (e) {
		if (!isSamlIdpConfigError(e)) throw e;
		for (const issue of e.issues) report.fail(issue);
		return { report };
	}
	const plugin = loaded.plugins.find(({ id }) => id === "saml-idp");
	if (!plugin)
		throw inputError("the Entro Auth configuration has no samlIdp() plugin");
	const idp = describeSamlIdp(plugin);
	if (!idp)
		throw inputError(
			`the @entro-auth/saml-idp of this project does not fit this CLI: check-config needs version ${cliVersion} of it`,
		);

	report.pass("samlIdp() accepts its options");
	for (const warning of idp.warnings) report.warn(warning);
	const { signing, accountPolicy } = idp;
	const allowed = (yes: boolean) => (yes ? "ALLOWED" : "refused");
	report.section("Identity provider", {
		"Entity ID": idp.entityId,
		"Base URL":
			idp.baseURL ||
			loaded.baseURL ||
			"not set: it follows the Host header of a request",
		"Login page": idp.loginPage,
		Signs: `${SIGNED[signing.parts]}, with ${signing.algorithm}/${signing.digest}`,
		"Signing key": signing.managed
			? "managed: the plugin makes it, keeps it in the database and rotates it"
			: "from the options",
		"Signed metadata": idp.signMetadata ? "yes" : "no",
		"Single logout": idp.singleLogout ? "on" : "off",
		Registry: idp.registry ? "on" : "off",
		Tenants: idp.tenants ? "on" : "off",
		"Assertion lifetime": `${idp.assertionLifetimeSeconds}s`,
		"Unverified emails": allowed(!accountPolicy.requireEmailVerified),
		"Impersonated sessions": allowed(accountPolicy.allowImpersonatedSessions),
		"Anonymous users": allowed(accountPolicy.allowAnonymousUsers),
	});
	if (!accountPolicy.requireEmailVerified)
		report.warn(
			"accountPolicy.requireEmailVerified is off: assertions are issued for unverified email addresses",
		);
	for (const [i, certificate] of signing.certificates.entries())
		reportCertificate(
			report,
			i === 0
				? "Signing certificate"
				: `Additional certificate ${i} (published, does not sign)`,
			certificate,
		);

	for (const sp of idp.serviceProviders) {
		report.section(`Service provider ${sp.id}`, {
			"Entity ID": sp.entityId,
			"ACS URLs": sp.acsUrls,
			"NameID format": shortUrn(sp.nameIdFormat),
			"Gets signed": SIGNED[sp.parts],
			"Signed requests": sp.requestSignatures,
			Encryption: sp.encryption
				? `${sp.encryption.dataAlgorithm} with ${sp.encryption.keyAlgorithm}`
				: "off",
			"Started from the identity provider": sp.allowIdpInitiated
				? "allowed"
				: "off",
			Metadata: sp.metadataUrl,
			Attributes: sp.attributes
				? Object.entries(sp.attributes).map(
						([name, source]) => `${name} = ${source}`,
					)
				: "decided by a function",
		});
		for (const url of sp.acsUrls)
			if (url.startsWith("http:"))
				report.warn(
					`${sp.id}: the ACS URL ${url} is not https, for development only`,
				);
		for (const [i, certificate] of sp.certificates.entries())
			reportCertificate(
				report,
				`${sp.id}: request certificate ${i + 1}`,
				certificate,
			);
		if (sp.encryption)
			reportCertificate(
				report,
				`${sp.id}: encryption certificate`,
				sp.encryption.certificate,
			);
	}
	return { report };
}
