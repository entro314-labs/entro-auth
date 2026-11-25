import * as z from "zod";
import type { EntroAuthOptions, Prettify } from "../../types";
import type {
	InferDBFieldsFromOptions,
	InferDBFieldsFromPlugins,
} from "../type";
import { coreSchema } from "./shared";

export const verificationSchema = coreSchema.extend({
	value: z.string(),
	expiresAt: z.date(),
	identifier: z.string(),
});

export type BaseVerification = z.infer<typeof verificationSchema>;

/**
 * Verification schema type used by entro-auth, note that it's possible that verification could have additional fields
 */
export type Verification<
	DBOptions extends EntroAuthOptions["verification"] =
		EntroAuthOptions["verification"],
	Plugins extends EntroAuthOptions["plugins"] = EntroAuthOptions["plugins"],
> = Prettify<
	BaseVerification &
		InferDBFieldsFromOptions<DBOptions> &
		InferDBFieldsFromPlugins<"verification", Plugins>
>;
