import { entroFetch } from "@entro-auth/fetch";
import { OAuth2Server } from "oauth2-mock-server";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { createAuthMiddleware, createEmailVerificationToken } from "../api";
import { parseSetCookieHeader } from "../cookies/cookie-utils";
import type { Deployment } from "../test-utils/secret-rotation";
import {
	createRotation,
	secretA,
	send,
	withCookies,
} from "../test-utils/secret-rotation";
import { accountEvents } from "./account-events";
import { admin } from "./admin";
import { emailOTP } from "./email-otp";
import { genericOAuth } from "./generic-oauth";
import { multiSession } from "./multi-session";
import { oauthPopup } from "./oauth-popup";
import { organization } from "./organization";
import { phoneNumber } from "./phone-number";
import { twoFactor } from "./two-factor";
import { waitlist } from "./waitlist";

const PERSON = { email: "test@test.com", password: "test123456" };

const signIn = (instance: Deployment, body: object = {}, headers?: Headers) =>
	send(instance, "/sign-in/email", { body: { ...PERSON, ...body }, headers });

const cookieSetBy = (response: Response, name: string) =>
	parseSetCookieHeader(response.headers.get("set-cookie") ?? "").get(
		`entro-auth.${name}`,
	);

const codeOf = async (response: Response) => {
	const body: { code?: string } = await response.json();
	return body.code;
};

