//#region Re-exports necessaries from core module
export type { StandardSchemaV1 } from "@entro314labs/entro-auth-core";
export * from "@entro314labs/entro-auth-core";
export { getCurrentAdapter } from "@entro314labs/entro-auth-core/context";
export * from "@entro314labs/entro-auth-core/db";
export * from "@entro314labs/entro-auth-core/env";
export * from "@entro314labs/entro-auth-core/error";
export * from "@entro314labs/entro-auth-core/oauth2";
export * from "@entro314labs/entro-auth-core/utils/error-codes";
export * from "@entro314labs/entro-auth-core/utils/id";
export * from "@entro314labs/entro-auth-core/utils/json";
//#endregion
export { entroAuth } from "./auth/full";
// @ts-expect-error
export * from "./types";
export * from "./utils";

// export this as we are referencing OAuth2Tokens in the `refresh-token` api as return type

// re-export third party types
// @ts-expect-error
export type * from "@entro314labs/entro-auth-call";
export type { JSONWebKeySet, JWTPayload } from "jose";
export type * from "zod";
// An application that exports its auth instance has the compiler write the
// instance's type down, and that type names these. `export type * from "zod"`
// reaches them only as members of `z.core`, which the compiler does not take
// as a name it can use; without them the export fails with TS2883 unless the
// application depends on `zod` itself.
export type {
	$loose,
	$strict,
	$strip,
	$ZodType,
	$ZodTypeInternals,
} from "zod/v4/core";
export { APIError } from "./api";
