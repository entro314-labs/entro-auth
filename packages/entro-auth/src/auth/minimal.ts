import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import { initMinimal } from "../context/init-minimal";
import type { Auth } from "../types";
import { createEntroAuth } from "./base";

export type { EntroAuthOptions };

/**
 * Entro Auth initializer for minimal mode (without Kysely)
 */
export const entroAuth = <Options extends EntroAuthOptions>(
	options: Options & {},
): Auth<Options> => {
	return createEntroAuth(options, initMinimal);
};
