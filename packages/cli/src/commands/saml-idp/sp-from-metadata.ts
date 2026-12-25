import {
	isSpMetadataError,
	serviceProviderFromMetadata,
} from "@entro-auth/saml-idp";
import * as z from "zod";
import { inputError, readInput } from "./input";
import { createReport } from "./report";
import { checkUrl, getMetadata } from "./request";

const optionsSchema = z.object({
	id: z.string(),
	entityId: z.string().optional(),
	allowPrivate: z.boolean().default(false),
});

/** Turns a service provider's metadata into an entry of the plugin's `serviceProviders`. */
export async function spFromMetadata(
	input: string | undefined,
	rawOptions: unknown,
) {
	const { id, entityId, allowPrivate } = optionsSchema.parse(rawOptions);
	if (!/^[A-Za-z0-9_-]{1,64}$/.test(id))
		throw inputError("--id must be 1 to 64 letters, digits, - or _");
	const fetched = input !== undefined && /^https?:\/\//i.test(input);
	const xml = fetched
		? (await getMetadata(checkUrl(input, allowPrivate), allowPrivate)).xml
		: await readInput(input);
	const result = await serviceProviderFromMetadata(
		xml,
		{ id },
		{ entityId },
	).catch((e: unknown) => {
		throw isSpMetadataError(e) ? inputError(e.message) : e;
	});

	const { serviceProvider, encryptionCertificates, warnings } = result;
	const [certificate] = encryptionCertificates;
	const entry = {
		...serviceProvider,
		...(certificate ? { encryption: { certificate } } : {}),
	};
	const report = createReport();
	report.section("Service provider", {
		"Entity ID": entry.entityId,
		"ACS URLs": entry.acsUrls,
		"Single logout": entry.singleLogoutService?.url,
		"Signed requests": entry.requestSignatures ?? "not required",
		Encryption: certificate ? "on" : "off",
	});
	for (const warning of warnings) report.warn(warning);
	report.warn(
		"assertions will be sent to these URLs, and the metadata's own signature was not checked: review the entry",
	);
	if (certificate)
		report.info(
			"the service provider publishes an encryption certificate, so assertions will be encrypted; remove `encryption` to send them in the clear",
		);
	return { report, output: JSON.stringify(entry, null, 2) };
}
