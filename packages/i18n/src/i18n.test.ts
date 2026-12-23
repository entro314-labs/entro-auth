import * as agentAuthEntry from "@entro-auth/agent-auth";
import * as apiKeyEntry from "@entro-auth/api-key";
import * as cibaEntry from "@entro-auth/ciba";
import { BASE_ERROR_CODES } from "@entro-auth/core/error";
import * as dbscEntry from "@entro-auth/dbsc";
import * as opsisidEntry from "@entro-auth/opsisid";
import * as passkeyEntry from "@entro-auth/passkey";
import * as samlIdpEntry from "@entro-auth/saml-idp";
import * as ssoEntry from "@entro-auth/sso";
import * as clientPluginsEntry from "entro-auth/client/plugins";
import { emailOTPClient } from "entro-auth/client/plugins";
import * as pluginsEntry from "entro-auth/plugins";
import {
	emailOTP,
	organization,
	twoFactor,
	waitlist,
} from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { currentLocale, i18n } from ".";
import { i18nClient } from "./client";
import * as locales from "./locales";

const translations = {
	en: {
		USER_NOT_FOUND: "User not found",
		INVALID_EMAIL_OR_PASSWORD: "Invalid email or password",
		INVALID_PASSWORD: "Invalid password",
	},
	fr: {
		USER_NOT_FOUND: "Utilisateur non trouvé",
		INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe invalide",
		INVALID_PASSWORD: "Mot de passe invalide",
	},
	de: {
		USER_NOT_FOUND: "Benutzer nicht gefunden",
		INVALID_EMAIL_OR_PASSWORD: "Ungültige E-Mail oder Passwort",
	},
};

