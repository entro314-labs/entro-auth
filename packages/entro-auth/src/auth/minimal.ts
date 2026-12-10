import type { EntroAuthOptions } from "@entro-auth/core";
import { initMinimal } from "../context/init-minimal";
import type { Auth } from "../types";
import { createEntroAuth } from "./base";

export type { EntroAuthOptions };
// For an application that imports this entry and never the main one, and
// exports its auth instance: the compiler names the core's types through an
// entry the application imports. Without these it names them through the core
// package itself, which such an application does not depend on.
export type * from "@entro-auth/core";
export type * from "@entro-auth/core/utils/error-codes";

/**
 * Entro Auth initializer for minimal mode (without Kysely)
 */
export const entroAuth = <Options extends EntroAuthOptions>(
	options: Options & {},
): Auth<Options> => {
	return createEntroAuth(options, initMinimal);
};
