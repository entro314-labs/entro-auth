import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import { PACKAGE_VERSION } from "../../version";
import type { additionalEmails } from ".";

export const additionalEmailsClient = () => {
	return {
		id: "additional-emails",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof additionalEmails>,
		pathMethods: {
			"/additional-email/list": "GET",
		},
	} satisfies EntroAuthClientPlugin;
};
