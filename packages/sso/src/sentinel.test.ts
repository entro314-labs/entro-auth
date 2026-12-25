import type { SentinelDecision, SentinelOptions } from "@entro-auth/infra";
import { sentinel } from "@entro-auth/infra";
import { getTestInstance } from "entro-auth/test";
import type { MutableToken } from "oauth2-mock-server";
import { OAuth2Server } from "oauth2-mock-server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { sso } from ".";

type Answer = Pick<SentinelDecision, "decision" | "reasons">;

const BASE = "http://localhost:3000";
const ALLOW: Answer = { decision: "allow", reasons: [] };
const BLOCK: Answer = { decision: "block", reasons: ["disposable_email"] };

/**
 * `sentinel()` asks from database hooks on the paths of this package's
 * callbacks, so its coverage of them is proven here, with the real flow.
 * SAML is covered in saml.test.ts, next to the mock identity provider.
 */
describe.each([
	{
		name: "a callback of its own",
		redirectURI: undefined,
		callbackPath: "/api/auth/sso/callback/acme",
		askedFrom: "/sso/callback/:providerId",
	},
	{
		name: "the shared callback",
		redirectURI: "/sso/callback",
		callbackPath: "/api/auth/sso/callback",
		askedFrom: "/sso/callback",
	},
])(
	"sentinel() and OpenID Connect single sign-on through $name",
	({ redirectURI, callbackPath, askedFrom }) => {
		const server = new OAuth2Server();
		server.service.on("beforeTokenSigning", (token: MutableToken) => {
			token.payload.sub = "acme-ada";
			token.payload.email = "Ada@Example.com";
			token.payload.name = "Ada";
		});

		beforeAll(async () => {
			await server.issuer.keys.generate("RS256");
			await server.start(undefined, "localhost");
		});

		afterAll(async () => {
			await server.stop();
		});

		async function setup(initial: Answer) {
			let answer = initial;
			const checks: unknown[] = [];
			const onDecision = vi.fn<NonNullable<SentinelOptions["onDecision"]>>();
			const issuer = server.issuer.url ?? "";
			const { auth } = await getTestInstance(
				{
					trustedOrigins: [issuer],
					plugins: [
						sentinel({
							apiKey: "ei_test",
							onDecision,
							fetch: async (_url, init) => {
								checks.push(JSON.parse(String(init.body)));
								return Response.json({ ...answer, requestId: "req_1" });
							},
						}),
						sso({
							allowedPrivateOrigins: [issuer],
							redirectURI,
							defaultSSO: [
								{
									providerId: "acme",
									domain: "example.com",
									oidcConfig: {
										issuer,
										clientId: "acme-client",
										clientSecret: "acme-secret",
										pkce: true,
										authorizationEndpoint: `${issuer}/authorize`,
										tokenEndpoint: `${issuer}/token`,
										jwksEndpoint: `${issuer}/jwks`,
										discoveryEndpoint: `${issuer}/.well-known/openid-configuration`,
									},
								},
							],
						}),
					],
				},
				{ disableTestUser: true },
			);
			/** From `/sign-in/sso` through the provider and back to the callback. */
			const signIn = async () => {
				const { headers, response } = await auth.api.signInSSO({
					body: {
						providerId: "acme",
						callbackURL: "/dashboard",
						errorCallbackURL: "/auth-error",
					},
					returnHeaders: true,
				});
				const authorized = await fetch(response.url, { redirect: "manual" });
				const callback = new URL(authorized.headers.get("location") ?? "");
				expect(callback.pathname).toBe(callbackPath);
				const cookie = headers
					.getSetCookie()
					.map((value) => value.split(";")[0])
					.join("; ");
				return auth.handler(new Request(callback, { headers: { cookie } }));
			};
			const rows = async () => {
				const { adapter } = await auth.$context;
				return {
					user: await adapter.count({ model: "user" }),
					account: await adapter.count({ model: "account" }),
					session: await adapter.count({ model: "session" }),
				};
			};
			return {
				signIn,
				rows,
				checks,
				paths: () => onDecision.mock.calls.map(([, check]) => check.path),
				answerWith: (next: Answer) => {
					answer = next;
				},
			};
		}

		/** Where a refused callback sends the browser. */
		function expectRefusal(response: Response) {
			expect(response.status).toBe(302);
			const location = new URL(response.headers.get("location") ?? "", BASE);
			expect(location.origin).toBe(BASE);
			expect(location.pathname).toBe("/auth-error");
			expect(location.searchParams.get("error")).toBe("SENTINEL_BLOCKED");
			expect(location.searchParams.get("error_description")).toBe(
				"This request cannot be completed.",
			);
			expect(response.headers.getSetCookie().join(";")).not.toContain(
				"session_token=",
			);
		}

		it("asks once with the provider's address for a sign-up, and once for a later sign-in", async () => {
			const { signIn, rows, checks, paths } = await setup(ALLOW);

			const first = await signIn();
			expect(first.status).toBe(302);
			expect(first.headers.get("location")).toBe("/dashboard");
			expect(first.headers.getSetCookie().join(";")).toContain(
				"session_token=",
			);
			expect(checks).toMatchObject([
				{ action: "sign-up", email: "ada@example.com" },
			]);

			const second = await signIn();
			expect(second.headers.get("location")).toBe("/dashboard");
			expect(checks).toMatchObject([
				{ action: "sign-up", email: "ada@example.com" },
				{ action: "sign-in", email: "ada@example.com" },
			]);
			expect(paths()).toEqual([askedFrom, askedFrom]);
			expect(await rows()).toEqual({ user: 1, account: 1, session: 2 });
		});

		it("sends a blocked sign-up to the error page with the code, creating nothing", async () => {
			const { signIn, rows, checks, paths } = await setup(BLOCK);

			expectRefusal(await signIn());

			expect(checks).toMatchObject([
				{ action: "sign-up", email: "ada@example.com" },
			]);
			expect(paths()).toEqual([askedFrom]);
			expect(await rows()).toEqual({ user: 0, account: 0, session: 0 });
		});

		it("sends a blocked sign-in to the error page with the code, opening no session", async () => {
			const { signIn, rows, checks, answerWith } = await setup(ALLOW);
			await signIn();
			answerWith(BLOCK);

			expectRefusal(await signIn());

			expect(checks).toMatchObject([
				{ action: "sign-up", email: "ada@example.com" },
				{ action: "sign-in", email: "ada@example.com" },
			]);
			expect(await rows()).toEqual({ user: 1, account: 1, session: 1 });
		});
	},
);
