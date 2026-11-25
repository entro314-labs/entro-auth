import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { createAuthMiddleware } from "@entro314labs/entro-auth-core/api";
import { APIError } from "@entro314labs/entro-auth-core/error";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";
import { isAPIError } from "../utils/is-api-error";
import { alsoOnRefusal } from "./dispatch";

/**
 * A before hook that throws ends the request before the endpoint, and no
 * after hook sees it. An after hook marked with `alsoOnRefusal` does, and
 * may answer another error in the refusal's place. Nothing else about a
 * refusal changes: other after hooks stay out of it, and what the refusal
 * carried (a header, a redirect) still reaches the caller.
 */
describe("alsoOnRefusal", async () => {
	const seenByOthers: string[] = [];
	const refusing = {
		id: "refusing",
		hooks: {
			before: [
				{
					matcher: (ctx) => ctx.path === "/ok",
					handler: createAuthMiddleware(async (ctx) => {
						throw new APIError(
							"FORBIDDEN",
							{ code: "NOT_TODAY", message: "Not today" },
							{ "x-refused": "yes" },
						);
					}),
				},
				{
					matcher: (ctx) => ctx.path === "/sign-out",
					handler: createAuthMiddleware(async (ctx) => {
						throw ctx.redirect("/elsewhere");
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
	const answering = {
		id: "answering",
		hooks: {
			after: [
				alsoOnRefusal({
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						const returned = ctx.context.returned;
						if (!isAPIError(returned) || returned.body?.code !== "NOT_TODAY") {
							return;
						}
						throw new APIError(returned.status, {
							code: "NOT_TODAY",
							message: "Heute nicht",
						});
					}),
				}),
				{
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						seenByOthers.push(ctx.path ?? "");
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
	const { auth } = await getTestInstance({ plugins: [refusing, answering] });
	// Setting the instance up signs a user up, which the other hook saw.
	seenByOthers.length = 0;

	it("answers the marked hook's error over HTTP, with what the refusal carried", async () => {
		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/ok"),
		);
		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({
			code: "NOT_TODAY",
			message: "Heute nicht",
		});
		expect(response.headers.get("x-refused")).toBe("yes");
	});

	it("throws the marked hook's error to a direct call", async () => {
		await expect(auth.api.ok()).rejects.toMatchObject({
			status: "FORBIDDEN",
			body: { code: "NOT_TODAY", message: "Heute nicht" },
		});
	});

	it("leaves a refusal that the marked hook does not answer as it was", async () => {
		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/sign-out", {
				method: "POST",
				headers: { origin: "http://localhost:3000" },
			}),
		);
		expect(response.status).toBe(302);
		expect(response.headers.get("location")).toBe("/elsewhere");
	});

	it("does not run other after hooks for a refusal", () => {
		expect(seenByOthers).toEqual([]);
	});
});
