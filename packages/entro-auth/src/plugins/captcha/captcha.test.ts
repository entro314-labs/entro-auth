import { runInNewContext } from "node:vm";
import * as entroFetchModule from "@entro-auth/fetch";
import { checkBotId as vercelCheckBotId } from "botid/server";
import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { emailOTP } from "../email-otp";
import { emailOTPClient } from "../email-otp/client";
import { captcha } from ".";
import { challengePageScript } from "./challenge-page";
import { CAPTCHA_CHALLENGE_PATH, readCaptchaChallengeMessage } from "./client";
import { CAPTCHA_VERIFY_TIMEOUT_MS } from "./constants";
import type { CaptchaOptions } from "./types";

vi.mock("@entro-auth/fetch", async (importOriginal) => {
	const actual = (await importOriginal()) as typeof entroFetchModule;
	return {
		...actual,
		entroFetch: vi.fn(),
	};
});

describe("captcha", async () => {
	const mockEntroFetch = entroFetchModule.entroFetch as ReturnType<
		typeof vi.fn
	>;
	it("Should ignore non-protected endpoints", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "cloudflare-turnstile",
					secretKey: "xx-secret-key",
					endpoints: ["/sign-up"],
				}),
			],
		});

		mockEntroFetch.mockResolvedValue({
			data: {
				success: false,
				"error-codes": ["invalid-input-response"],
			},
		});
		const res = await client.signIn.email({
			email: "test@test.com",
			password: "test123456",
			fetchOptions: {
				headers: {
					"x-captcha-response": "invalid-captcha-token",
				},
			},
		});

		expect(res.data?.user).toBeDefined();
	});

	it("Should return a 500 when missing secret key", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "cloudflare-turnstile",
					secretKey: "",
				}),
			],
		});

		const res = await client.signIn.email({
			email: "test@test.com",
			password: "test123456",
			fetchOptions: {
				headers: {
					"x-captcha-response": "invalid-captcha-token",
				},
			},
		});

		expect(res.error?.status).toBe(500);
	});

	it("Should return 400 if no captcha token is found in the request headers", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "cloudflare-turnstile",
					secretKey: "xx-secret-key",
				}),
			],
		});
		const res = await client.signIn.email({
			email: "test@test.com",
			password: "test123456",
			fetchOptions: {
				headers: {},
			},
		});
		expect(res.error?.status).toBe(400);
	});

	it("returns JSON content type for captcha errors", async () => {
		const { auth } = await getTestInstance(
			{
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			},
			{ disableTestUser: true },
		);

		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/sign-in/email", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					email: "test@test.com",
					password: "test123456",
				}),
			}),
		);

		expect(response.status).toBe(400);
		expect(response.headers.get("content-type")).toBe("application/json");
		expect(await response.json()).toMatchObject({ code: "MISSING_RESPONSE" });
	});

	it("should apply rate limits before verifying captcha tokens", async () => {
		mockEntroFetch.mockClear();
		mockEntroFetch.mockResolvedValue({
			data: {
				success: false,
				"error-codes": ["invalid-input-response"],
			},
		});
		const { client, testUser } = await getTestInstance({
			rateLimit: {
				enabled: true,
				customRules: {
					"/sign-in/email": {
						window: 10,
						max: 1,
					},
				},
			},
			plugins: [
				captcha({
					provider: "cloudflare-turnstile",
					secretKey: "xx-secret-key",
				}),
			],
		});

		const first = await client.signIn.email({
			email: testUser.email,
			password: testUser.password,
			fetchOptions: {
				headers: {
					"x-captcha-response": "invalid-captcha-token",
				},
			},
		});
		const second = await client.signIn.email({
			email: testUser.email,
			password: testUser.password,
			fetchOptions: {
				headers: {
					"x-captcha-response": "invalid-captcha-token",
				},
			},
		});

		expect(first.error?.status).toBe(403);
		expect(second.error?.status).toBe(429);
		expect(mockEntroFetch).toHaveBeenCalledTimes(1);
	});

	it("Should return 500 if an unexpected error occurs", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "cloudflare-turnstile",
					secretKey: "xx-secret-key",
				}),
			],
		});

		mockEntroFetch.mockRejectedValue(new Error("Failed to fetch"));

		const res = await client.signIn.email({
			email: "test@test.com",
			password: "test123456",
			fetchOptions: {
				headers: {
					"x-captcha-response": "captcha-token",
				},
			},
		});

		expect(res.error?.status).toBe(500);
	});

	describe("cloudflare-turnstile", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "cloudflare-turnstile",
					secretKey: "xx-secret-key",
				}),
			],
		});

		it("Should successfully sign in users if they passed the CAPTCHA challenge", async () => {
			mockEntroFetch.mockClear();
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					challenge_ts: "2022-02-28T15:14:30.096Z",
					hostname: "example.com",
					"error-codes": [],
					action: "login",
					cdata: "sessionid-123456789",
					metadata: {
						ephemeral_id: "x:9f78e0ed210960d7693b167e",
					},
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
						"x-forwarded-for": "127.0.0.1",
					},
				},
			});

			expect(res.data?.user).toBeDefined();
			// Verify the auto-detected IP was sent to the provider
			expect(mockEntroFetch).toHaveBeenCalled();
		});

		it("Should return 500 if the call to /siteverify fails", async () => {
			mockEntroFetch.mockResolvedValue({
				error: "Failed to fetch",
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(500);
		});

		/**
		 * @see https://developers.cloudflare.com/turnstile/get-started/server-side-validation/#best-practices
		 */
		describe("Siteverify failures", () => {
			it("returns a generic 403", async () => {
				mockEntroFetch.mockResolvedValue({
					data: {
						success: false,
						"error-codes": ["invalid-input-response"],
					},
				});
				const res = await client.signIn.email({
					email: "test@test.com",
					password: "test123456",
					fetchOptions: {
						headers: {
							"x-captcha-response": "captcha-token",
						},
					},
				});

				expect(res.error?.status).toBe(403);
				expect(res.error?.code).toBe("VERIFICATION_FAILED");
				expect(res.error?.message).toBe("Captcha verification failed");
			});

			it("logs diagnostics without sensitive response fields", async () => {
				const log = vi.fn();
				const { client } = await getTestInstance({
					logger: { log },
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
						}),
					],
				});
				mockEntroFetch.mockResolvedValue({
					data: {
						success: false,
						"error-codes": ["invalid-input-response"],
						hostname: "example.com",
						action: "login",
						cdata: "private-custom-data",
						metadata: {
							ephemeral_id: "private-device-id",
						},
					},
				});

				await client.signIn.email({
					email: "test@test.com",
					password: "test123456",
					fetchOptions: {
						headers: {
							"x-captcha-response": "captcha-token",
						},
					},
				});

				expect(log).toHaveBeenCalledWith(
					"warn",
					"Cloudflare Turnstile verification failed",
					expect.objectContaining({
						provider: "cloudflare-turnstile",
						reason: "siteverify_rejected",
						errorCodes: ["invalid-input-response"],
						hostname: "example.com",
						action: "login",
					}),
				);

				const loggedDetails = log.mock.calls[0]?.[2];
				expect(loggedDetails).not.toHaveProperty("cdata");
				expect(loggedDetails).not.toHaveProperty("metadata");
			});
		});
	});

	describe("google-recaptcha", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({ provider: "google-recaptcha", secretKey: "xx-secret-key" }),
			],
		});

		it("Should successfully sign in users if they passed the CAPTCHA challenge", async () => {
			mockEntroFetch.mockClear();
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					challenge_ts: "2022-02-28T15:14:30.096Z",
					hostname: "example.com",
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
						"x-forwarded-for": "127.0.0.1",
					},
				},
			});

			expect(res.data?.user).toBeDefined();

			// Verify the auto-detected IP was sent to the provider
			expect(mockEntroFetch).toHaveBeenCalled();
			const fetchOptions = mockEntroFetch.mock.calls[0]![1];
			const body = new URLSearchParams(fetchOptions.body as string);
			expect(body.get("remoteip")).toBe("127.0.0.1");
		});

		/**
		 * The provider compares `remoteip` with the address that solved the
		 * challenge. The rate limit groups IPv6 visitors by their /64, and that
		 * network address is not the visitor's.
		 */
		it("sends the visitor's own IPv6 address, not the network the rate limit groups it under", async () => {
			mockEntroFetch.mockClear();
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					challenge_ts: "2022-02-28T15:14:30.096Z",
					hostname: "example.com",
				},
			});
			await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
						"x-forwarded-for": "2001:db8:abcd:12:1:2:3:4",
					},
				},
			});

			const fetchOptions = mockEntroFetch.mock.calls[0]![1];
			const body = new URLSearchParams(fetchOptions.body as string);
			expect(body.get("remoteip")).toBe(
				"2001:0db8:abcd:0012:0001:0002:0003:0004",
			);
		});

		it("Should return 500 if the call to /siteverify fails", async () => {
			mockEntroFetch.mockResolvedValue({
				error: "Failed to fetch",
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(500);
		});

		it("Should return 403 in case of a validation failure", async () => {
			mockEntroFetch.mockResolvedValue({
				data: {
					success: false,
					"error-codes": ["invalid-input-response"],
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "invalid-captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(403);
		});

		it("Should return 403 in case of a too low score (ReCAPTCHA v3)", async () => {
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					score: 0.4, // Default minScore is 0.5
					action: "yourAction",
					challenge_ts: "2022-02-28T15:14:30.096Z",
					hostname: "example.com",
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "low-score-captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(403);
		});
	});
	describe("hcaptcha", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "hcaptcha",
					secretKey: "xx-secret-key",
					siteKey: "xx-site-key",
				}),
			],
		});

		it("Should successfully sign in users if they passed the CAPTCHA challenge", async () => {
			mockEntroFetch.mockClear();
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					challenge_ts: "2022-02-28T15:14:30.096Z",
					hostname: "example.com",
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
						"x-forwarded-for": "127.0.0.1",
					},
				},
			});

			expect(res.data?.user).toBeDefined();

			// Verify the auto-detected IP was sent to the provider
			expect(mockEntroFetch).toHaveBeenCalled();
			const fetchOptions = mockEntroFetch.mock.calls[0]![1];
			const body = new URLSearchParams(fetchOptions.body as string);
			expect(body.get("remoteip")).toBe("127.0.0.1");
		});

		it("Should return 500 if the call to /siteverify fails", async () => {
			mockEntroFetch.mockResolvedValue({
				error: "Failed to fetch",
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(500);
		});

		it("Should return 403 in case of a validation failure", async () => {
			mockEntroFetch.mockResolvedValue({
				data: {
					success: false,
					"error-codes": ["invalid-input-response"],
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "invalid-captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(403);
		});
	});

	describe("captchafox", async () => {
		const { client } = await getTestInstance({
			plugins: [
				captcha({
					provider: "captchafox",
					secretKey: "xx-secret-key",
					siteKey: "xx-site-key",
				}),
			],
		});

		it("Should successfully sign in users if they passed the CAPTCHA challenge", async () => {
			mockEntroFetch.mockClear();
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					challenge_ts: "2022-02-28T15:14:30.096Z",
					hostname: "example.com",
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
						"x-forwarded-for": "127.0.0.1",
					},
				},
			});

			expect(res.data?.user).toBeDefined();

			// Verify the auto-detected IP was sent to the provider
			expect(mockEntroFetch).toHaveBeenCalled();
		});

		it("Should return 500 if the call to /siteverify fails", async () => {
			mockEntroFetch.mockResolvedValue({
				error: "Failed to fetch",
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(500);
		});

		it("Should return 403 in case of a validation failure", async () => {
			mockEntroFetch.mockResolvedValue({
				data: {
					success: false,
					"error-codes": ["invalid-input-response"],
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: {
					headers: {
						"x-captcha-response": "invalid-captcha-token",
					},
				},
			});

			expect(res.error?.status).toBe(403);
		});
	});

	describe("verification timeout", () => {
		const providerConfigs: CaptchaOptions[] = [
			{ provider: "cloudflare-turnstile", secretKey: "xx-secret-key" },
			{ provider: "google-recaptcha", secretKey: "xx-secret-key" },
			{ provider: "hcaptcha", secretKey: "xx-secret-key", siteKey: "xx-site" },
			{
				provider: "captchafox",
				secretKey: "xx-secret-key",
				siteKey: "xx-site",
			},
		];

		it.each(providerConfigs)(
			"$provider bounds the verification request with the shared timeout",
			async (config) => {
				mockEntroFetch.mockClear();
				mockEntroFetch.mockResolvedValue({
					data: { success: true, challenge_ts: "ts", hostname: "example.com" },
				});

				const { client } = await getTestInstance({
					plugins: [captcha(config)],
				});

				await client.signIn.email({
					email: "test@test.com",
					password: "test123456",
					fetchOptions: {
						headers: { "x-captcha-response": "captcha-token" },
					},
				});

				expect(mockEntroFetch).toHaveBeenCalled();
				const fetchOptions = mockEntroFetch.mock.calls[0]![1];
				expect(fetchOptions.timeout).toBe(CAPTCHA_VERIFY_TIMEOUT_MS);
			},
		);

		it.each(providerConfigs)(
			"$provider fails closed when the provider call times out",
			async (config) => {
				mockEntroFetch.mockClear();
				// entroFetch aborts on timeout, which surfaces as a thrown AbortError
				// rather than a resolved error response.
				mockEntroFetch.mockRejectedValue(
					new DOMException("The operation was aborted.", "AbortError"),
				);

				const { client } = await getTestInstance({
					plugins: [captcha(config)],
				});

				const res = await client.signIn.email({
					email: "test@test.com",
					password: "test123456",
					fetchOptions: {
						headers: { "x-captcha-response": "captcha-token" },
					},
				});

				// A timed-out provider must not let the request through.
				expect(res.error?.status).toBe(500);
				expect(res.data).toBeNull();
			},
		);
	});

	describe("exempt paths", () => {
		it("should not apply captcha to /sign-in/email-otp with default endpoints", async () => {
			let capturedOtp = "";

			const { client } = await getTestInstance(
				{
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
						}),
						emailOTP({
							async sendVerificationOTP({ otp }) {
								capturedOtp = otp;
							},
						}),
					],
				},
				{
					clientOptions: {
						plugins: [emailOTPClient()],
					},
				},
			);

			const send = await client.emailOtp.sendVerificationOtp({
				email: "test@test.com",
				type: "sign-in",
			});
			expect(send.data?.success).toBe(true);
			expect(capturedOtp).toHaveLength(6);

			const res = await client.signIn.emailOtp({
				email: "test@test.com",
				otp: capturedOtp,
			});

			// Captcha must be bypassed; the sign-in flow completes and yields a session.
			expect(res.error).toBeNull();
			expect(res.data?.token).toEqual(expect.any(String));
			expect(res.data?.user?.email).toBe("test@test.com");
		});

		it("should still apply captcha when /sign-in/email-otp is explicitly opted in", async () => {
			const { client } = await getTestInstance(
				{
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
							endpoints: ["/sign-in/email-otp"],
						}),
						emailOTP({
							sendVerificationOTP: async () => {},
						}),
					],
				},
				{
					clientOptions: {
						plugins: [emailOTPClient()],
					},
				},
			);

			const res = await client.signIn.emailOtp({
				email: "test@test.com",
				otp: "000000",
			});

			// Captcha middleware must short-circuit before the OTP is consulted.
			expect(res.error).toMatchObject({
				status: 400,
				code: "MISSING_RESPONSE",
			});
		});

		it("should still apply captcha when a protected pathname contains duplicate slashes", async () => {
			const { auth } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			});

			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/sign-in//email", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: "test@test.com",
						password: "test123456",
					}),
				}),
			);

			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});
		});

		it("should still apply captcha when a protected pathname has a trailing slash", async () => {
			const { auth } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			});

			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/sign-in/email/", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: "test@test.com",
						password: "test123456",
					}),
				}),
			);

			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});
		});

		it("should not treat partial endpoint paths as matches", async () => {
			const { client } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						endpoints: ["/sign-in"],
					}),
				],
			});

			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
			});

			expect(res.error).toBeNull();
			expect(res.data?.user?.email).toBe("test@test.com");
		});

		it("should not apply captcha to sub-routes of default protected endpoints", async () => {
			const { auth } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			});

			const res = await auth.handler(
				new Request(
					"http://localhost:3000/api/auth/sign-in/email/extra-segment",
					{
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({}),
					},
				),
			);

			expect(res.status).not.toBe(400);
		});
	});

	describe("an older name of a protected endpoint", () => {
		const askFor =
			(auth: { handler: (r: Request) => Promise<Response> }) =>
			(path: string, email: string) =>
				auth.handler(
					new Request(`http://localhost:3000/api/auth${path}`, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({ email }),
					}),
				);

		it("asks for the token on the email code plugin's older password code path too", async () => {
			const sent: string[] = [];
			const { auth, testUser } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						endpoints: ["/email-otp/request-password-reset"],
					}),
					emailOTP({
						sendVerificationOTP: async ({ email }) => {
							sent.push(email);
						},
					}),
				],
			});
			const ask = askFor(auth);

			const newer = await ask(
				"/email-otp/request-password-reset",
				testUser.email,
			);
			expect(newer.status).toBe(400);
			expect(await newer.json()).toMatchObject({ code: "MISSING_RESPONSE" });

			// The same request under the name it had before: the same refusal,
			// and no code mailed.
			const older = await ask("/forget-password/email-otp", testUser.email);
			expect(older.status).toBe(400);
			expect(await older.json()).toMatchObject({ code: "MISSING_RESPONSE" });
			expect(sent).toEqual([]);
		});

		it("leaves the older name alone when the newer one is not protected", async () => {
			const sent: string[] = [];
			const { auth, testUser } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
					emailOTP({
						sendVerificationOTP: async ({ email }) => {
							sent.push(email);
						},
					}),
				],
			});

			const older = await askFor(auth)(
				"/forget-password/email-otp",
				testUser.email,
			);
			expect(older.status).toBe(200);
			expect(sent).toEqual([testUser.email]);
		});
	});

	describe("wildcard endpoints", () => {
		it("should apply captcha to single-segment wildcard matches", async () => {
			const { auth } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						endpoints: ["/sign-in/*"],
					}),
				],
			});

			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/sign-in/email-otp", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({}),
				}),
			);

			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});
		});

		it("should not match nested routes with a single-segment wildcard", async () => {
			const { auth } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						endpoints: ["/sign-in/*"],
					}),
				],
			});

			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/sign-in/social/google", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({}),
				}),
			);

			expect(res.status).not.toBe(400);
		});

		it("should apply captcha to nested routes with a multi-segment wildcard", async () => {
			const { auth } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						endpoints: ["/sign-in/**"],
					}),
				],
			});

			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/sign-in/social/google", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({}),
				}),
			);

			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});
		});
	});

	describe("vercel-botid", () => {
		it.each(["/sign-up/email", "/sign-in/email", "/request-password-reset"])(
			"rejects bots on %s without a captcha token or secret key",
			async (path) => {
				const checkBotId = vi.fn(async () => ({ isBot: true }));
				const { auth } = await getTestInstance({
					plugins: [captcha({ provider: "vercel-botid", checkBotId })],
				});
				const res = await auth.handler(
					new Request(`http://localhost:3000/api/auth${path}`, {
						method: "POST",
					}),
				);

				expect(res.status).toBe(403);
				expect(await res.json()).toMatchObject({
					code: "VERIFICATION_FAILED",
				});
				expect(checkBotId).toHaveBeenCalledOnce();
			},
		);

		/**
		 * @see https://vercel.com/docs/botid/local-development-behavior
		 */
		it("rejects the SDK's development BAD-BOT verdict", async () => {
			const checkBotId = () =>
				vercelCheckBotId({ developmentOptions: { bypass: "BAD-BOT" } });
			const { auth } = await getTestInstance({
				plugins: [captcha({ provider: "vercel-botid", checkBotId })],
			});
			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/sign-in/email", {
					method: "POST",
				}),
			);

			expect(res.status).toBe(403);
			expect(await res.json()).toMatchObject({
				code: "VERIFICATION_FAILED",
			});
		});

		/**
		 * @see https://vercel.com/docs/botid/local-development-behavior
		 */
		it("allows the SDK's development HUMAN verdict without a captcha token", async () => {
			const checkBotId = vi.fn(() =>
				vercelCheckBotId({ developmentOptions: { bypass: "HUMAN" } }),
			);
			const { client, testUser } = await getTestInstance({
				plugins: [captcha({ provider: "vercel-botid", checkBotId })],
			});
			const res = await client.signIn.email({
				email: testUser.email,
				password: testUser.password,
			});

			expect(res.error).toBeNull();
			expect(res.data?.user).toBeDefined();
			expect(checkBotId).toHaveBeenCalledOnce();
		});

		it("allows a verified bot when custom validation opts in", async () => {
			const checkBotId = vi.fn(async () => ({
				isBot: true,
				isVerifiedBot: true,
				verifiedBotName: "trusted-agent",
			}));
			const { client, testUser } = await getTestInstance({
				plugins: [
					captcha({
						provider: "vercel-botid",
						checkBotId,
						validateRequest: ({ verification }) =>
							verification.isVerifiedBot === true &&
							verification.verifiedBotName === "trusted-agent",
					}),
				],
			});
			const res = await client.signIn.email({
				email: testUser.email,
				password: testUser.password,
			});

			expect(res.error).toBeNull();
			expect(res.data?.user).toBeDefined();
		});

		it("rejects a human when custom validation rejects the request", async () => {
			const checkBotId = vi.fn(async () => ({ isBot: false }));
			const { client } = await getTestInstance({
				plugins: [
					captcha({
						provider: "vercel-botid",
						checkBotId,
						validateRequest: () => false,
					}),
				],
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
			});

			expect(res.error?.status).toBe(403);
		});

		it("returns a generic 500 when the check fails", async () => {
			const checkBotId = vi.fn(async () => {
				throw new Error("private BotID failure");
			});
			const { client } = await getTestInstance({
				plugins: [captcha({ provider: "vercel-botid", checkBotId })],
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
			});

			expect(res.error?.status).toBe(500);
			expect(res.error?.code).toBe("UNKNOWN_ERROR");
			expect(res.error?.message).toBe("Something went wrong");
		});

		it("does not check routes outside the protected endpoints", async () => {
			const checkBotId = vi.fn(async () => ({ isBot: true }));
			const { auth } = await getTestInstance({
				plugins: [captcha({ provider: "vercel-botid", checkBotId })],
			});
			const res = await auth.handler(
				new Request("http://localhost:3000/api/auth/ok"),
			);

			expect(res.status).toBe(200);
			expect(checkBotId).not.toHaveBeenCalled();
		});

		it("fails closed when the check never resolves", async () => {
			vi.useFakeTimers();
			try {
				const checkBotId = () => new Promise<{ isBot: boolean }>(() => {});
				const { vercelBotId } = await import("./verify-handlers/vercel-botid");
				const resultPromise = vercelBotId({
					request: new Request("http://localhost/sign-in/email"),
					checkBotId,
				});
				const settled = vi.fn();
				void resultPromise.then(settled, settled);
				const assertion = expect(resultPromise).rejects.toThrow(
					"CAPTCHA service unavailable",
				);

				await vi.advanceTimersByTimeAsync(CAPTCHA_VERIFY_TIMEOUT_MS - 1);
				expect(settled).not.toHaveBeenCalled();
				await vi.advanceTimersByTimeAsync(1);

				await assertion;
				expect(settled).toHaveBeenCalledOnce();
			} finally {
				vi.useRealTimers();
			}
		});

		it("fails closed when custom validation never resolves", async () => {
			vi.useFakeTimers();
			try {
				const { vercelBotId } = await import("./verify-handlers/vercel-botid");
				const resultPromise = vercelBotId({
					request: new Request("http://localhost/sign-in/email"),
					checkBotId: async () => ({ isBot: false }),
					validateRequest: () => new Promise<boolean>(() => {}),
				});
				const settled = vi.fn();
				void resultPromise.then(settled, settled);
				const assertion = expect(resultPromise).rejects.toThrow(
					"CAPTCHA service unavailable",
				);

				await vi.advanceTimersByTimeAsync(CAPTCHA_VERIFY_TIMEOUT_MS - 1);
				expect(settled).not.toHaveBeenCalled();
				await vi.advanceTimersByTimeAsync(1);

				await assertion;
				expect(settled).toHaveBeenCalledOnce();
			} finally {
				vi.useRealTimers();
			}
		});
	});

	describe("action and hostname binding", async () => {
		it("rejects a Turnstile token whose action does not match expectedAction", async () => {
			const log = vi.fn();
			const { client } = await getTestInstance({
				logger: { log },
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						expectedAction: "login",
					}),
				],
			});
			mockEntroFetch.mockResolvedValue({
				data: { success: true, action: "signup", hostname: "myapp.com" },
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: { headers: { "x-captcha-response": "token" } },
			});
			expect(res.error?.status).toBe(403);
			expect(log).toHaveBeenCalledWith(
				"warn",
				"Cloudflare Turnstile verification failed",
				expect.objectContaining({
					provider: "cloudflare-turnstile",
					reason: "action_mismatch",
					expectedAction: "login",
					actualAction: "signup",
				}),
			);
		});

		it("rejects a Turnstile token from a hostname outside allowedHostnames", async () => {
			const log = vi.fn();
			const { client } = await getTestInstance({
				logger: { log },
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						allowedHostnames: ["myapp.com"],
					}),
				],
			});
			mockEntroFetch.mockResolvedValue({
				data: { success: true, hostname: "untrusted.example" },
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: { headers: { "x-captcha-response": "token" } },
			});
			expect(res.error?.status).toBe(403);
			expect(log).toHaveBeenCalledWith(
				"warn",
				"Cloudflare Turnstile verification failed",
				expect.objectContaining({
					provider: "cloudflare-turnstile",
					reason: "hostname_mismatch",
					allowedHostnames: ["myapp.com"],
					actualHostname: "untrusted.example",
				}),
			);
		});

		it("rejects a reCAPTCHA v3 token whose action does not match expectedAction", async () => {
			const { client } = await getTestInstance({
				plugins: [
					captcha({
						provider: "google-recaptcha",
						secretKey: "xx-secret-key",
						expectedAction: "login",
					}),
				],
			});
			mockEntroFetch.mockResolvedValue({
				data: {
					success: true,
					score: 0.9,
					action: "signup",
					hostname: "myapp.com",
					challenge_ts: "2022-02-28T15:14:30.096Z",
				},
			});
			const res = await client.signIn.email({
				email: "test@test.com",
				password: "test123456",
				fetchOptions: { headers: { "x-captcha-response": "token" } },
			});
			expect(res.error?.status).toBe(403);
		});

		it("accepts a token when action and hostname match", async () => {
			const { client, testUser } = await getTestInstance({
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						expectedAction: "login",
						allowedHostnames: ["myapp.com"],
					}),
				],
			});
			mockEntroFetch.mockResolvedValue({
				data: { success: true, action: "login", hostname: "myapp.com" },
			});
			const res = await client.signIn.email({
				email: testUser.email,
				password: testUser.password,
				fetchOptions: { headers: { "x-captcha-response": "token" } },
			});
			expect(res.error?.status).not.toBe(403);
		});
	});

	describe("basePath resolution from baseURL", () => {
		it("enforces captcha when baseURL includes a custom path without basePath", async () => {
			const { auth, testUser } = await getTestInstance({
				baseURL: "http://localhost:3000/custom/auth",
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			});

			const okRes = await auth.handler(
				new Request("http://localhost:3000/custom/auth/ok"),
			);
			expect(okRes.status).toBe(200);

			const missingTokenRes = await auth.handler(
				new Request("http://localhost:3000/custom/auth/sign-in/email", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
					}),
				}),
			);
			expect(missingTokenRes.status).toBe(400);
			expect(await missingTokenRes.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});

			mockEntroFetch.mockReset();
			mockEntroFetch.mockResolvedValueOnce({
				data: { success: true },
			});
			const validTokenRes = await auth.handler(
				new Request("http://localhost:3000/custom/auth/sign-in/email", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"x-captcha-response": "valid-token",
					},
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
					}),
				}),
			);
			expect(validTokenRes.status).toBe(200);
			expect(mockEntroFetch).toHaveBeenCalledTimes(1);
		});

		it("prefers the path embedded in baseURL over an explicit basePath", async () => {
			const { auth, testUser } = await getTestInstance({
				baseURL: "http://localhost:3000/from-url",
				basePath: "/from-option",
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			});

			const mountedRes = await auth.handler(
				new Request("http://localhost:3000/from-url/sign-in/email", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
					}),
				}),
			);
			expect(mountedRes.status).toBe(400);
			expect(await mountedRes.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});

			mockEntroFetch.mockClear();
			const unmountedRes = await auth.handler(
				new Request("http://localhost:3000/from-option/sign-in/email", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"x-captcha-response": "valid-token",
					},
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
					}),
				}),
			);
			expect(unmountedRes.status).toBe(404);
			expect(mockEntroFetch).not.toHaveBeenCalled();
		});

		it("handles trailing slashes in baseURL and basePath without a leading slash", async () => {
			const { auth: trailingAuth, testUser: trailingUser } =
				await getTestInstance({
					baseURL: "http://localhost:3000/custom/auth//",
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
						}),
					],
				});

			for (const url of [
				"http://localhost:3000/custom/auth/sign-in/email",
				"http://localhost:3000/custom/auth//sign-in/email",
			]) {
				const res = await trailingAuth.handler(
					new Request(url, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							email: trailingUser.email,
							password: trailingUser.password,
						}),
					}),
				);
				expect(res.status).toBe(400);
				expect(await res.json()).toMatchObject({
					code: "MISSING_RESPONSE",
				});
			}

			const { auth: noSlashAuth, testUser: noSlashUser } =
				await getTestInstance({
					basePath: "custom/auth",
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
						}),
					],
				});

			const noSlashRes = await noSlashAuth.handler(
				new Request("http://localhost:3000/custom/auth/sign-in/email", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: noSlashUser.email,
						password: noSlashUser.password,
					}),
				}),
			);
			expect(noSlashRes.status).toBe(400);
			expect(await noSlashRes.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});
		});

		it("handles root-mounted basePath values", async () => {
			for (const basePath of ["/", ""]) {
				const { auth, testUser } = await getTestInstance({
					basePath,
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
						}),
					],
				});

				const res = await auth.handler(
					new Request("http://localhost:3000/sign-in/email", {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({
							email: testUser.email,
							password: testUser.password,
						}),
					}),
				);
				expect(res.status).toBe(400);
				expect(await res.json()).toMatchObject({
					code: "MISSING_RESPONSE",
				});
			}
		});

		it("handles dynamic baseURL with a custom-path fallback", async () => {
			const { auth, testUser } = await getTestInstance({
				baseURL: {
					allowedHosts: ["tenant.example.com"],
					fallback: "http://localhost:3000/custom/auth",
				},
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
					}),
				],
			});

			const allowedRes = await auth.handler(
				new Request("https://tenant.example.com/api/auth/sign-in/email", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
					}),
				}),
			);
			expect(allowedRes.status).toBe(400);
			expect(await allowedRes.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});

			const fallbackRes = await auth.handler(
				new Request("http://unknown.example.com/custom/auth/sign-in/email", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
					}),
				}),
			);
			expect(fallbackRes.status).toBe(400);
			expect(await fallbackRes.json()).toMatchObject({
				code: "MISSING_RESPONSE",
			});
		});

		it.each(["/custom/auth/ok", "/custom/auth/*", "/o*"])(
			"verifies the configured endpoint %s under a custom mount",
			async (endpoint) => {
				const baseURL = "http://localhost:3000/custom/auth";
				const { auth } = await getTestInstance({
					baseURL,
					plugins: [
						captcha({
							provider: "cloudflare-turnstile",
							secretKey: "xx-secret-key",
							endpoints: [endpoint],
						}),
					],
				});

				mockEntroFetch.mockReset();
				mockEntroFetch.mockResolvedValueOnce({ data: { success: true } });
				const res = await auth.handler(
					new Request(`${baseURL}/ok`, {
						headers: { "x-captcha-response": "valid-token" },
					}),
				);
				expect(res.status).toBe(200);
				expect(mockEntroFetch).toHaveBeenCalledTimes(1);
			},
		);

		it("ignores requests outside the mounted basePath boundary", async () => {
			const { auth, testUser } = await getTestInstance({
				baseURL: "http://localhost:3000/auth",
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						endpoints: ["/**"],
					}),
				],
			});

			for (const url of [
				"http://localhost:3000/auth2/sign-in/email",
				"http://localhost:3000/sign-in/email",
			]) {
				mockEntroFetch.mockClear();
				const res = await auth.handler(
					new Request(url, {
						method: "POST",
						headers: {
							"content-type": "application/json",
							"x-captcha-response": "valid-token",
						},
						body: JSON.stringify({
							email: testUser.email,
							password: testUser.password,
						}),
					}),
				);
				expect(res.status).toBe(404);
				expect(mockEntroFetch).not.toHaveBeenCalled();
			}
		});
	});
});

