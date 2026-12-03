import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signJWT, symmetricDecrypt } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import { DEFAULT_SECRET } from "../../utils/constants";
import { emailOTP } from "../email-otp";
import { magicLink } from "../magic-link";
import { twoFactor } from ".";
import type { TwoFactorOptions, TwoFactorTable } from "./types";

/**
 * Which ways in a pending second step is required on. Every one that ends in
 * a session, by default: were only the password-like ones held back, control
 * of the mailbox (or of a provider account with the same verified address)
 * would be enough to sign in to an account that turned two-factor on, through
 * an emailed code, a magic link or a provider. `enforceOn: "credentials"`
 * is that narrower scope, for an application that wants it.
 */
const ORIGIN = "http://localhost:3000";
const mswServer = setupServer();
let providerEmail = "";

beforeAll(() => {
	mswServer.listen({ onUnhandledFrame: "bypass" });
	mswServer.use(
		http.get("https://www.googleapis.com/oauth2/v3/certs", async () =>
			HttpResponse.json({
				keys: [
					{
						...(await exportJWK(googleKeys.publicKey)),
						kid: "test-google-kid",
						alg: "RS256",
					},
				],
			}),
		),
		http.post("https://oauth2.googleapis.com/token", async () => {
			const idToken = await signJWT(
				{
					email: providerEmail,
					email_verified: true,
					name: "Provider Name",
					sub: `sub-${providerEmail}`,
					aud: "test",
					iss: "https://accounts.google.com",
				},
				DEFAULT_SECRET,
			);
			return HttpResponse.json({
				access_token: "test",
				refresh_token: "test",
				id_token: idToken,
			});
		}),
	);
});

afterAll(() => mswServer.close());

/** An ID token as a native Google sign-in hands one over, signed by a key the provider vouches for. */
const googleKeys = await generateKeyPair("RS256");
const signGoogleIdToken = (email: string) =>
	new SignJWT({
		email,
		email_verified: true,
		name: "Provider Name",
		sub: `sub-${email}`,
	})
		.setProtectedHeader({ alg: "RS256", kid: "test-google-kid" })
		.setIssuedAt()
		.setIssuer("https://accounts.google.com")
		.setAudience("test")
		.setExpirationTime("1h")
		.sign(googleKeys.privateKey);

const sessionCookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((entry) => entry.split(";")[0] ?? "")
		.filter(
			(entry) =>
				entry.startsWith("entro-auth.session_token=") && !entry.endsWith("="),
		);
const cookiesOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((entry) => entry.split(";")[0] ?? "")
		.join("; ");

async function enrolled(options?: TwoFactorOptions) {
	let emailedCode = "";
	let magicLinkURL = "";
	const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
		secret: DEFAULT_SECRET,
		socialProviders: {
			google: { clientId: "test", clientSecret: "test" },
		},
		plugins: [
			twoFactor(options),
			emailOTP({
				sendVerificationOTP: async ({ otp }) => {
					emailedCode = otp;
				},
			}),
			magicLink({
				sendMagicLink: async ({ url }) => {
					magicLinkURL = url;
				},
			}),
		],
	});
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
	const row = await db.findOne<TwoFactorTable>({
		model: "twoFactor",
		where: [],
	});
	const secret = await symmetricDecrypt({
		key: DEFAULT_SECRET,
		data: row!.secret,
	});
	const code = () => createOTP(secret).totp();
	await auth.api.verifyTOTP({ body: { code: await code() }, headers });

	const post = (path: string, body: unknown, cookie = "") =>
		auth.handler(
			new Request(`${ORIGIN}/api/auth${path}`, {
				method: "POST",
				headers: { "content-type": "application/json", origin: ORIGIN, cookie },
				body: JSON.stringify(body),
			}),
		);
	const get = (url: string, cookie = "") =>
		auth.handler(new Request(url, { headers: { cookie } }));
	const sessionFor = (cookie: string) =>
		auth.api.getSession({ headers: new Headers({ cookie }) });

	/** The provider's account as a sign-in before two-factor would have left it. */
	const linkProvider = async () => {
		const { internalAdapter } = await auth.$context;
		const found = await internalAdapter.findUserByEmail(testUser.email);
		await internalAdapter.linkAccount({
			userId: found?.user.id ?? "",
			providerId: "google",
			accountId: `sub-${testUser.email}`,
		});
	};
	const providerAccounts = () =>
		db.findMany<{ providerId: string; accountId: string }>({
			model: "account",
			where: [{ field: "providerId", value: "google" }],
		});

	return {
		email: testUser.email,
		password: testUser.password,
		linkProvider,
		providerAccounts,
		user: () =>
			db.findOne<{ name: string; emailVerified: boolean }>({
				model: "user",
				where: [{ field: "email", value: testUser.email }],
			}),
		code,
		post,
		get,
		sessionFor,
		byEmailedCode: async () => {
			await post("/email-otp/send-verification-otp", {
				email: testUser.email,
				type: "sign-in",
			});
			return post("/sign-in/email-otp", {
				email: testUser.email,
				otp: emailedCode,
			});
		},
		byMagicLink: async () => {
			await post("/sign-in/magic-link", {
				email: testUser.email,
				callbackURL: "/dashboard",
			});
			return get(magicLinkURL);
		},
		byProvider: async (email: string) => {
			providerEmail = email;
			const started = await post("/sign-in/social", {
				provider: "google",
				callbackURL: "/dashboard",
			});
			const { url } = (await started.json()) as { url: string };
			const state = new URL(url).searchParams.get("state") ?? "";
			return get(
				`${ORIGIN}/api/auth/callback/google?code=test&state=${state}`,
				cookiesOf(started),
			);
		},
	};
}

