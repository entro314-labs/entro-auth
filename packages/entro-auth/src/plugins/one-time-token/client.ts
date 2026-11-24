import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";
import { PACKAGE_VERSION } from "../../version";
import type { oneTimeToken } from "./index";

export const oneTimeTokenClient = () => {
	return {
		id: "one-time-token",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof oneTimeToken>,
	} satisfies EntroAuthClientPlugin;
};

export type { OneTimeTokenOptions } from "./index";