describe("the hosted challenge page", async () => {
	const pageURL = `http://localhost:3000/api/auth${CAPTCHA_CHALLENGE_PATH}`;
	const instance = (siteKey: string | null) =>
		getTestInstance(
			{
				plugins: [
					captcha({
						provider: "cloudflare-turnstile",
						secretKey: "xx-secret-key",
						...(siteKey === null ? {} : { challengePage: { siteKey } }),
					}),
				],
			},
			{ disableTestUser: true },
		);

	it("is not served unless the application asks for it", async () => {
		const { auth } = await instance(null);
		const res = await auth.handler(new Request(pageURL));
		expect(res.status).toBe(404);
	});

	it("is not served for a provider it does not know", async () => {
		const { auth } = await getTestInstance(
			{
				plugins: [
					captcha({ provider: "hcaptcha", secretKey: "xx-secret-key" }),
				],
			},
			{ disableTestUser: true },
		);
		const res = await auth.handler(new Request(pageURL));
		expect(res.status).toBe(404);
	});

	it("serves a page with the site key and no inline script", async () => {
		const { auth } = await instance("0x4AAAAAAA-site-key");
		const res = await auth.handler(new Request(pageURL));
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/html");
		const html = await res.text();
		expect(html).toContain('data-sitekey="0x4AAAAAAA-site-key"');
		expect(html).toContain('<script src="?part=script"></script>');
		expect(html).toContain("https://challenges.cloudflare.com/turnstile/");
		// Every script and style comes from an address, so the page runs under
		// a policy that names origins only.
		expect(html).not.toMatch(/<script(?![^>]*\ssrc=)/);
		expect(html).not.toMatch(/<style|\sstyle=/);
	});

	it("does not let a site key write markup", async () => {
		const { auth } = await instance('"><script>alert(1)</script>');
		const html = await (await auth.handler(new Request(pageURL))).text();
		expect(html).not.toContain("<script>alert(1)</script>");
		expect(html).toContain("&quot;&gt;&lt;script&gt;");
	});

	it("serves the page's script from the same path", async () => {
		const { auth } = await instance("0x4AAAAAAA-site-key");
		const res = await auth.handler(new Request(`${pageURL}?part=script`));
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/javascript");
		expect(await res.text()).toBe(challengePageScript);
	});

	it("hands the widget's answers to the web view, and asks for the next token", async () => {
		const posted: unknown[] = [];
		const reset = vi.fn();
		let rendered:
			| { sitekey: string; callback: (token: string) => void }
			| undefined;
		let expire: (() => void) | undefined;
		const window: Record<string, unknown> = {
			ReactNativeWebView: {
				postMessage: (data: string) =>
					posted.push(readCaptchaChallengeMessage(data)),
			},
			turnstile: {
				render: (
					_element: unknown,
					options: {
						sitekey: string;
						callback: (token: string) => void;
						"expired-callback": () => void;
					},
				) => {
					rendered = options;
					expire = options["expired-callback"];
					return "widget-1";
				},
				reset,
			},
		};
		const document = {
			getElementById: (id: string) =>
				id === "challenge" ? { getAttribute: () => "the-site-key" } : null,
		};
		runInNewContext(challengePageScript, { window, document, JSON, String });

		expect(window.entroAuthCaptchaReady).toBeTypeOf("function");
		(window.entroAuthCaptchaReady as () => void)();
		expect(rendered?.sitekey).toBe("the-site-key");

		rendered?.callback("a-token");
		expect(posted).toEqual([{ type: "token", token: "a-token" }]);

		(window.entroAuthCaptchaReset as () => void)();
		expect(reset).toHaveBeenCalledWith("widget-1");

		expire?.();
		expect(posted.at(-1)).toEqual({ type: "expired" });
		expect(reset).toHaveBeenCalledTimes(2);
	});

	it("reads only the page's own messages", () => {
		expect(readCaptchaChallengeMessage('{"type":"token","token":"t"}')).toEqual(
			{ type: "token", token: "t" },
		);
		expect(
			readCaptchaChallengeMessage('{"type":"error","code":110200}'),
		).toEqual({ type: "error", code: "110200" });
		expect(readCaptchaChallengeMessage('{"type":"interactive"}')).toEqual({
			type: "interactive",
		});
		for (const other of [
			'{"type":"token"}',
			'{"type":"token","token":""}',
			'{"type":"something-else"}',
			"not json",
			"null",
			42,
			undefined,
		]) {
			expect(readCaptchaChallengeMessage(other)).toBeNull();
		}
	});
});
