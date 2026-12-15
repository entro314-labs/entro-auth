import { createAuthMiddleware } from "@entro-auth/core/api";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";
import { APIError } from "./index";

const REFUSED_EMAIL = "refused@example.com";
const body = {
	email: REFUSED_EMAIL,
	password: "password1234",
	name: "Refused",
};

async function setup() {
	const onError = vi.fn();
	const instance = await getTestInstance({
		onAPIError: { onError },
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				if (
					ctx.path === "/sign-up/email" &&
					isRecord(ctx.body) &&
					ctx.body.email === REFUSED_EMAIL
				) {
					ctx.setCookie("refusal-trace", "1");
					throw new APIError("FORBIDDEN", {
						message: "Refused by a hook",
						code: "REFUSED_BY_HOOK",
					});
				}
			}),
		},
	});
	return { ...instance, onError };
}

/**
 * `asResponse: true` asks for a Response. An error the endpoint throws comes
 * back as one; an error a before hook throws now does too.
 */
describe("a before hook's refusal on a direct call", () => {
	it("is answered as a Response when the call asks for one", async () => {
		const { auth } = await setup();

		const response = await auth.api.signUpEmail({ body, asResponse: true });

		expect(response).toBeInstanceOf(Response);
		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: "REFUSED_BY_HOOK" });
		expect(response.headers.get("set-cookie")).toContain("refusal-trace=1");
	});

	it("is still thrown by a call that does not ask for a Response", async () => {
		const { auth } = await setup();

		await expect(auth.api.signUpEmail({ body })).rejects.toMatchObject({
			statusCode: 403,
			body: { code: "REFUSED_BY_HOOK" },
		});
	});

	it("still reaches onAPIError through the handler", async () => {
		const { auth, onError } = await setup();

		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/sign-up/email", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body),
			}),
		);

		expect(response.status).toBe(403);
		expect(onError).toHaveBeenCalledOnce();
		expect(onError.mock.calls[0]?.[0]).toMatchObject({
			body: { code: "REFUSED_BY_HOOK" },
		});
	});
});
