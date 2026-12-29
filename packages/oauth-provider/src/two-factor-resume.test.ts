import { createOTP } from "@entro-auth/core/utils/otp";
import { generateRandomString, symmetricDecrypt } from "entro-auth/crypto";
import { generateCodeChallenge } from "entro-auth/oauth2";
import { twoFactor } from "entro-auth/plugins";
import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { oauthProvider } from "./oauth";

/**
 * An authorization request that found nobody signed in waits at the login
 * page. When the account that signs in there has two-factor on, the sign-in
 * is held back and only the second step ends in a session, so that is the
 * request the flow has to go on from.
 */
const baseURL = "http://localhost:3000";
const redirectUri = "https://rp.example.com/callback";

describe("an authorization request waiting on a two-factor sign-in", async () => {
	let sentCode = "";
	const { auth, signInWithTestUser, customFetchImpl, testUser } =
		await getTestInstance({
			baseURL,
			plugins: [
				jwt({ jwt: { issuer: baseURL } }),
				twoFactor({
					skipVerificationOnEnable: true,
					otpOptions: {
						async sendOTP({ otp }) {
							sentCode = otp;
						},
					},
				}),
				oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
			],
		});
	const { headers } = await signInWithTestUser();
	const client = await auth.api.adminCreateOAuthClient({
		headers,
		body: {
			token_endpoint_auth_method: "client_secret_post",
			redirect_uris: [redirectUri],
			skip_consent: true,
		},
	});
	const enabled = await auth.api.enableTwoFactor({
		body: { password: testUser.password },
		headers,
	});

	const post = (path: string, body: unknown, cookie = "") =>
		customFetchImpl(`${baseURL}/api/auth${path}`, {
			method: "POST",
			headers: { "content-type": "application/json", cookie },
			body: JSON.stringify(body),
		});
	const cookiesOf = (response: Response) =>
		response.headers
			.getSetCookie()
			.map((entry) => entry.split(";")[0])
			.join("; ");

	/** What the second step is proven with, once the first one was taken. */
	const proofs: Record<string, (pending: string) => Promise<string>> = {
		"/two-factor/verify-otp": async (pending) => {
			await post("/two-factor/send-otp", {}, pending);
			return sentCode;
		},
		"/two-factor/verify-totp": async () => {
			const { adapter, secretConfig } = await auth.$context;
			const record = await adapter.findOne<{ secret: string }>({
				model: "twoFactor",
				where: [],
			});
			return createOTP(
				await symmetricDecrypt({
					key: secretConfig,
					data: record?.secret ?? "",
				}),
			).totp();
		},
		"/two-factor/verify-backup-code": async () =>
			"backupCodes" in enabled ? (enabled.backupCodes?.[0] ?? "") : "",
	};

	it.each(Object.keys(proofs))(
		"goes on to the client once the second step is taken with %s",
		async (step) => {
			const authorize = new URL(`${baseURL}/api/auth/oauth2/authorize`);
			for (const [key, value] of Object.entries({
				client_id: client.client_id,
				response_type: "code",
				redirect_uri: redirectUri,
				scope: "openid",
				state: "waiting",
				code_challenge: await generateCodeChallenge(generateRandomString(43)),
				code_challenge_method: "S256",
			})) {
				authorize.searchParams.set(key, value);
			}
			const toLogin = await customFetchImpl(authorize.toString(), {
				redirect: "manual",
			});
			const login = new URL(toLogin.headers.get("location") ?? "", baseURL);
			expect(login.pathname).toBe("/login");
			const oauth_query = login.searchParams.toString();

			// The first step is held back: no code is issued to the client yet.
			const first = await post("/sign-in/email", {
				email: testUser.email,
				password: testUser.password,
				oauth_query,
			});
			const held = (await first.json()) as {
				twoFactorRedirect?: boolean;
				url?: string;
			};
			expect(held.twoFactorRedirect).toBe(true);
			expect(held.url).toBeUndefined();

			const pending = cookiesOf(first);
			const code = await proofs[step]!(pending);
			const second = await post(step, { code, oauth_query }, pending);
			expect(second.status).toBe(200);
			const answered = (await second.json()) as { url?: string };
			const back = new URL(answered.url ?? "", baseURL);
			expect(`${back.origin}${back.pathname}`).toBe(redirectUri);
			expect(back.searchParams.get("code")).toEqual(expect.any(String));
			expect(back.searchParams.get("state")).toBe("waiting");
		},
	);

	/** Signs in with both steps and answers the session's cookies. */
	const signIn = async () => {
		const first = await post("/sign-in/email", {
			email: testUser.email,
			password: testUser.password,
		});
		await post("/two-factor/send-otp", {}, cookiesOf(first));
		return cookiesOf(
			await post(
				"/two-factor/verify-otp",
				{ code: sentCode },
				cookiesOf(first),
			),
		);
	};

	/** Has the client issued a token in a session; answers whether it is still active. */
	const issueToken = async (session: string) => {
		const verifier = generateRandomString(43);
		const authorize = new URL(`${baseURL}/api/auth/oauth2/authorize`);
		for (const [key, value] of Object.entries({
			client_id: client.client_id,
			response_type: "code",
			redirect_uri: redirectUri,
			scope: "openid",
			state: "issued",
			code_challenge: await generateCodeChallenge(verifier),
			code_challenge_method: "S256",
		})) {
			authorize.searchParams.set(key, value);
		}
		const granted = await customFetchImpl(authorize.toString(), {
			redirect: "manual",
			headers: { cookie: session },
		});
		const code = new URL(
			granted.headers.get("location") ?? "",
		).searchParams.get("code");
		const form = (path: string, fields: Record<string, string>) =>
			customFetchImpl(`${baseURL}/api/auth${path}`, {
				method: "POST",
				headers: { "content-type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({
					client_id: client.client_id,
					client_secret: client.client_secret ?? "",
					...fields,
				}).toString(),
			});
		const tokens = (await (
			await form("/oauth2/token", {
				grant_type: "authorization_code",
				code: code ?? "",
				redirect_uri: redirectUri,
				code_verifier: verifier,
			})
		).json()) as { access_token: string };
		return async () =>
			(
				(await (
					await form("/oauth2/introspect", {
						token: tokens.access_token,
						token_type_hint: "access_token",
					})
				).json()) as { active: boolean }
			).active;
	};

	/**
	 * A grant issued in a session ends with it. Checking a code from that
	 * session renews it under a new token; it is the same session, so the
	 * client's access token has to stay good.
	 */
	it("keeps a token issued in the session valid after a code is checked from it", async () => {
		const session = await signIn();
		const active = await issueToken(session);
		expect(await active()).toBe(true);

		// A code checked from the signed-in session renews it.
		await post("/two-factor/send-otp", {}, session);
		const proved = await post(
			"/two-factor/verify-otp",
			{ code: sentCode },
			session,
		);
		expect(proved.status).toBe(200);
		const renewed = cookiesOf(proved);
		expect(renewed).not.toBe("");
		expect(renewed).not.toBe(session);

		expect(await active()).toBe(true);
	});

	/**
	 * Turning two-factor off, or on, gives the session that asked a new token
	 * as well, and it too stays the same session.
	 */
	it("keeps a token issued in the session valid when two-factor is turned off and on from it", async () => {
		const session = await signIn();
		const active = await issueToken(session);
		expect(await active()).toBe(true);

		const off = await post(
			"/two-factor/disable",
			{ password: testUser.password },
			session,
		);
		expect(off.status).toBe(200);
		expect(await active()).toBe(true);

		const on = await post(
			"/two-factor/enable",
			{ password: testUser.password, method: "otp" },
			cookiesOf(off),
		);
		expect(on.status).toBe(200);
		expect(cookiesOf(on)).toContain("session_token=");
		expect(await active()).toBe(true);
	});
});
