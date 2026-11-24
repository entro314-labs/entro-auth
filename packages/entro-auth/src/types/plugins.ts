import type {
	AuthContext,
	EntroAuthOptions,
	EntroAuthPlugin,
} from "@entro314labs/entro-auth-core";

import type { EntroAuthPluginDBSchema } from "@entro314labs/entro-auth-core/db";
import type {
	ExtractPluginField,
	InferPluginFieldFromTuple,
	UnionToIntersection,
} from "./helper";

export type InferOptionSchema<S extends EntroAuthPluginDBSchema> =
	S extends Record<string, { fields: infer Fields }>
		? {
				[K in keyof S]?: {
					modelName?: string | undefined;
					fields?:
						| {
								[P in keyof Fields]?: string;
						  }
						| undefined;
				};
			}
		: never;

export type InferPluginErrorCodes<O extends EntroAuthOptions> =
	O["plugins"] extends readonly [unknown, ...unknown[]]
		? InferPluginFieldFromTuple<O["plugins"], "$ERROR_CODES">
		: O["plugins"] extends Array<infer P>
			? UnionToIntersection<ExtractPluginField<P, "$ERROR_CODES">>
			: {};

export type InferPluginIDs<O extends EntroAuthOptions> =
	O["plugins"] extends Array<infer P>
		? UnionToIntersection<P extends EntroAuthPlugin ? P["id"] : never>
		: never;

type ExtractInitContext<P extends EntroAuthPlugin> = P["init"] extends (
	...args: any[]
) => infer R
	? Awaited<R> extends { context?: infer C }
		? C extends Record<string, any>
			? Omit<C, keyof AuthContext>
			: {}
		: {}
	: {};

export type InferPluginContext<O extends EntroAuthOptions> =
	O["plugins"] extends Array<infer P>
		? UnionToIntersection<
				P extends EntroAuthPlugin ? ExtractInitContext<P> : {}
			>
		: {};