describe("two-factor: the default scope", () => {
	it("holds back every way in: an emailed code does not sign in to an account with two-factor on", async () => {
		const account = await enrolled();
		const held = await account.byEmailedCode();
		expect(await held.json()).toMatchObject({ twoFactorRedirect: true });
		expect(sessionCookieOf(held)).toHaveLength(0);
	});

	it('holds back a password sign-in only with enforceOn "credentials"', async () => {
		const account = await enrolled({ enforceOn: "credentials" });
		const signedIn = await account.byEmailedCode();
		expect(sessionCookieOf(signedIn)).toHaveLength(1);
	});
});

describe("two-factor: every way in is held to the second step", async () => {
	const account = await enrolled();

	it("holds back an emailed code, and signs in once the second step is taken", async () => {
		const first = await account.byEmailedCode();
		expect(await first.json()).toMatchObject({
			twoFactorRedirect: true,
			twoFactorMethods: ["totp"],
		});
		expect(sessionCookieOf(first)).toHaveLength(0);
		expect(await account.sessionFor(cookiesOf(first))).toBeNull();

		const second = await account.post(
			"/two-factor/verify-totp",
			{ code: await account.code() },
			cookiesOf(first),
		);
		expect(second.status).toBe(200);
		expect(sessionCookieOf(second)).toHaveLength(1);
	});

	it("still answers a password sign-in in JSON when it was given a callbackURL", async () => {
		const first = await account.post("/sign-in/email", {
			email: account.email,
			password: account.password,
			callbackURL: "/dashboard",
		});
		expect(first.status).toBe(200);
		expect(await first.json()).toMatchObject({ twoFactorRedirect: true });
		expect(sessionCookieOf(first)).toHaveLength(0);
	});

	it("holds back a magic link, keeping its redirect and marking it", async () => {
		const first = await account.byMagicLink();
		expect(first.status).toBe(302);
		const location = new URL(first.headers.get("location") ?? "", ORIGIN);
		expect(location.pathname).toBe("/dashboard");
		expect(location.searchParams.get("twoFactorRedirect")).toBe("true");
		expect(sessionCookieOf(first)).toHaveLength(0);
		expect(await account.sessionFor(cookiesOf(first))).toBeNull();

		const second = await account.post(
			"/two-factor/verify-totp",
			{ code: await account.code() },
			cookiesOf(first),
		);
		expect(sessionCookieOf(second)).toHaveLength(1);
	});

	it("holds back the callback of a provider the account has linked, the same way", async () => {
		await account.linkProvider();
		const first = await account.byProvider(account.email);
		expect(first.status).toBe(302);
		const location = new URL(first.headers.get("location") ?? "", ORIGIN);
		expect(location.pathname).toBe("/dashboard");
		expect(location.searchParams.get("twoFactorRedirect")).toBe("true");
		// What a JSON answer says in twoFactorMethods, for the page to pick from.
		expect(location.searchParams.get("twoFactorMethods")).toBe("totp");
		expect(await account.sessionFor(cookiesOf(first))).toBeNull();
	});

	it("leaves an account without two-factor as it was", async () => {
		const first = await account.byProvider("someone-new@test.com");
		expect(first.status).toBe(302);
		expect(first.headers.get("location")).toBe("/dashboard");
		expect(await account.sessionFor(cookiesOf(first))).not.toBeNull();
	});
});

/**
 * A provider that signs in for the first time is linked to the account its
 * address matches, and that happens before the second step. On an account
 * with two-factor on it would add a way in on the provider's word alone, and
 * leave it there when the second step is never passed. So a sign-in that is
 * held to the second step does not link: the person signs in a way that is
 * linked already and links the provider from the account.
 */
