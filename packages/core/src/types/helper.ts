export type Primitive =
	| string
	| number
	| symbol
	| bigint
	| boolean
	| null
	| undefined;

export type Awaitable<T> = T | Promise<T>;
export type AwaitableFunction<T> = T | (() => Awaitable<T>);
export type LiteralString = "" | (string & Record<never, never>);
export type LiteralUnion<LiteralType, BaseType extends Primitive> =
	| LiteralType
	| (BaseType & Record<never, never>);

/**
 * `T` with `undefined` taken out of its properties: an optional one stays
 * optional and holds its value or is absent.
 *
 * An object built with a conditional spread, `{ ...(on ? { a } : {}) }`, is
 * inferred as `{ a?: A | undefined }`. An application compiled with
 * `exactOptionalPropertyTypes` cannot pass that where every present member
 * must be an `A` (a plugin's endpoints, its tables), though no member is ever
 * `undefined`. Asserting the object as `DefinedProperties<typeof object>`
 * states what the spread guarantees, and the name survives in the published
 * declarations.
 */
export type DefinedProperties<T> = {
	[K in keyof T]: Exclude<T[K], undefined>;
};

export type Prettify<T> = {
	[K in keyof T]: T[K];
} & {};

export type UnionToIntersection<U> = (
	U extends any ? (k: U) => void : never
) extends (k: infer I) => void
	? I
	: never;
