---
"@entro-auth/call": major
"@entro-auth/fetch": major
"@entro-auth/core": major
"entro-auth": major
---

Request bodies, queries and response data that no schema describes are now typed `unknown` instead of `any`, so TypeScript makes you check them before you read a field.

What changed:

* `ctx.body` of an endpoint or middleware without a `body` schema is `unknown`, and `ctx.query` without a `query` schema is `Record<string, unknown> | undefined`. This covers the `ctx` of every `createAuthMiddleware` handler, so `hooks.before` and `hooks.after` in your config and in plugins. `ctx.returned` is `unknown`, and `MiddlewareResponse` allows `Record<string, unknown>`.
* In `@entro-auth/fetch`, `EntroFetchOption` defaults `Body` and `Res` to `unknown` and `Query` and `Params` to `object`. `SuccessContext` and `FetchHooks` default to `unknown`, so `context.data` in an `onSuccess` hook is `unknown` unless the call declares its response type (`$fetch<User>(...)`). The `fetchOptions` of `createAuthClient` and its methods are typed as before. `EntroFetchError.error` is `unknown`. A `createSchema` route without an `input` schema takes a body of type `unknown`.
* `parseStandardSchema` accepts an input of any type.
* `@entro-auth/core/utils/is-record` exports `isRecord(value)`, which narrows an `unknown` to `Record<string, unknown>` (not `null`, not an array).

What to change: narrow the value before you read it, with a schema, `isRecord` or a `typeof` check. Endpoints with a `body` or `query` schema, and calls with a declared response type, are typed as before.

```ts
// Before
before: createAuthMiddleware(async (ctx) => {
	if (!ctx.body?.email.endsWith("@example.com")) {
		throw new APIError("BAD_REQUEST");
	}
});

// After
before: createAuthMiddleware(async (ctx) => {
	const email = isRecord(ctx.body) ? ctx.body.email : undefined;
	if (typeof email !== "string" || !email.endsWith("@example.com")) {
		throw new APIError("BAD_REQUEST");
	}
});
```

`requireResourceOwnership` and `requireOrgRole` now treat a resource or organization id that is neither a string nor a number as missing, and answer `400 BAD_REQUEST`.

A middleware or endpoint context passed whole to another endpoint without a `body` schema no longer type-checks, because that endpoint takes no body: pass `{ ...ctx, body: undefined }`. See the 2.0 upgrade guide for the fetch hooks and `EntroFetchError`.
