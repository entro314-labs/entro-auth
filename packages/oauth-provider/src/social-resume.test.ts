import { generateRandomString, signJWT } from "@entro314labs/entro-auth/crypto";
import { generateCodeChallenge } from "@entro314labs/entro-auth/oauth2";
import { twoFactor } from "@entro314labs/entro-auth/plugins";
import { jwt } from "@entro314labs/entro-auth/plugins/jwt";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { oauthProvider } from "./oauth";

/**
 * An authorization request that found nobody signed in waits at the login
 * page. Signing in there with a provider leaves for the provider and comes
 * back to the callback, so the request has to survive that round trip, and a
 * second step after it.
 */
const baseURL = "http://localhost:3000";
const redirectUri = "https://rp.example.com/callback";
const SECRET = "entro-auth-secret-that-is-long-enough-for-validation-test";

describe("an authorization request waiting on a provider sign-in", async () => {
	let sentCode = "";
	let profile = { sub: "g-1", email: "", email_verified: true, name: "Ada" };
	const { auth, signInWithTestUser, customFetchImpl, testUser } =
		await getTestInstance({
			baseURL,
			socialProviders: {
				google: { clientId: "test", clientSecret: "test", enabled: true },
			},
			account: { accountLinking: { trustedProviders: ["google"] } },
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

	afterEach(() => {
		vi.unstubAllGlobals();
	});
	/** Stands in for Google's token endpoint. */
	const google = () => {
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (url !== "https://oauth2.googleapis.com/token") {
					return realFetch(input, init);
				}
				return Response.json({
					access_token: "test",
					id_token: await signJWT(profile, SECRET),
				});
			},
		);
	};
	const cookiesOf = (response: Response) =>
		response.headers
			.getSetCookie()
			.map((entry) => entry.split(";")[0])
			.join("; ");
	const post = (path: string, body: unknown, cookie = "") =>
		customFetchImpl(`${baseURL}/api/auth${path}`, {
			method: "POST",
			headers: { "content-type": "application/json", cookie },
			body: JSON.stringify(body),
		});

	/** The signed query the login page is opened with. */
	const waitingAtLogin = async (state: string) => {
		const authorize = new URL(`${baseURL}/api/auth/oauth2/authorize`);
		for (const [key, value] of Object.entries({
			client_id: client.client_id,
			response_type: "code",
			redirect_uri: redirectUri,
			scope: "openid",
			state,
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
		return login.searchParams.toString();
	};
	/** Leaves for the provider and comes back; answers the callback's response. */
	const throughProvider = async (oauth_query?: string) => {
		const started = await post("/sign-in/social", {
			provider: "google",
			callbackURL: "/signed-in",
			...(oauth_query ? { oauth_query } : {}),
		});
		const { url } = (await started.json()) as { url: string };
		const state = new URL(url).searchParams.get("state") ?? "";
		return customFetchImpl(
			`${baseURL}/api/auth/callback/google?state=${state}&code=test`,
			{
				redirect: "manual",
				// The provider sends the browser back: a navigation, which is
				// answered with a redirect where a script's request gets JSON.
				headers: { cookie: cookiesOf(started), accept: "text/html" },
			},
		);
	};

	it("goes on to the client when the provider comes back", async () => {
		google();
		profile = { ...profile, sub: "g-new", email: "new-person@example.com" };
		const oauth_query = await waitingAtLogin("by-provider");

		const back = await throughProvider(oauth_query);

		const landed = new URL(back.headers.get("location") ?? "", baseURL);
		expect(`${landed.origin}${landed.pathname}`).toBe(redirectUri);
		expect(landed.searchParams.get("code")).toEqual(expect.any(String));
		expect(landed.searchParams.get("state")).toBe("by-provider");
	});

	it("goes on to the client after the second step of an account that has one", async () => {
		google();
		// The provider is linked first: an account with two-factor on is not
		// linked to a new provider from a sign-in.
		profile = { ...profile, sub: "g-test-user", email: testUser.email };
		const { adapter, internalAdapter } = await auth.$context;
		const owner = await internalAdapter.findUserByEmail(testUser.email);
		await adapter.create({
			model: "account",
			data: {
				userId: owner!.user.id,
				providerId: "google",
				accountId: "g-test-user",
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});
		await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		const oauth_query = await waitingAtLogin("by-provider-then-code");

		// Held back at the callback: no code for the client yet.
		const back = await throughProvider(oauth_query);
		const held = new URL(back.headers.get("location") ?? "", baseURL);
		expect(held.searchParams.get("twoFactorRedirect")).toBe("true");
		expect(held.searchParams.get("code")).toBeNull();

		const pending = cookiesOf(back);
		await post("/two-factor/send-otp", {}, pending);
		const second = await post(
			"/two-factor/verify-otp",
			{ code: sentCode, oauth_query },
			pending,
		);
		expect(second.status).toBe(200);
		const answered = (await second.json()) as { url?: string };
		const landed = new URL(answered.url ?? "", baseURL);
		expect(`${landed.origin}${landed.pathname}`).toBe(redirectUri);
		expect(landed.searchParams.get("code")).toEqual(expect.any(String));
		expect(landed.searchParams.get("state")).toBe("by-provider-then-code");
	});

	/**
	 * The page a held-back sign-in lands on is the application's own, opened
	 * by the callback: it no longer has the query the login page was opened
	 * with, so the second step cannot send it. The server kept it.
	 */
	it("goes on to the client when the second step does not carry the request", async () => {
		google();
		profile = { ...profile, sub: "g-test-user", email: testUser.email };
		const oauth_query = await waitingAtLogin("kept-by-the-server");

		const back = await throughProvider(oauth_query);
		expect(back.headers.get("location")).toContain("twoFactorRedirect=true");

		const pending = cookiesOf(back);
		await post("/two-factor/send-otp", {}, pending);
		const second = await post(
			"/two-factor/verify-otp",
			{ code: sentCode },
			pending,
		);
		const answered = (await second.json()) as { url?: string };
		const landed = new URL(answered.url ?? "", baseURL);
		expect(`${landed.origin}${landed.pathname}`).toBe(redirectUri);
		expect(landed.searchParams.get("state")).toBe("kept-by-the-server");

		// Used once: a later sign-in in the same browser is only a sign-in.
		const later = await post(
			"/sign-in/email",
			{ email: "nobody-waiting@example.com", password: "x".repeat(12) },
			cookiesOf(second),
		);
		expect(
			second.headers
				.getSetCookie()
				.some((cookie) => /oauth_held_query=;.*Max-Age=0/i.test(cookie)),
		).toBe(true);
		expect(later.status).toBe(401);
	});
});