describe("i18n plugin", async () => {
	const { auth } = await getTestInstance({
		plugins: [
			i18n({
				translations,
				defaultLocale: "en",
				detection: ["header", "cookie"],
			}),
		],
	});

	describe("locale detection from Accept-Language header", () => {
		it("should translate error to French when Accept-Language is fr", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "fr",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.code).toBe("INVALID_EMAIL_OR_PASSWORD");
			expect(body.message).toBe("Email ou mot de passe invalide");
			expect(body.originalMessage).toBe("Invalid email or password");
		});

		it("should translate error to German when Accept-Language is de", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "de",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.code).toBe("INVALID_EMAIL_OR_PASSWORD");
			expect(body.message).toBe("Ungültige E-Mail oder Passwort");
		});

		it("should use default locale when Accept-Language is not available", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "es", // Spanish not in translations
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.code).toBe("INVALID_EMAIL_OR_PASSWORD");
			expect(body.message).toBe("Invalid email or password");
		});

		it("should handle quality values in Accept-Language", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "es;q=0.9, fr;q=0.8, en;q=0.7",
				},
				asResponse: true,
			});

			const body = await response.json();
			// Should fall through to French since Spanish is not available
			expect(body.message).toBe("Email ou mot de passe invalide");
		});

		it("should extract base locale from full locale code", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "fr-CA", // French Canadian
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.message).toBe("Email ou mot de passe invalide");
		});
	});

	describe("locale detection from cookie", () => {
		it("should use locale from cookie", async () => {
			const { auth: authWithCookie } = await getTestInstance({
				plugins: [
					i18n({
						translations,
						defaultLocale: "en",
						detection: ["cookie", "header"],
						localeCookie: "lang",
					}),
				],
			});

			const response = await authWithCookie.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					Cookie: "lang=fr",
					"Accept-Language": "de", // Should be ignored since cookie comes first
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.message).toBe("Email ou mot de passe invalide");
		});
	});

	describe("locale tags with a region", () => {
		const regional = {
			...translations,
			"pt-BR": { INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha inválidos (BR)" },
			pt: { INVALID_EMAIL_OR_PASSWORD: "E-mail ou palavra-passe inválidos" },
		};
		const messageFor = async (
			detection: ("header" | "cookie" | "callback")[],
			headers: Record<string, string>,
			getLocale?: () => string,
		) => {
			const { auth: instance } = await getTestInstance({
				plugins: [
					i18n({
						translations: regional,
						defaultLocale: "en",
						detection,
						...(getLocale ? { getLocale } : {}),
					}),
				],
			});
			const response = await instance.api.signInEmail({
				body: { email: "nonexistent@example.com", password: "wrongpassword" },
				headers,
				asResponse: true,
			});
			return ((await response.json()) as { message: string }).message;
		};

		it("falls back from a cookie's tag to its language", async () => {
			expect(await messageFor(["cookie"], { Cookie: "locale=fr-CA" })).toBe(
				"Email ou mot de passe invalide",
			);
		});

		it("does the same for a callback's tag", async () => {
			expect(await messageFor(["callback"], {}, () => "de_AT")).toBe(
				"Ungültige E-Mail oder Passwort",
			);
		});

		it("prefers a dictionary for the exact tag, in a cookie and in the header", async () => {
			expect(await messageFor(["cookie"], { Cookie: "locale=pt-BR" })).toBe(
				"E-mail ou senha inválidos (BR)",
			);
			expect(
				await messageFor(["header"], { "Accept-Language": "pt-BR, en;q=0.5" }),
			).toBe("E-mail ou senha inválidos (BR)");
			expect(
				await messageFor(["header"], { "Accept-Language": "pt-PT, en;q=0.5" }),
			).toBe("E-mail ou palavra-passe inválidos");
		});

		it("moves on to the next strategy when neither the tag nor its language is known", async () => {
			expect(
				await messageFor(["cookie", "header"], {
					Cookie: "locale=ja-JP",
					"Accept-Language": "fr",
				}),
			).toBe("Email ou mot de passe invalide");
		});
	});

	describe("fallback behavior", () => {
		it("should keep original message when translation is missing", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "de", // German doesn't have INVALID_PASSWORD
				},
				asResponse: true,
			});

			const body = await response.json();
			// This error code should still be translated (it exists in German)
			expect(body.message).toBe("Ungültige E-Mail oder Passwort");
		});

		it("should use default locale when no header or cookie", async () => {
			const response = await auth.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.message).toBe("Invalid email or password");
		});
	});

	describe("custom locale detection callback", () => {
		it("should use getLocale callback when callback strategy is enabled", async () => {
			const { client } = await getTestInstance({
				plugins: [
					i18n({
						translations,
						defaultLocale: "en",
						detection: ["callback"],
						getLocale: (ctx) => {
							return ctx.headers?.get("X-Custom-Locale") ?? null;
						},
					}),
				],
			});

			const { error } = await client.signIn.email({
				email: "nonexistent@example.com",
				password: "wrongpassword",
				fetchOptions: {
					headers: {
						"X-Custom-Locale": "fr",
					},
				},
			});

			expect(error!.message).toBe("Email ou mot de passe invalide");
		});

		/**
		 * @see https://github.com/better-auth/better-auth/issues/7805
		 */
		it("should call getLocale callback even when request is undefined (auth.api)", async () => {
			const { auth: authWithCallback } = await getTestInstance({
				plugins: [
					i18n({
						translations,
						defaultLocale: "en",
						detection: ["callback"],
						getLocale: () => {
							return "fr";
						},
					}),
				],
			});

			const response = await authWithCallback.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.code).toBe("INVALID_EMAIL_OR_PASSWORD");
			expect(body.message).toBe("Email ou mot de passe invalide");
		});
	});

	describe("non-error responses", () => {
		it("should not modify successful responses", async () => {
			const { signInWithTestUser, client } = await getTestInstance({
				plugins: [
					i18n({
						translations,
						defaultLocale: "en",
						detection: ["header"],
					}),
				],
			});

			const { runWithUser } = await signInWithTestUser();

			await runWithUser(async () => {
				const { data } = await client.getSession({
					fetchOptions: {
						headers: {
							"Accept-Language": "fr",
						},
					},
				});
				expect(data).toHaveProperty("session");
				expect(data).toHaveProperty("user");
			});
		});
	});

	describe("defaultLocale validation", () => {
		it("should use default 'en' locale when defaultLocale not provided and 'en' not available on translations", async () => {
			const translationsWithoutEn = {
				fr: {
					USER_NOT_FOUND: "Utilisateur non trouvé",
					INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe invalide",
				},
				de: {
					USER_NOT_FOUND: "Benutzer nicht gefunden",
					INVALID_EMAIL_OR_PASSWORD: "Ungültige E-Mail oder Passwort",
				},
			};

			const { auth: authWithoutEn } = await getTestInstance({
				plugins: [
					i18n({
						translations: translationsWithoutEn,
						detection: ["header"],
						// No defaultLocale specified
					}),
				],
			});

			// Should keep the original built-in English message because the
			// default locale resolves to "en" and no translations.en is provided.
			const response = await authWithoutEn.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				// No Accept-Language header
				asResponse: true,
			});

			const body = await response.json();
			expect(body.message).toBe("Invalid email or password");
		});

		it("should use specified defaultLocale when it exists in translations", async () => {
			const { auth: authWithCustomDefault } = await getTestInstance({
				plugins: [
					i18n({
						translations: {
							fr: {
								INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe invalide",
							},
							de: {
								INVALID_EMAIL_OR_PASSWORD: "Ungültige E-Mail oder Passwort",
							},
						},
						defaultLocale: "de",
						detection: ["header"],
					}),
				],
			});

			const response = await authWithCustomDefault.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.message).toBe("Ungültige E-Mail oder Passwort");
		});

		it("should use 'en' as default when available but not specified", async () => {
			const { auth: authWithEn } = await getTestInstance({
				plugins: [
					i18n({
						translations: {
							de: {
								INVALID_EMAIL_OR_PASSWORD: "Ungültige E-Mail oder Passwort",
							},
							en: {
								INVALID_EMAIL_OR_PASSWORD: "Invalid email or password",
							},
							fr: {
								INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe invalide",
							},
						},
						// No defaultLocale specified, should use 'en'
						detection: ["header"],
					}),
				],
			});

			const response = await authWithEn.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.message).toBe("Invalid email or password");
		});

		it("should throw error when translations object is empty", () => {
			expect(() => {
				i18n({
					translations: {} as any,
				});
			}).toThrow("i18n plugin: translations object is empty");
		});
	});

	describe("built-in locales", () => {
		it("should export all expected built-in locales", () => {
			const expectedLocales = [
				"ar",
				"bn",
				"de",
				"el",
				"en",
				"es",
				"fa",
				"fr",
				"hi",
				"id",
				"it",
				"ja",
				"ko",
				"nl",
				"pl",
				"pt",
				"ru",
				"sv",
				"th",
				"tr",
				"uk",
				"vi",
				"zh",
			];

			for (const locale of expectedLocales) {
				expect(locales).toHaveProperty(locale);
				expect(typeof (locales as Record<string, unknown>)[locale]).toBe(
					"object",
				);
			}
		});

		it("should translate errors using built-in locales", async () => {
			const { auth: authWithBuiltInLocales } = await getTestInstance({
				plugins: [
					i18n({
						translations: locales,
						defaultLocale: "en",
						detection: ["header"],
					}),
				],
			});

			const response = await authWithBuiltInLocales.api.signInEmail({
				body: {
					email: "nonexistent@example.com",
					password: "wrongpassword",
				},
				headers: {
					"Accept-Language": "fr",
				},
				asResponse: true,
			});

			const body = await response.json();
			expect(body.code).toBe("INVALID_EMAIL_OR_PASSWORD");
			expect(body.message).toBe(locales.fr.INVALID_EMAIL_OR_PASSWORD);
		});

		it("should contain common error codes in every built-in locale", () => {
			const requiredKeys = [
				"USER_NOT_FOUND",
				"INVALID_PASSWORD",
				"INVALID_EMAIL",
				"INVALID_EMAIL_OR_PASSWORD",
				"EMAIL_NOT_VERIFIED",
				"PASSWORD_TOO_SHORT",
				"PASSWORD_TOO_LONG",
				"USER_ALREADY_EXISTS",
				"SESSION_EXPIRED",
				"ACCOUNT_NOT_FOUND",
			];

			for (const [locale, dict] of Object.entries(locales)) {
				for (const key of requiredKeys) {
					expect(
						dict,
						`Locale "${locale}" is missing key "${key}"`,
					).toHaveProperty(key);
					expect(
						typeof (dict as Record<string, unknown>)[key],
						`Locale "${locale}" key "${key}" must be a non-empty string`,
					).toBe("string");
					const value = (dict as Record<string, string>)[key];
					expect(
						value?.length ?? 0,
						`Locale "${locale}" key "${key}" must not be empty`,
					).toBeGreaterThan(0);
				}
			}
		});
	});

	describe("plugin errors in the built-in locales", () => {
		// Every `*_ERROR_CODES` the plugins export, found by name, so that a
		// plugin's new codes are checked without being listed here.
		const exported = new Map<string, object>();
		for (const entry of [
			pluginsEntry,
			clientPluginsEntry,
			agentAuthEntry,
			apiKeyEntry,
			cibaEntry,
			dbscEntry,
			opsisidEntry,
			passkeyEntry,
			samlIdpEntry,
			ssoEntry,
		]) {
			for (const [name, value] of Object.entries(entry)) {
				if (name.endsWith("_ERROR_CODES") && typeof value === "object") {
					exported.set(name, value);
				}
			}
		}
		const codes = Object.keys(
			Object.assign({}, BASE_ERROR_CODES, ...exported.values()),
		);

		it("has an English message for every code a plugin exports", () => {
			for (const name of [
				"AGENT_AUTH_ERROR_CODES",
				"SIWE_ERROR_CODES",
				"HAVE_I_BEEN_PWNED_ERROR_CODES",
				"CAPTCHA_ERROR_CODES",
				"DBSC_ERROR_CODES",
				"OPSISID_ERROR_CODES",
				"SAML_IDP_ERROR_CODES",
				"SSO_ERROR_CODES",
			]) {
				expect(exported.has(name), name).toBe(true);
			}
			for (const [name, plugin] of exported) {
				for (const code of Object.keys(plugin)) {
					expect(
						locales.en[code]?.trim().length,
						`The English pack has no message for ${name}.${code}`,
					).toBeGreaterThan(0);
				}
			}
		});

		it("has a message for every code of the library and its plugins in every locale", () => {
			expect(codes.length).toBeGreaterThan(385);
			expect(codes).toContain("DOMAIN_VERIFIED");
			for (const [locale, dict] of Object.entries(locales)) {
				for (const code of codes) {
					const message = (dict as Record<string, string | undefined>)[code];
					expect(
						message?.trim().length,
						`Locale "${locale}" has no message for "${code}"`,
					).toBeGreaterThan(0);
				}
			}
		});

		it("answers an organization refusal in the language asked for", async () => {
			const { auth: instance, signInWithTestUser } = await getTestInstance({
				plugins: [
					organization(),
					i18n({ translations: locales, defaultLocale: "en" }),
				],
			});
			const { headers } = await signInWithTestUser();
			headers.set("Accept-Language", "el");
			const response = await instance.api.getFullOrganization({
				query: { organizationId: "no-such-organization" },
				headers,
				asResponse: true,
			});
			const body = (await response.json()) as { code: string; message: string };
			expect(body.code).toBe("ORGANIZATION_NOT_FOUND");
			expect(body.message).toBe(locales.el.ORGANIZATION_NOT_FOUND);
			expect(body.message).not.toBe(locales.en.ORGANIZATION_NOT_FOUND);
		});

		it("answers an agent auth error in the language asked for, beside its protocol's error field", async () => {
			const { auth: instance } = await getTestInstance({
				plugins: [
					agentAuthEntry.agentAuth({}),
					i18n({ translations: locales, defaultLocale: "en" }),
				],
			});
			const response = await instance.handler(
				new Request("http://localhost:3000/api/auth/agent/device/code", {
					method: "POST",
					headers: {
						"Accept-Language": "el",
						"Content-Type": "application/json",
						Origin: "http://localhost:3000",
					},
					body: JSON.stringify({ agent_id: "unknown" }),
				}),
			);
			expect(await response.json()).toEqual({
				error: "unauthorized",
				code: "UNAUTHORIZED_SESSION",
				message: locales.el.UNAUTHORIZED_SESSION,
				originalMessage:
					agentAuthEntry.AGENT_AUTH_ERROR_CODES.UNAUTHORIZED_SESSION.message,
			});
		});

		it("answers a wrong emailed code in the language asked for", async () => {
			const { auth: instance, testUser } = await getTestInstance({
				plugins: [
					emailOTP({ async sendVerificationOTP() {} }),
					i18n({ translations: locales, defaultLocale: "en" }),
				],
			});
			await instance.api.sendVerificationOTP({
				body: { email: testUser.email, type: "sign-in" },
			});
			const response = await instance.api.signInEmailOTP({
				body: { email: testUser.email, otp: "000000" },
				headers: { "Accept-Language": "de" },
				asResponse: true,
			});
			const body = (await response.json()) as { code: string; message: string };
			expect(body.code).toBe("INVALID_OTP");
			expect(body.message).toBe(locales.de.INVALID_OTP);
			expect(body.message).not.toBe(locales.en.INVALID_OTP);
		});

		it("answers a wrong authenticator code in the language asked for", async () => {
			const {
				auth: instance,
				testUser,
				signInWithTestUser,
			} = await getTestInstance({
				plugins: [
					twoFactor(),
					i18n({ translations: locales, defaultLocale: "en" }),
				],
			});
			const { headers } = await signInWithTestUser();
			await instance.api.enableTwoFactor({
				body: { password: testUser.password },
				headers,
			});
			headers.set("Accept-Language", "el");
			const response = await instance.api.verifyTOTP({
				body: { code: "000000" },
				headers,
				asResponse: true,
			});
			const body = (await response.json()) as { code: string; message: string };
			expect(body.code).toBe("INVALID_CODE");
			expect(body.message).toBe(locales.el.INVALID_CODE);
			expect(body.message).not.toBe(locales.en.INVALID_CODE);
		});

		/**
		 * The two-factor plugin refuses `/renew-session` for an account with
		 * two-factor on from a before hook, before the endpoint runs. An error
		 * thrown there ends the request without after hooks, which is where
		 * the translation happens, so it used to stay in English.
		 */
		it("translates a refusal that a before hook throws, over HTTP and for a direct call", async () => {
			const {
				auth: instance,
				testUser,
				signInWithTestUser,
			} = await getTestInstance({
				plugins: [
					twoFactor({ skipVerificationOnEnable: true }),
					i18n({ translations: locales, defaultLocale: "en" }),
				],
			});
			const { headers } = await signInWithTestUser();
			const enabled = await instance.api.enableTwoFactor({
				body: { password: testUser.password },
				headers,
				asResponse: true,
			});
			const cookie = enabled.headers
				.getSetCookie()
				.map((entry) => entry.split(";")[0] ?? "")
				.filter((entry) => entry.startsWith("entro-auth.session_token="))
				.join("; ");

			const overHttp = await instance.handler(
				new Request("http://localhost:3000/api/auth/renew-session", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						origin: "http://localhost:3000",
						"accept-language": "de",
						cookie,
					},
					body: JSON.stringify({ password: testUser.password }),
				}),
			);
			expect(overHttp.status).toBe(403);
			expect(await overHttp.json()).toMatchObject({
				code: "SECOND_FACTOR_REQUIRED",
				message: locales.de.SECOND_FACTOR_REQUIRED,
			});

			await expect(
				instance.api.renewSession({
					body: { password: testUser.password },
					headers: { cookie, "accept-language": "el" },
				}),
			).rejects.toMatchObject({
				body: {
					code: "SECOND_FACTOR_REQUIRED",
					message: locales.el.SECOND_FACTOR_REQUIRED,
				},
			});
		});
	});

	/**
	 * The rate limiter and the origin check answer before any endpoint, where
	 * no hook runs; the plugin translates those from the response itself.
	 */
	describe("refusals before an endpoint", () => {
		it("translates the rate limiter's answer", async () => {
			const { auth: instance } = await getTestInstance({
				rateLimit: { enabled: true, window: 60, max: 2 },
				plugins: [i18n({ translations: locales, defaultLocale: "en" })],
			});
			const ask = () =>
				instance.handler(
					new Request("http://localhost:3000/api/auth/ok", {
						headers: { "accept-language": "de" },
					}),
				);
			await ask();
			await ask();
			const limited = await ask();
			expect(limited.status).toBe(429);
			expect(limited.headers.get("x-retry-after")).toEqual(expect.any(String));
			expect(await limited.json()).toMatchObject({
				code: "TOO_MANY_REQUESTS",
				message: locales.de.TOO_MANY_REQUESTS,
			});
		});

		it("translates a plugin's refusal from onRequest", async () => {
			const { auth: instance } = await getTestInstance({
				plugins: [
					pluginsEntry.captcha({
						provider: "cloudflare-turnstile",
						secretKey: "test-secret",
					}),
					i18n({ translations: locales, defaultLocale: "en" }),
				],
			});
			const refused = await instance.handler(
				new Request("http://localhost:3000/api/auth/sign-up/email", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"accept-language": "el",
					},
					body: JSON.stringify({
						email: "captcha@example.com",
						password: "password1234",
						name: "Captcha",
					}),
				}),
			);
			expect(refused.status).toBe(400);
			expect(await refused.json()).toMatchObject({
				code: "MISSING_RESPONSE",
				message: locales.el.MISSING_RESPONSE,
			});
		});

		it("translates the origin check's refusal, from a cookie when that is the strategy", async () => {
			const { auth: instance, testUser } = await getTestInstance({
				advanced: { disableOriginCheck: false },
				plugins: [
					i18n({
						translations: locales,
						defaultLocale: "en",
						detection: ["cookie"],
					}),
				],
			});
			const refused = await instance.handler(
				new Request("http://localhost:3000/api/auth/sign-in/email", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						origin: "http://localhost:3000",
						cookie: "locale=el",
					},
					body: JSON.stringify({
						email: testUser.email,
						password: testUser.password,
						callbackURL: "https://elsewhere.example/landing",
					}),
				}),
			);
			expect(refused.status).toBe(403);
			expect(await refused.json()).toMatchObject({
				code: "INVALID_CALLBACK_URL",
				message: locales.el.INVALID_CALLBACK_URL,
			});
		});

		it("leaves an endpoint's answer as its own hook translated it", async () => {
			const {
				auth: instance,
				signInWithTestUser,
				db,
				testUser,
			} = await getTestInstance({
				user: {
					additionalFields: { locale: { type: "string", required: false } },
				},
				plugins: [
					i18n({
						translations: locales,
						defaultLocale: "en",
						detection: ["session", "header"],
					}),
				],
			});
			const { headers } = await signInWithTestUser();
			await db.update({
				model: "user",
				where: [{ field: "email", value: testUser.email }],
				update: { locale: "el" },
			});
			// The account says Greek; the browser says German. The endpoint's
			// hook knows the account, and its choice is not translated again.
			const refused = await instance.handler(
				new Request("http://localhost:3000/api/auth/change-password", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						origin: "http://localhost:3000",
						"accept-language": "de",
						cookie: headers.get("cookie") ?? "",
					},
					body: JSON.stringify({
						currentPassword: "not the password",
						newPassword: "another-password-123",
					}),
				}),
			);
			expect(await refused.json()).toMatchObject({
				code: "INVALID_PASSWORD",
				message: locales.el.INVALID_PASSWORD,
			});
		});
	});
});