afterEach(() => {
	vi.unstubAllGlobals();
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("values signed before a secret rotation", () => {
	it("a bearer token still signs in, and is handed back under the new secret", async () => {
		const { before, rotated, dropped } = await createRotation(() => ({}));
		const token = (await signIn(before)).headers.get("set-auth-token");
		const getSession = (instance: Deployment, bearer: string | null) =>
			send(instance, "/get-session", {
				headers: new Headers({ authorization: `Bearer ${bearer}` }),
			});

		const response = await getSession(rotated, token);
		expect((await response.json())?.user.email).toBe(PERSON.email);
		const renewed = response.headers.get("set-auth-token");
		expect(renewed).toBeTruthy();

		expect(await (await getSession(dropped, token)).json()).toBeNull();
		const kept = await getSession(dropped, renewed);
		expect((await kept.json())?.user.email).toBe(PERSON.email);
	});

	it.each([true, false])(
		"a bearer token does not turn into a cookie (rememberMe: %s)",
		async (rememberMe) => {
			const { before, rotated, dropped } = await createRotation(() => ({
				// A refresh that is due sets the cookie whatever secret signed it.
				session: { disableSessionRefresh: true },
			}));
			const signedIn = await signIn(before, { rememberMe });
			const token = signedIn.headers.get("set-auth-token");
			const authorization = `Bearer ${token}`;

			for (const path of ["/get-session", "/list-sessions"]) {
				const response = await send(rotated, path, {
					headers: new Headers({ authorization }),
				});
				expect(response.status).toBe(200);
				expect(response.headers.getSetCookie()).toEqual([]);
				const renewed = response.headers.get("set-auth-token");
				expect(renewed).toBeTruthy();
				expect(response.headers.get("access-control-expose-headers")).toContain(
					"set-auth-token",
				);
				const kept = await send(dropped, "/get-session", {
					headers: new Headers({ authorization: `Bearer ${renewed}` }),
				});
				expect((await kept.json())?.user.email).toBe(PERSON.email);
			}

			// Nor does it replace the session of a browser that has another one.
			const other = await signIn(before);
			const headers = withCookies(other);
			headers.set("authorization", authorization);
			const mixed = await send(rotated, "/get-session", { headers });
			expect(cookieSetBy(mixed, "session_token")).toBeUndefined();
			expect(mixed.headers.get("set-auth-token")).toBeTruthy();

			// The same session in both: its cookie moves on too.
			const both = withCookies(signedIn);
			both.set("authorization", authorization);
			const same = await send(rotated, "/get-session", { headers: both });
			expect(cookieSetBy(same, "session_token")?.value).toBeTruthy();

			// A session that has ended is handed nothing.
			await send(rotated, "/sign-out", {
				headers: new Headers({ authorization }),
				body: {},
			});
			const ended = await send(rotated, "/get-session", {
				headers: new Headers({ authorization }),
			});
			expect(await ended.json()).toBeNull();
			expect(ended.headers.get("set-auth-token")).toBeNull();
		},
	);

	it("another session's token stays out of the answer to a request that reads it", async () => {
		const during: { read?: (() => Promise<unknown>) | undefined } = {};
		const { before, rotated } = await createRotation(() => ({
			session: { disableSessionRefresh: true },
			hooks: {
				before: createAuthMiddleware(async () => {
					const read = during.read;
					during.read = undefined;
					await read?.();
				}),
			},
		}));
		const other = (await signIn(before)).headers.get("set-auth-token");
		const [own, ownFromBefore] = [await signIn(rotated), await signIn(before)];
		const get = (cookies: Response) => {
			during.read = async () => {
				const nested = await rotated.auth.api.getSession({
					headers: new Headers({ authorization: `Bearer ${other}` }),
					asResponse: true,
				});
				expect(nested.headers.get("set-auth-token")).toBeTruthy();
			};
			return send(rotated, "/get-session", { headers: withCookies(cookies) });
		};

		const answer = await get(own);
		expect(during.read).toBeUndefined();
		expect(answer.headers.get("set-auth-token")).toBeNull();
		expect(answer.headers.getSetCookie()).toEqual([]);

		// Nor does it keep the request's own cookie from being signed again.
		const renewed = await get(ownFromBefore);
		const token = (await renewed.json()).session.token;
		expect(cookieSetBy(renewed, "session_token")?.value).toContain(token);
		expect(renewed.headers.get("set-auth-token")).toContain(token);
	});

	describe("two-factor", () => {
		async function setup() {
			const sent = { otp: "" };
			const rotation = await createRotation(() => ({
				plugins: [
					twoFactor({
						otpOptions: {
							sendOTP({ otp }) {
								sent.otp = otp;
							},
						},
					}),
				],
			}));
			const enabled = await send(rotation.before, "/two-factor/enable", {
				headers: withCookies(await signIn(rotation.before)),
				body: { password: PERSON.password, method: "otp" },
			});
			expect(enabled.status).toBe(200);
			/** Asks for a code with a pending sign-in, and answers it. */
			const finish = async (
				instance: Deployment,
				challenge: Headers,
				trustDevice = false,
			) => {
				await send(instance, "/two-factor/send-otp", {
					headers: challenge,
					body: {},
				});
				return send(instance, "/two-factor/verify-otp", {
					headers: challenge,
					body: { code: sent.otp, trustDevice },
				});
			};
			return { ...rotation, finish };
		}

		it("a sign-in waiting for its second step can be finished", async () => {
			const { before, rotated, dropped, finish } = await setup();
			const challenge = withCookies(
				await signIn(before, { rememberMe: false }),
			);

			const refused = await finish(dropped, challenge);
			expect(refused.status).toBe(401);
			expect(await codeOf(refused)).toBe("INVALID_TWO_FACTOR_COOKIE");

			const finished = await finish(rotated, challenge);
			expect(finished.status).toBe(200);
			const cookie = cookieSetBy(finished, "session_token");
			expect(cookie?.value).toBeTruthy();
			// The first step asked not to be remembered.
			expect(cookie?.["max-age"]).toBeUndefined();
		});

		it("a trusted device stays trusted, and is marked again under the new secret", async () => {
			const { before, rotated, dropped, finish } = await setup();
			const verified = await finish(
				before,
				withCookies(await signIn(before)),
				true,
			);
			const deviceOf = (response: Response) =>
				new Headers({
					cookie: `entro-auth.trust_device=${encodeURIComponent(
						cookieSetBy(response, "trust_device")?.value ?? "",
					)}`,
				});
			const device = deviceOf(verified);

			// A mark it cannot read leaves the record in place for the next check.
			const asked = await signIn(dropped, {}, device);
			expect(await asked.json()).toMatchObject({ twoFactorRedirect: true });

			const trusted = await signIn(rotated, {}, device);
			expect((await trusted.json()).token).toBeTruthy();
			const kept = await signIn(dropped, {}, deviceOf(trusted));
			expect((await kept.json()).token).toBeTruthy();
		});

		it("turning two-factor off forgets the trusted device", async () => {
			const { before, rotated, finish } = await setup();
			const verified = await finish(
				before,
				withCookies(await signIn(before)),
				true,
			);

			const off = await send(rotated, "/two-factor/disable", {
				headers: withCookies(verified),
				body: { password: PERSON.password },
			});
			expect(off.status).toBe(200);
			expect(cookieSetBy(off, "trust_device")).toMatchObject({
				value: "",
				"max-age": 0,
			});
		});

		it("one factor alone does not renew the session, whatever password is given", async () => {
			const { before, rotated, dropped, finish } = await setup();
			const headers = withCookies(
				await finish(before, withCookies(await signIn(before))),
			);
			const renew = (instance: Deployment) =>
				send(instance, "/renew-session", {
					headers,
					body: { password: "not the password" },
				});

			expect((await renew(dropped)).status).toBe(401);
			expect(await codeOf(await renew(rotated))).toBe("SECOND_FACTOR_REQUIRED");
		});
	});

	it("an impersonation can be ended, back to a session that is not to be remembered", async () => {
		const { before, rotated, dropped } = await createRotation(() => ({
			plugins: [admin()],
		}));
		await before.db.update({
			model: "user",
			where: [{ field: "email", value: PERSON.email }],
			update: { role: "admin" },
		});
		const target = await before.auth.api.signUpEmail({
			body: { email: "target@test.com", password: "password1234", name: "t" },
		});
		const headers = withCookies(await signIn(before, { rememberMe: false }));
		const impersonate = (instance: Deployment) =>
			send(instance, "/admin/impersonate-user", {
				headers,
				body: { userId: target.user.id },
			});
		const stop = (instance: Deployment, started: Response) =>
			send(instance, "/admin/stop-impersonating", {
				headers: withCookies(started, headers),
				body: {},
			});

		expect((await impersonate(dropped)).status).toBe(401);
		// Started before the rotation, and started after it by an administrator
		// who signed in before it.
		for (const instance of [before, rotated]) {
			const started = await impersonate(instance);
			expect(started.status).toBe(200);
			if (instance === before) {
				expect((await stop(dropped, started)).status).toBe(401);
			}
			const stopped = await stop(rotated, started);
			expect(stopped.status).toBe(200);
			expect((await stopped.json()).user.email).toBe(PERSON.email);
			const cookie = cookieSetBy(stopped, "session_token");
			expect(cookie?.value).toBeTruthy();
			expect(cookie?.["max-age"]).toBeUndefined();
		}
	});

	it("an email verification link still verifies, and still expires", async () => {
		const { rotated, dropped } = await createRotation(() => ({}));
		const verify = async (instance: Deployment, expiresIn?: number) => {
			const token = await createEmailVerificationToken(
				secretA.value,
				PERSON.email,
				undefined,
				expiresIn,
			);
			return send(instance, `/verify-email?token=${token}`);
		};

		expect(await codeOf(await verify(dropped))).toBe("INVALID_TOKEN");
		expect(await codeOf(await verify(rotated, -60))).toBe("TOKEN_EXPIRED");
		const verified = await verify(rotated);
		expect(await verified.json()).toMatchObject({ status: true });
	});

	it("a password reset link still resets the password, once", async () => {
		const links: string[] = [];
		const { before, rotated, dropped } = await createRotation(() => ({
			emailAndPassword: {
				enabled: true,
				async sendResetPassword({ token }) {
					links.push(token);
				},
			},
		}));
		const ask = () =>
			send(before, "/request-password-reset", {
				body: { email: PERSON.email },
			});
		const reset = (instance: Deployment, token: string | undefined) =>
			send(instance, "/reset-password", {
				body: { token, newPassword: "a-new-password" },
			});
		const open = async (instance: Deployment, token: string | undefined) => {
			const response = await send(
				instance,
				`/reset-password/${token}?callbackURL=/reset`,
			);
			return response.headers.get("location");
		};
		await ask();
		await ask();
		await ask();
		const [first, second, third] = links;

		expect(await open(dropped, first)).toContain("error=INVALID_TOKEN");
		expect(await codeOf(await reset(dropped, first))).toBe("INVALID_TOKEN");
		expect(await open(rotated, second)).toContain(`token=${second}`);
		expect((await reset(rotated, second)).status).toBe(200);
		const signedIn = await signIn(rotated, { password: "a-new-password" });
		expect(signedIn.status).toBe(200);
		// The password it was sent to replace is gone.
		expect(await codeOf(await reset(rotated, third))).toBe("INVALID_TOKEN");
	});

	it("the proof of a phone sign-in still lets its owner verify the number", async () => {
		const sent = { otp: "" };
		const { before, rotated, dropped } = await createRotation(() => ({
			plugins: [
				phoneNumber({
					requireVerification: true,
					async sendOTP({ code }) {
						sent.otp = code;
					},
				}),
			],
		}));
		const number = "+15550000104";
		await before.db.update({
			model: "user",
			where: [{ field: "email", value: PERSON.email }],
			update: { phoneNumber: number },
		});
		const proof = withCookies(
			await send(before, "/sign-in/phone-number", {
				body: { phoneNumber: number, password: PERSON.password },
			}),
		);
		expect(proof.get("cookie")).toContain("phone_credential_proof");
		const verify = async (instance: Deployment) => {
			await send(instance, "/phone-number/send-otp", {
				headers: proof,
				body: { phoneNumber: number },
			});
			return send(instance, "/phone-number/verify", {
				headers: proof,
				body: { phoneNumber: number, code: sent.otp },
			});
		};

		expect(await codeOf(await verify(dropped))).toBe(
			"PHONE_NUMBER_PENDING_VERIFICATION",
		);
		expect((await verify(rotated)).status).toBe(200);
	});

	it("an opened invitation still lets its address sign up", async () => {
		const sent = { token: "" };
		const { before, rotated, dropped } = await createRotation(
			() => ({
				plugins: [
					waitlist({
						async sendInvitation({ token }) {
							sent.token = token;
						},
					}),
				],
			}),
			{ disableTestUser: true },
		);
		await before.auth.api.inviteToWaitlist({
			body: { email: "invited@test.com" },
		});
		const invitation = withCookies(
			await send(before, "/waitlist/accept-invitation", {
				body: { token: sent.token },
			}),
		);
		const signUp = (instance: Deployment) =>
			send(instance, "/sign-up/email", {
				headers: invitation,
				body: {
					email: "invited@test.com",
					password: "password1234",
					name: "Invited",
				},
			});
		expect((await signUp(dropped)).status).toBe(403);
		expect((await signUp(rotated)).status).toBe(200);
	});

	it("an account event still names who acted", async () => {
		const receiver = "https://api.receiver.test/account-events";
		const events: { data: object }[] = [];
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (url !== receiver) return realFetch(input, init);
				events.push(JSON.parse(String(init?.body)));
				return new Response(null);
			},
		);
		const { before, rotated, dropped } = await createRotation(() => ({
			plugins: [
				accountEvents({
					url: receiver,
					secret: `whsec_${btoa("account-events-signing-key")}`,
					events: ["user.signed_up"],
				}),
			],
		}));
		const signedIn = await signIn(before);
		const { user } = await signedIn.clone().json();
		events.length = 0;
		// A person who is signed in signs somebody else up.
		const signUp = (instance: Deployment, email: string) =>
			send(instance, "/sign-up/email", {
				headers: withCookies(signedIn),
				body: { email, password: "password1234", name: "Somebody" },
			});

		await signUp(dropped, "first@test.com");
		await signUp(rotated, "second@test.com");
		expect(events.map(({ data }) => data)).toEqual([
			{
				user: expect.objectContaining({ email: "first@test.com" }),
				metadata: {},
			},
			{
				user: expect.objectContaining({ email: "second@test.com" }),
				metadata: { actorId: user.id },
			},
		]);
	});

	describe("a session that is not to be remembered, whose cookie cache a plugin writes", () => {
		async function setup() {
			const sent = { otp: "" };
			const rotation = await createRotation(() => ({
				session: { cookieCache: { enabled: true } },
				plugins: [
					organization(),
					emailOTP({
						async sendVerificationOTP({ otp }) {
							sent.otp = otp;
						},
					}),
				],
			}));
			const headers = withCookies(
				await signIn(rotation.before, { rememberMe: false }),
			);
			return { ...rotation, sent, headers };
		}
		const expectBrowserSessionCache = (response: Response) => {
			expect(response.status).toBe(200);
			const cache = cookieSetBy(response, "session_data");
			expect(cache?.value).toBeTruthy();
			expect(cache?.["max-age"]).toBeUndefined();
		};

		it("is not remembered after its active organization is deleted", async () => {
			const { before, rotated, headers } = await setup();
			const created = await send(before, "/organization/create", {
				headers,
				body: { name: "Acme", slug: "acme" },
			});
			const { id } = await created.json();

			expectBrowserSessionCache(
				await send(rotated, "/organization/delete", {
					headers: withCookies(created, headers),
					body: { organizationId: id },
				}),
			);
		});

		it("is not remembered after its email is verified with a code", async () => {
			const { before, rotated, sent, headers } = await setup();
			await send(before, "/email-otp/send-verification-otp", {
				body: { email: PERSON.email, type: "email-verification" },
			});

			expectBrowserSessionCache(
				await send(rotated, "/email-otp/verify-email", {
					headers,
					body: { email: PERSON.email, otp: sent.otp },
				}),
			);
		});
	});

	describe("multi-session", () => {
		const second = { email: "second@test.com", password: "password1234" };
		async function setup() {
			const rotation = await createRotation(() => ({
				plugins: [multiSession()],
			}));
			const { before } = rotation;
			await before.auth.api.signUpEmail({
				body: { ...second, name: "second" },
			});
			const first = await signIn(before);
			const headers = withCookies(
				await signIn(before, second, withCookies(first)),
				withCookies(first),
			);
			const { internalAdapter } = await before.auth.$context;
			const isStored = async (token: string) =>
				!!(await internalAdapter.findSession(token));
			return {
				...rotation,
				headers,
				firstToken: (await first.json()).token as string,
				isStored,
			};
		}
		const list = async (instance: Deployment, headers: Headers) => {
			const listed = await send(
				instance,
				"/multi-session/list-device-sessions",
				{ headers },
			);
			const sessions: { user: { email: string } }[] = await listed.json();
			return sessions.map(({ user }) => user.email).sort();
		};

		it("every account on the device is still listed and can be switched to", async () => {
			const { rotated, dropped, headers, firstToken } = await setup();
			expect(await list(rotated, headers)).toEqual([
				second.email,
				PERSON.email,
			]);
			expect(await list(dropped, headers)).toEqual([]);

			const switchTo = (instance: Deployment) =>
				send(instance, "/multi-session/set-active", {
					headers,
					body: { sessionToken: firstToken },
				});
			expect((await switchTo(dropped)).status).toBe(401);
			const switched = await switchTo(rotated);
			expect((await switched.json()).user.email).toBe(PERSON.email);
		});

		it("a session can be revoked, and the device moves on to the next", async () => {
			const { rotated, dropped, headers, firstToken, isStored } = await setup();
			const active = withCookies(
				await send(rotated, "/multi-session/set-active", {
					headers,
					body: { sessionToken: firstToken },
				}),
				headers,
			);
			const revoke = (instance: Deployment) =>
				send(instance, "/multi-session/revoke", {
					headers: active,
					body: { sessionToken: firstToken },
				});
			expect((await revoke(dropped)).status).toBe(401);
			expect(await isStored(firstToken)).toBe(true);

			const revoked = await revoke(rotated);
			expect(revoked.status).toBe(200);
			expect(await isStored(firstToken)).toBe(false);
			expect(await list(rotated, withCookies(revoked, active))).toEqual([
				second.email,
			]);
			expect(cookieSetBy(revoked, "session_token")?.value).toBeTruthy();
		});

		it("signing in again replaces the account's session on the device", async () => {
			const { rotated, headers, firstToken, isStored } = await setup();
			await signIn(rotated, {}, headers);
			expect(await isStored(firstToken)).toBe(false);
		});

		it("signing out ends every session on the device", async () => {
			const { rotated, dropped, headers, firstToken, isStored } = await setup();
			await send(dropped, "/sign-out", { headers, body: {} });
			expect(await isStored(firstToken)).toBe(true);
			await send(rotated, "/sign-out", { headers, body: {} });
			expect(await isStored(firstToken)).toBe(false);
		});
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("a provider sign-in started before a secret rotation", async () => {
	const origin = "http://localhost:3000";
	const server = new OAuth2Server();
	await server.start();
	beforeAll(async () => {
		await server.issuer.keys.generate("RS256");
		server.service.on("beforeTokenSigning", (token) => {
			if (token.payload.aud) token.payload.sub = "rotation";
		});
		server.service.on("beforeUserinfo", (userInfoResponse) => {
			userInfoResponse.body = {
				email: "rotation@test.com",
				name: "Rotation",
				sub: "rotation",
				email_verified: true,
			};
			userInfoResponse.statusCode = 200;
		});
	});
	afterAll(async () => {
		await server.stop();
	});

	const options = (storeStateStrategy: "database" | "cookie") => () => ({
		account: { storeStateStrategy },
		plugins: [
			genericOAuth({
				config: [
					{
						providerId: "test",
						discoveryUrl: `${server.issuer.url}/.well-known/openid-configuration`,
						clientId: "test-client-id",
						clientSecret: "test-client-secret",
						pkce: true,
					},
				],
			}),
			oauthPopup(),
		],
	});

	/** Follows the provider's page back to the callback of `instance`. */
	async function finish(
		instance: Deployment,
		authorizationURL: string | null,
		cookies: Headers,
	) {
		let callback = "";
		await entroFetch(authorizationURL ?? "", {
			method: "GET",
			redirect: "manual",
			onError(context) {
				callback = context.response.headers.get("location") ?? "";
			},
		});
		return instance.auth.handler(new Request(callback, { headers: cookies }));
	}

	describe.each(["database", "cookie"] as const)(
		"with its state in the %s",
		(strategy) => {
			it("ends signed in", async () => {
				const { before, rotated, dropped } = await createRotation(
					options(strategy),
				);
				const run = async (instance: Deployment) => {
					const started = await send(before, "/sign-in/social", {
						body: { provider: "test", callbackURL: `${origin}/home` },
					});
					const { url } = await started.clone().json();
					return finish(instance, url, withCookies(started));
				};

				const signedIn = await run(rotated);
				expect(signedIn.headers.get("location")).toBe(`${origin}/home`);
				expect(cookieSetBy(signedIn, "session_token")?.value).toBeTruthy();
				const refused = await run(dropped);
				expect(refused.headers.get("location")).toContain("error=state_");
				expect(cookieSetBy(refused, "session_token")).toBeUndefined();
			});
		},
	);

	it("without a database, leaves the provider's account with the session", async () => {
		const { before, rotated, dropped } = await createRotation(() => ({
			database: undefined,
			plugins: options("cookie")().plugins,
		}));
		const started = await send(before, "/sign-in/social", {
			body: { provider: "test", callbackURL: `${origin}/home` },
		});
		const { url } = await started.clone().json();
		const headers = withCookies(
			await finish(before, url, withCookies(started)),
		);
		const providers = async (instance: Deployment, cookies: Headers) => {
			const listed = await send(instance, "/list-accounts", {
				headers: cookies,
			});
			const accounts: { providerId: string }[] | null = await listed.json();
			return Array.isArray(accounts)
				? accounts.map(({ providerId }) => providerId)
				: null;
		};
		expect(await providers(rotated, headers)).toEqual(["test"]);

		const renewed = await send(rotated, "/get-session", { headers });
		const account = cookieSetBy(renewed, "account_data.0");
		expect(account?.value).toBeTruthy();
		// For no longer than it had left.
		expect(Number(account?.["max-age"])).toBeLessThanOrEqual(60 * 60 * 24 * 7);
		expect(await providers(dropped, withCookies(renewed, headers))).toEqual([
			"test",
		]);
		const again = await send(rotated, "/get-session", {
			headers: withCookies(renewed, headers),
		});
		expect(cookieSetBy(again, "account_data.0")).toBeUndefined();
	});

	it("in a popup, hands the session to the page that opened it", async () => {
		const { before, rotated, dropped } = await createRotation(
			options("database"),
		);
		const run = async (instance: Deployment) => {
			const started = await send(
				before,
				`/oauth-popup/start?provider=test&popupNonce=n1&popupOrigin=${encodeURIComponent(origin)}`,
			);
			return finish(
				instance,
				started.headers.get("location"),
				withCookies(started),
			);
		};

		const completed = await run(rotated);
		expect(completed.status).toBe(200);
		expect(await completed.text()).toContain("postMessage");
		expect(cookieSetBy(completed, "session_token")?.value).toBeTruthy();
		// Neither its state nor its popup is known: an ordinary failed redirect.
		const refused = await run(dropped);
		expect(refused.status).toBe(302);
		expect(refused.headers.get("location")).toContain("error=state_");
	});
});