describe("two-factor: a provider that is not linked yet", () => {
	it("is not linked by signing in to an account with two-factor on", async () => {
		const account = await enrolled();
		const before = await account.user();

		const refused = await account.byProvider(account.email);
		expect(refused.status).toBe(302);
		const sentTo = new URL(refused.headers.get("location") ?? "", ORIGIN);
		expect(sentTo.searchParams.get("error")).toBe("PROVIDER_NOT_LINKED");
		expect(sentTo.searchParams.get("twoFactorRedirect")).toBeNull();
		expect(sessionCookieOf(refused)).toEqual([]);
		// Nothing was written: no account for the provider, and the user row
		// was not given the provider's name.
		expect(await account.providerAccounts()).toEqual([]);
		expect(await account.user()).toEqual(before);
	});

	it("is refused in JSON where the provider's ID token is handed over directly", async () => {
		const account = await enrolled();
		const refused = await account.post("/sign-in/social", {
			provider: "google",
			idToken: { token: await signGoogleIdToken(account.email) },
		});
		expect(refused.status).toBe(403);
		expect(((await refused.json()) as { code: string }).code).toBe(
			"PROVIDER_NOT_LINKED",
		);
		expect(sessionCookieOf(refused)).toEqual([]);
		expect(await account.providerAccounts()).toEqual([]);
	});

	it("is linked from a session of that account that asked for it", async () => {
		const account = await enrolled();
		const first = await account.post("/sign-in/email", {
			email: account.email,
			password: account.password,
		});
		const signedIn = await account.post(
			"/two-factor/verify-totp",
			{ code: await account.code() },
			cookiesOf(first),
		);
		const session = sessionCookieOf(signedIn).join("; ");
		expect(session).not.toBe("");

		providerEmail = account.email;
		const started = await account.post(
			"/link-social",
			{ provider: "google", callbackURL: "/settings" },
			session,
		);
		expect(started.status).toBe(200);
		const { url } = (await started.json()) as { url: string };
		const state = new URL(url).searchParams.get("state") ?? "";
		const linked = await account.get(
			`${ORIGIN}/api/auth/callback/google?code=test&state=${state}`,
			[session, cookiesOf(started)].join("; "),
		);
		expect(new URL(linked.headers.get("location") ?? "", ORIGIN).pathname).toBe(
			"/settings",
		);
		expect(await account.providerAccounts()).toMatchObject([
			{ providerId: "google", accountId: `sub-${account.email}` },
		]);

		// And from then on the provider is a way in, held to the second step.
		const later = await account.byProvider(account.email);
		expect(
			new URL(later.headers.get("location") ?? "", ORIGIN).searchParams.get(
				"twoFactorRedirect",
			),
		).toBe("true");
	});

	it('is linked as before where provider sign-ins are not held back (enforceOn "credentials")', async () => {
		const account = await enrolled({ enforceOn: "credentials" });
		const signedIn = await account.byProvider(account.email);
		expect(signedIn.headers.get("location")).toBe("/dashboard");
		expect(await account.sessionFor(cookiesOf(signedIn))).not.toBeNull();
		expect(await account.providerAccounts()).toHaveLength(1);
	});

	it("is linked as before for an account without two-factor", async () => {
		const { auth, db, testUser } = await getTestInstance({
			secret: DEFAULT_SECRET,
			socialProviders: {
				google: { clientId: "test", clientSecret: "test" },
			},
			plugins: [twoFactor()],
		});
		await db.update({
			model: "user",
			where: [{ field: "email", value: testUser.email }],
			update: { emailVerified: true },
		});
		providerEmail = testUser.email;
		const started = await auth.handler(
			new Request(`${ORIGIN}/api/auth/sign-in/social`, {
				method: "POST",
				headers: { "content-type": "application/json", origin: ORIGIN },
				body: JSON.stringify({ provider: "google", callbackURL: "/dashboard" }),
			}),
		);
		const { url } = (await started.json()) as { url: string };
		const state = new URL(url).searchParams.get("state") ?? "";
		const signedIn = await auth.handler(
			new Request(
				`${ORIGIN}/api/auth/callback/google?code=test&state=${state}`,
				{ headers: { cookie: cookiesOf(started) } },
			),
		);
		expect(signedIn.headers.get("location")).toBe("/dashboard");
		expect(sessionCookieOf(signedIn)).toHaveLength(1);
		expect(
			await db.findMany({
				model: "account",
				where: [{ field: "providerId", value: "google" }],
			}),
		).toHaveLength(1);
	});
});