describe("a refusal that carries more than its words", async () => {
	const { auth, signInWithTestUser, testUser } = await getTestInstance({
		user: { deleteUser: { enabled: true } },
		plugins: [
			i18n({ translations: locales, defaultLocale: "en" }),
			organization({ confirmSoleOwnerDeletion: true }),
		],
	});

	it("is translated with the rest of its body kept", async () => {
		const { headers } = await signInWithTestUser();
		const created = await auth.api.createOrganization({
			body: { name: "Kept", slug: "kept" },
			headers,
		});
		headers.set("accept-language", "el");
		const refused = await auth.handler(
			new Request("http://localhost:3000/api/auth/delete-user", {
				method: "POST",
				headers: {
					...Object.fromEntries(headers),
					"content-type": "application/json",
					origin: "http://localhost:3000",
				},
				body: JSON.stringify({ password: testUser.password }),
			}),
		);
		expect(await refused.json()).toMatchObject({
			code: "YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION",
			message: locales.el.YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION,
			organizations: [{ id: created?.id, name: "Kept", slug: "kept" }],
		});
	});
});

describe("the page's language as one setting", async () => {
	let pageLocale: string | null = "fr";
	const mailed: string[] = [];
	const { client, testUser } = await getTestInstance(
		{
			plugins: [
				i18n({ translations, defaultLocale: "en" }),
				emailOTP({
					async sendVerificationOTP() {
						mailed.push(await currentLocale());
					},
				}),
			],
		},
		{
			clientOptions: {
				plugins: [i18nClient({ locale: () => pageLocale }), emailOTPClient()],
			},
		},
	);

	it("sends the language the client was given, and the refusal comes back in it", async () => {
		pageLocale = "fr";
		const { error } = await client.signIn.email({
			email: testUser.email,
			password: "not the password",
		});
		expect(error?.message).toBe(translations.fr.INVALID_EMAIL_OR_PASSWORD);

		pageLocale = "de-AT";
		const second = await client.signIn.email({
			email: testUser.email,
			password: "not the password",
		});
		expect(second.error?.message).toBe(
			translations.de.INVALID_EMAIL_OR_PASSWORD,
		);
	});

	it("gives a mail callback the locale the plugin resolved for the request", async () => {
		pageLocale = "fr";
		await client.emailOtp.sendVerificationOtp({
			email: testUser.email,
			type: "sign-in",
		});
		pageLocale = null;
		await client.emailOtp.sendVerificationOtp({
			email: testUser.email,
			type: "sign-in",
		});
		expect(mailed).toEqual(["fr", "en"]);
	});

	it("says so when it is asked outside a request", async () => {
		await expect(currentLocale()).rejects.toThrow(/outside a request/);
	});
});
