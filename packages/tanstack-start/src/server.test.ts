import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authHandlers, sessionToken } from "./server";
import { DEFAULT_TOKEN_COOKIE, tokenSubject } from "./token";

let current: Request;
vi.mock("@tanstack/react-start/server", () => ({
	getRequest: () => current,
}));

function unsignedToken(claims: Record<string, unknown>): string {
	const part = (value: unknown) =>
		btoa(JSON.stringify(value)).replaceAll("=", "");
	return `${part({ alg: "EdDSA" })}.${part(claims)}.signature`;
}

async function setup() {
	const { auth, client, testUser, cookieSetter } = await getTestInstance({
		plugins: [jwt()],
	});
	const headers = new Headers();
	const signedIn = await client.signIn.email(
		{ email: testUser.email, password: testUser.password },
		{ onSuccess: cookieSetter(headers) },
	);
	let uses = 0;
	const token = sessionToken((run) => {
		uses += 1;
		return run(auth);
	});
	return {
		auth,
		token,
		cookie: headers.get("cookie") ?? "",
		userId: signedIn.data!.user.id,
		sessionToken: signedIn.data!.token,
		uses: () => uses,
	};
}

const page = (cookie?: string) =>
	new Request("http://localhost:3000/account", {
		headers: cookie ? { cookie } : {},
	});

describe("the session token during server rendering", () => {
	beforeEach(() => {
		current = page();
	});

	it("is null for a visitor without a session, and the auth instance is not asked for", async () => {
		const { token, uses } = await setup();
		current = page("theme=dark");

		expect(await token()).toBeNull();
		expect(uses()).toBe(0);
	});

	it("is signed for the session's user", async () => {
		const { token, cookie, userId } = await setup();
		current = page(cookie);

		const signed = await token();

		expect(tokenSubject(signed ?? "")).toBe(userId);
	});

	it("is signed once for a request, however often the page asks", async () => {
		const { token, cookie, uses } = await setup();
		current = page(cookie);

		const [first, second] = await Promise.all([token(), token()]);
		const third = await token();

		expect(first).not.toBeNull();
		expect(second).toBe(first);
		expect(third).toBe(first);
		expect(uses()).toBe(1);
		// The next request gets its own.
		current = page(cookie);
		await token();
		expect(uses()).toBe(2);
	});

	it("is the token the browser kept, when the request brings one that still lasts", async () => {
		const { token, cookie, uses } = await setup();
		const kept = unsignedToken({
			sub: "kept",
			exp: Math.floor(Date.now() / 1000) + 600,
		});
		current = page(`${cookie}; ${DEFAULT_TOKEN_COOKIE}=${kept}`);

		expect(await token()).toBe(kept);
		expect(uses()).toBe(0);
	});

	it("is signed anew when the kept token is spent", async () => {
		const { token, cookie, userId } = await setup();
		const spent = unsignedToken({
			sub: "kept",
			exp: Math.floor(Date.now() / 1000) - 5,
		});
		current = page(`${cookie}; ${DEFAULT_TOKEN_COOKIE}=${spent}`);

		expect(tokenSubject((await token()) ?? "")).toBe(userId);
	});

	it("is not the kept token when there is no session cookie beside it", async () => {
		const { token } = await setup();
		const kept = unsignedToken({
			sub: "kept",
			exp: Math.floor(Date.now() / 1000) + 600,
		});
		current = page(`${DEFAULT_TOKEN_COOKIE}=${kept}`);

		expect(await token()).toBeNull();
	});

	it("is null for the cookie of a session that has ended", async () => {
		const { auth, token, cookie, sessionToken: ended } = await setup();
		const context = await auth.$context;
		await context.internalAdapter.deleteSession(ended);
		current = page(cookie);

		expect(await token()).toBeNull();
	});

	it("passes on a failure that is not about the session", async () => {
		const token = sessionToken(async () => {
			throw new Error("the database is away");
		});
		const { cookie } = await setup();
		current = page(cookie);

		await expect(token()).rejects.toThrow("the database is away");
	});
});

describe("the handlers of the auth route", () => {
	it("answer GET and POST with the auth server's response", async () => {
		const { auth, cookie } = await setup();
		const handlers = authHandlers((run) => run(auth));

		const session = await handlers.GET({
			request: new Request("http://localhost:3000/api/auth/get-session", {
				headers: { cookie },
			}),
		});
		const signOut = await handlers.POST({
			request: new Request("http://localhost:3000/api/auth/sign-out", {
				method: "POST",
				headers: {
					cookie,
					origin: "http://localhost:3000",
					"content-type": "application/json",
				},
				body: "{}",
			}),
		});

		expect(session.status).toBe(200);
		expect((await session.json()).user.email).toBe("test@test.com");
		expect(await signOut.json()).toEqual({ success: true });
	});

	it("forward PUT, PATCH and DELETE, which SCIM changes and removes with", async () => {
		const seen: string[] = [];
		const handlers = authHandlers((run) =>
			run({
				handler: async (request: Request) => {
					seen.push(`${request.method} ${new URL(request.url).pathname}`);
					return new Response(null, { status: 204 });
				},
			}),
		);

		for (const method of ["PUT", "PATCH", "DELETE"] as const) {
			const response = await handlers[method]({
				request: new Request("http://localhost:3000/api/auth/scim/v2/Users/1", {
					method,
				}),
			});
			expect(response.status).toBe(204);
		}

		expect(seen).toEqual([
			"PUT /api/auth/scim/v2/Users/1",
			"PATCH /api/auth/scim/v2/Users/1",
			"DELETE /api/auth/scim/v2/Users/1",
		]);
	});
});
