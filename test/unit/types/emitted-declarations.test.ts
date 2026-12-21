import type { Auth } from "entro-auth";
import type { AuthClient } from "entro-auth/client";
import { describe, expectTypeOf, test } from "vitest";

/**
 * This project reads `entro-auth` through the declaration files that its
 * project reference emits, as a consumer of the built package does. These
 * checks fail when the emitted declarations lose a type to `any`, which the
 * package's own sources cannot show.
 *
 * TypeScript 7.1 wrote the instantiated `OverrideMerge` in `router`'s return
 * type with an unbound `Base[K]`, so `Auth["api"]` and every client method
 * became `any`.
 */
describe("emitted declarations", () => {
	test("auth api endpoints keep their types", () => {
		type API = Auth<{}>["api"];
		expectTypeOf<API>().not.toBeAny();
		expectTypeOf<API["getSession"]>().not.toBeAny();
		expectTypeOf<API["signInEmail"]>().toBeFunction();
	});

	test("client method callbacks keep their context type", () => {
		const check = (client: AuthClient<{}>) =>
			client.signIn.email({
				email: "user@example.com",
				password: "password",
				fetchOptions: {
					onResponse(context) {
						expectTypeOf(context).not.toBeAny();
						expectTypeOf(context.response).toEqualTypeOf<Response>();
					},
				},
			});
		expectTypeOf(check).returns.not.toBeAny();
	});

	test("$fetch callbacks keep their context type", () => {
		const check = (client: AuthClient<{}>) =>
			client.$fetch("/ok", {
				method: "GET",
				onResponse(context) {
					expectTypeOf(context).not.toBeAny();
					expectTypeOf(context.response).toEqualTypeOf<Response>();
				},
			});
		expectTypeOf(check).returns.not.toBeAny();
	});
});
