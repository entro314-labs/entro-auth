import { signJWT } from "@entro314labs/entro-auth/crypto";
import { twoFactor } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expo } from "../src";

/**
 * A provider sign-in from the app ends with the server sending the system
 * browser back to the app's own scheme. When the account has two-factor on
 * and the sign-in is held back, that address has to tell the app so and carry
 * the cookie the second step is checked against, or the app is left signed
 * out with nothing to go on.
 */
const SECRET = "expo-two-factor-test-secret-0123456789";
const APP = "myapp://";
const ORIGIN = "http://localhost:3000";

afterEach(() => vi.unstubAllGlobals());

describe("expo: a provider sign-in held back for the second step", () => {
	it("returns to the app with the mark and the pending cookie", async () => {
		const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
			secret: SECRET,
			socialProviders: { google: { clientId: "test", clientSecret: "test" } },
			plugins: [
				expo(),
				twoFactor({ enforceOn: "all", skipVerificationOnEnable: true }),
			],
			trustedOrigins: [APP],
		});
		// The account turns two-factor on.
		const { headers } = await signInWithTestUser();
		await db.update({
			model: "user",
			where: [{ field: "email", value: testUser.email }],
			update: { emailVerified: true },
		});
		await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		// The account has the provider linked already: a provider that is not
		// would be refused, not held back, on an account with two-factor on.
		const { internalAdapter } = await auth.$context;
		await internalAdapter.linkAccount({
			userId:
				(await internalAdapter.findUserByEmail(testUser.email))?.user.id ?? "",
			providerId: "google",
			accountId: "provider-subject",
		});

		// Google answers the code exchange for the same, verified address.
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (!url.startsWith("https://oauth2.googleapis.com/token")) {
					return realFetch(input, init);
				}
				const idToken = await signJWT(
					{
						email: testUser.email,
						email_verified: true,
						name: "Provider Name",
						sub: "provider-subject",
						aud: "test",
						iss: "https://accounts.google.com",
					},
					SECRET,
				);
				return Response.json({
					access_token: "test",
					refresh_token: "test",
					id_token: idToken,
				});
			},
		);

		const started = await auth.handler(
			new Request(`${ORIGIN}/api/auth/sign-in/social`, {
				method: "POST",
				headers: { "content-type": "application/json", "expo-origin": APP },
				body: JSON.stringify({
					provider: "google",
					callbackURL: `${APP}/home`,
				}),
			}),
		);
		expect(started.status).toBe(200);
		const { url } = (await started.json()) as { url: string };
		const state = new URL(url).searchParams.get("state") ?? "";
		const cookie = started.headers
			.getSetCookie()
			.map((entry) => entry.split(";")[0])
			.join("; ");

		const returned = await auth.handler(
			new Request(
				`${ORIGIN}/api/auth/callback/google?code=test&state=${state}`,
				{ headers: { cookie } },
			),
		);
		expect(returned.status).toBe(302);
		const back = new URL(returned.headers.get("location") ?? "");
		expect(back.protocol).toBe("myapp:");
		expect(back.searchParams.get("twoFactorRedirect")).toBe("true");
		expect(back.searchParams.get("twoFactorMethods")).toBe("totp");
		// The app stores this; it holds no session, and the pending second step.
		const carried = back.searchParams.get("cookie") ?? "";
		expect(carried).toMatch(/entro-auth\.two_factor=[^;]+/);
		expect(carried).not.toMatch(/entro-auth\.session_token=[^;]/);
	});
});
