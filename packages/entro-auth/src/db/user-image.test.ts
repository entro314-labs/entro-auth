import type { GoogleProfile } from "@entro314labs/entro-auth-core/social-providers";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import * as z from "zod";
import { signJWT } from "../crypto";
import { emailOTP } from "../plugins/email-otp";
import { getTestInstance } from "../test-utils/test-instance";
import { DEFAULT_SECRET } from "../utils/constants";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "bypass" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/**
 * `user.imageValidator`: which addresses a profile picture may have. Without
 * it anybody signed in can point their picture at any address, and a page that
 * renders it through an optimizer with an allow-list breaks on the first one.
 */
describe("user.imageValidator", async () => {
	const { auth, client, db, signInWithTestUser, cookieSetter } =
		await getTestInstance({
			user: {
				imageValidator: z
					.string()
					.startsWith(
						"https://images.example.com/",
						"Pictures come from our own host",
					),
			},
			socialProviders: {
				google: { clientId: "test", clientSecret: "test", enabled: true },
			},
		});

	it("refuses a picture from another host on update, and stores one it accepts", async () => {
		const { headers } = await signInWithTestUser();

		const refused = await client.updateUser({
			image: "https://elsewhere.example/a.png",
			fetchOptions: { headers },
		});
		expect(refused.error).toMatchObject({
			status: 400,
			code: "VALIDATION_ERROR",
			message: "Pictures come from our own host",
		});

		const stored = await client.updateUser({
			image: "https://images.example.com/a.png",
			fetchOptions: { headers },
		});
		expect(stored.error).toBeNull();
		const session = await auth.api.getSession({ headers });
		expect(session?.user.image).toBe("https://images.example.com/a.png");

		// Taking the picture away is never a matter for the validator.
		const cleared = await client.updateUser({
			image: null,
			fetchOptions: { headers },
		});
		expect(cleared.error).toBeNull();
	});

	it("refuses a sign-up that carries a picture from another host, and makes no account", async () => {
		const { error } = await client.signUp.email({
			email: "picture@example.com",
			password: "a-long-enough-password",
			name: "Picture",
			image: "https://elsewhere.example/b.png",
		});
		expect(error).toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
		expect(
			await db.findOne({
				model: "user",
				where: [{ field: "email", value: "picture@example.com" }],
			}),
		).toBeNull();
	});

	it("answers a refused picture the same for an address that is taken and one that is not", async () => {
		const { testUser } = await getTestInstance();
		const answers = await Promise.all(
			[testUser.email, "nobody-yet@example.com"].map(async (email) => {
				const { error } = await client.signUp.email({
					email,
					password: "a-long-enough-password",
					name: "Picture",
					image: "https://elsewhere.example/c.png",
				});
				return [error?.status, error?.code, error?.message];
			}),
		);
		expect(answers[0]).toEqual([
			400,
			"VALIDATION_ERROR",
			"Pictures come from our own host",
		]);
		expect(answers[1]).toEqual(answers[0]);
	});

	it("refuses a picture sent with a sign-in code without using the code up", async () => {
		let code = "";
		const otp = await getTestInstance({
			user: {
				imageValidator: z.string().startsWith("https://images.example.com/"),
			},
			plugins: [
				emailOTP({
					async sendVerificationOTP(data) {
						code = data.otp;
					},
				}),
			],
		});
		const email = "code-and-picture@example.com";
		await otp.auth.api.sendVerificationOTP({
			body: { email, type: "sign-in" },
		});

		await expect(
			otp.auth.api.signInEmailOTP({
				body: { email, otp: code, image: "https://elsewhere.example/d.png" },
			}),
		).rejects.toMatchObject({ body: { code: "VALIDATION_ERROR" } });

		const signedIn = await otp.auth.api.signInEmailOTP({
			body: { email, otp: code, image: "https://images.example.com/d.png" },
		});
		expect(signedIn.user.image).toBe("https://images.example.com/d.png");
	});

	it("signs a person in through a provider and leaves out a picture it refuses", async () => {
		server.use(
			http.post("https://oauth2.googleapis.com/token", async () => {
				const profile = {
					sub: "google-picture",
					email: "provider-picture@example.com",
					email_verified: true,
					name: "From Google",
					picture: "https://lh3.googleusercontent.com/a/photo",
				} as GoogleProfile;
				return HttpResponse.json({
					access_token: "test_token",
					id_token: await signJWT(profile, DEFAULT_SECRET),
				});
			}),
		);
		const headers = new Headers();
		const started = await client.signIn.social({
			provider: "google",
			callbackURL: "/",
			fetchOptions: { onSuccess: cookieSetter(headers) },
		});
		const state = new URL(started.data!.url!).searchParams.get("state") || "";
		await client.$fetch("/callback/google", {
			query: { state, code: "test_code" },
			method: "GET",
			headers,
			onError(context) {
				expect(context.response.status).toBe(302);
				cookieSetter(headers)(context);
			},
		});

		const session = await auth.api.getSession({ headers });
		expect(session?.user.email).toBe("provider-picture@example.com");
		expect(session?.user.image ?? null).toBeNull();
	});
});
