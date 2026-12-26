import type { GoogleProfile } from "@entro-auth/core/social-providers";
import { base32 } from "@entro-auth/core/utils/base32";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAuthMiddleware, getSessionFromCtx } from "../../api";
import { createEmailVerificationToken } from "../../api/routes/email-verification";
import {
	getSignedCookie,
	parseCookies,
	parseSetCookieHeader,
} from "../../cookies";
import { signJWT, symmetricEncodeJWT } from "../../crypto";
import { withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthPlugin } from "../../types";
import { additionalEmails } from "../additional-emails";
import { admin } from "../admin";
import { anonymous } from "../anonymous";
import { auditLog } from "../audit-log";
import { deviceAuthorization } from "../device-authorization";
import { emailOTP } from "../email-otp";
import { jwt } from "../jwt";
import { magicLink } from "../magic-link";
import { multiSession } from "../multi-session";
import { oneTap } from "../one-tap";
import { oneTimeToken } from "../one-time-token";
import { organization } from "../organization";
import { phoneNumber } from "../phone-number";
import { siwe } from "../siwe";
import { twoFactor } from "../two-factor";
import { username } from "../username";
import { waitlist } from "../waitlist";
import { bearer } from ".";

/**
 * Requests that carry the bearer token of one person (X) and the cookies of
 * another (Y), sent to every endpoint. Whatever the endpoint does, it does it
 * for X:
 *
 * 1. the response neither sets nor expires a cookie of Y's;
 * 2. nothing of Y's in the store changes;
 * 3. the person acted on, or answered with, is X.
 *
 * An endpoint is in `rows`, with a request that succeeds, or in
 * `WITHOUT_SESSION`, with why there is none. A new endpoint has to be put in
 * one of the two.
 */
const BASE = "http://localhost:3000";
const SECRET = "a-secret-that-is-at-least-32-characters-long";
const PASSWORD = "password1234";
const X = "x@test.com";
const Y = "y@test.com";
const Z = "z@test.com";

type Data = Record<string, unknown>;

async function createWorld(hookFirst = false) {
	const sent: Record<string, string> = {};
	/** The session tokens that hooks behind the bearer plugin read. */
	const seen: unknown[] = [];
	const readsLater = {
		id: "reads-session-later",
		hooks: {
			before: [
				{
					matcher: () => true,
					handler: createAuthMiddleware(async (ctx) => {
						const { name } = ctx.context.authCookies.sessionToken;
						seen.push(await getSignedCookie(ctx, name));
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
	const reads = {
		id: "reads-session",
		hooks: {
			before: [
				{
					matcher: () => hookFirst,
					handler: createAuthMiddleware(async (ctx) => {
						if (ctx.headers?.has("authorization")) await getSessionFromCtx(ctx);
					}),
				},
			],
		},
	} satisfies EntroAuthPlugin;
	const instance = await getTestInstance(
		{
			secret: SECRET,
			session: {
				cookieCache: { enabled: true },
				additionalFields: { theme: { type: "string", required: false } },
			},
			account: { storeAccountCookie: true, encryptOAuthTokens: false },
			emailAndPassword: {
				enabled: true,
				allowSetPassword: true,
				password: {
					hash: async (password) => `hashed:${password}`,
					verify: async ({ hash, password }) => hash === `hashed:${password}`,
				},
				sendResetPassword: async ({ token }) => {
					sent.reset = token;
				},
			},
			emailVerification: {
				sendVerificationEmail: async ({ token }) => {
					sent.verification = token;
				},
			},
			user: {
				changeEmail: { enabled: true },
				deleteUser: {
					enabled: true,
					sendDeleteAccountVerification: async ({ token }) => {
						sent.deletion = token;
					},
				},
			},
			socialProviders: {
				google: {
					clientId: "id",
					clientSecret: "secret",
					verifyIdToken: async () => true,
					refreshAccessToken: async () => ({
						accessToken: "new-access-token",
						refreshToken: "new-refresh-token",
						accessTokenExpiresAt: new Date(Date.now() + 3_600_000),
					}),
					getUserInfo: async ({ idToken }) => {
						const person: { sub: string; email: string } = JSON.parse(
							atob(idToken?.split(".")[1] ?? "") ||
								JSON.stringify({ sub: "google-x", email: X }),
						);
						return {
							user: { name: "N", email: person.email, emailVerified: true },
							data: { ...person, name: "N" } as GoogleProfile,
						};
					},
				},
			},
			plugins: [
				reads,
				// Ahead of the organization plugin, whose endpoint for accepting an
				// invitation has the same name and takes the place of this one's.
				waitlist({
					signUp: "open",
					sendInvitation: async () => {},
					canManage: (user) => {
						sent.manager = user.id;
						return true;
					},
				}),
				bearer(),
				readsLater,
				multiSession(),
				organization({
					teams: { enabled: true, defaultTeam: { enabled: false } },
					sendInvitationEmail: async () => {},
				}),
				twoFactor({
					otpOptions: {
						sendOTP: async ({ otp }) => {
							sent.secondStep = otp;
						},
					},
				}),
				admin(),
				phoneNumber({
					sendOTP: ({ code }) => {
						sent.phone = code;
					},
					sendPasswordResetOTP: ({ code }) => {
						sent.phoneReset = code;
					},
				}),
				username(),
				emailOTP({
					changeEmail: { enabled: true },
					sendVerificationOTP: async ({ otp }) => {
						sent.emailOTP = otp;
					},
				}),
				magicLink({
					sendMagicLink: async ({ token }) => {
						sent.magicLink = token;
					},
				}),
				oneTimeToken(),
				anonymous(),
				deviceAuthorization(),
				jwt(),
				auditLog(),
				siwe({
					domain: "localhost:3000",
					getNonce: async () => "A1b2C3d4E5f6G7h8J",
					verifyMessage: async () => true,
				}),
				additionalEmails({
					sendVerificationCode: async ({ code }) => {
						sent.additional = code;
					},
				}),
				oneTap(),
			],
		},
		{ disableTestUser: true },
	);
	const { auth, db } = instance;
	const call = (path: string, headers: Headers, body?: Data) => {
		const all = new Headers(headers);
		all.set("origin", BASE);
		if (body) all.set("content-type", "application/json");
		return auth.handler(
			new Request(`${BASE}/api/auth${path}`, {
				method: body ? "POST" : "GET",
				headers: all,
				body: body && JSON.stringify(body),
			}),
		);
	};

	const join = async (email: string, rememberMe = true) => {
		const response = await call("/sign-up/email", new Headers(), {
			email,
			password: PASSWORD,
			name: email,
			username: email.split("@")[0]?.repeat(4),
			rememberMe,
		});
		expect(response.status).toBe(200);
		const { user } = await response.clone().json();
		await db.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { emailVerified: true },
		});
		const google = await db.create({
			model: "account",
			data: {
				userId: user.id,
				providerId: "google",
				accountId: `google-${email.split("@")[0]}`,
				accessToken: "old-access-token",
				refreshToken: "old-refresh-token",
				accessTokenExpiresAt: new Date(Date.now() - 1000),
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});
		const token = response.headers.get("set-auth-token") ?? "";
		return {
			response,
			id: String(user.id),
			email,
			token: decodeURIComponent(token).split(".")[0] ?? "",
			bearer: new Headers({ authorization: `Bearer ${token}` }),
			google: String(google.id),
		};
	};
	const z = await join(Z);
	const x = await join(X);
	await db.update({
		model: "user",
		where: [{ field: "id", value: x.id }],
		update: { role: "admin" },
	});
	const y = await join(Y, false);
	const home = async (who: typeof x, slug: string) => {
		const created = await call("/organization/create", who.bearer, {
			name: slug,
			slug,
		});
		const { id } = await created.json();
		const team = await call("/organization/create-team", who.bearer, {
			name: `${slug}-team`,
			organizationId: id,
		});
		return {
			organizationId: String(id),
			teamId: String((await team.json()).id),
		};
	};
	const xs = await home(x, "xs");
	const ys = await home(y, "ys");

	// Everything a browser signed in as Y may hold.
	const browser = withCookies(y.response);
	const cache = await call("/get-session", browser);
	const cookies = withCookies(cache, browser);
	const trustId = "trust-device-of-y";
	await db.create({
		model: "verification",
		data: {
			identifier: trustId,
			value: y.id,
			expiresAt: new Date(Date.now() + 3_600_000),
			createdAt: new Date(),
			updatedAt: new Date(),
		},
	});
	const trust = `${await createHMAC("SHA-256", "base64urlnopad").sign(SECRET, `${y.id}!${trustId}`)}!${trustId}`;
	const signature = await createHMAC("SHA-256", "base64").sign(SECRET, trust);
	const accountCookie = await symmetricEncodeJWT(
		{ id: y.google, userId: y.id, providerId: "google", accountId: "google-y" },
		SECRET,
		"entro-auth-account",
	);
	cookies.set(
		"cookie",
		[
			cookies.get("cookie"),
			`entro-auth.trust_device=${encodeURIComponent(`${trust}.${signature}`)}`,
			`entro-auth.account_data=${accountCookie}`,
		].join("; "),
	);
	const names = [...parseCookies(cookies.get("cookie") ?? "").keys()];
	for (const part of [
		"session_token",
		"session_data",
		"dont_remember",
		"_multi-",
		"trust_device",
		"account_data",
	]) {
		expect(
			names.some((name) => name.includes(part)),
			part,
		).toBe(true);
	}
	const mixed = new Headers(cookies);
	mixed.set("authorization", x.bearer.get("authorization") ?? "");

	/** What the store has of a person. */
	const stored = async (who: { id: string; email: string }) => {
		const of = async (model: string, field: string, value: string) =>
			(await db.findMany<Data>({ model, where: [{ field, value }] })).sort(
				(a, b) => String(a.id).localeCompare(String(b.id)),
			);
		const rows: Record<string, string> = {};
		for (const [model, field, value] of [
			["user", "id", who.id],
			["session", "userId", who.id],
			["account", "userId", who.id],
			["twoFactor", "userId", who.id],
			["member", "userId", who.id],
			["teamMember", "userId", who.id],
			["userEmail", "userId", who.id],
			["invitation", "inviterId", who.id],
			// A trusted device, for one.
			["verification", "value", who.id],
		] as const) {
			rows[model] = JSON.stringify(await of(model, field, value));
		}
		return rows;
	};
	return {
		instance,
		db,
		call,
		sent,
		seen,
		x,
		y,
		z,
		xs,
		ys,
		mixed,
		names,
		stored,
	};
}

type World = Awaited<ReturnType<typeof createWorld>>;
type Sent = { body?: Data; query?: string };

interface Row {
	/** Prepares the world, as X or outside a mixed request, and the request. */
	send?: (world: World) => Sent | Promise<Sent>;
	/** Why the response may set Y's cookies. */
	cookies?: string;
	/** Why Y is named in the answer. */
	answersY?: string;
	/** Why something of Y's changes in the store. */
	changesY?: string;
	/** Where neither the answer nor the store shows X: what else does. */
	shows?: (world: World, response: Response, text: string) => unknown;
}

const SIGNS_IN =
	"signs somebody in, which gives this browser the new session in Y's place";
const SWITCHES = "switches this browser to another session, as was asked";
const DEVICE =
	"acts on the sessions this device holds a cookie for, whoever is active";

const asX = async (world: World, path: string, body?: Data) => {
	const response = await world.call(path, world.x.bearer, body);
	expect(`${path} ${response.status}`).toBe(`${path} 200`);
	return response.json();
};
const ok = (_: World, response: Response) => response.ok;
const member = async (world: World, organizationId: string, who = world.z) =>
	world.instance.auth.api.addMember({
		body: { userId: who.id, role: "member", organizationId },
	});
const invite = (world: World, email = Z, extra: Data = {}) =>
	asX(world, "/organization/invite-member", {
		email,
		role: "member",
		organizationId: world.xs.organizationId,
		...extra,
	});
/** Z, who owns an organization, invites X. */
const invited = async (world: World) => {
	const created = await world.call("/organization/create", world.z.bearer, {
		name: "zs",
		slug: "zs",
	});
	const { id } = await created.json();
	const response = await world.call(
		"/organization/invite-member",
		world.z.bearer,
		{ email: X, role: "member", organizationId: id },
	);
	return (await response.json()).id;
};
const secondStep = async (world: World) => {
	const { totpURI, backupCodes } = await asX(world, "/two-factor/enable", {
		password: PASSWORD,
	});
	await world.db.update({
		model: "user",
		where: [{ field: "id", value: world.x.id }],
		update: { twoFactorEnabled: true },
	});
	return { totpURI: String(totpURI), backupCodes: backupCodes as string[] };
};
const totp = async (world: World) => {
	const { totpURI } = await secondStep(world);
	const secret = new URL(totpURI).searchParams.get("secret") ?? "";
	return world.instance.auth.api.generateTOTP({
		body: { secret: new TextDecoder().decode(base32.decode(secret)) },
	});
};
const idToken = (sub: string, email: string) =>
	signJWT({ sub, email, email_verified: true, name: "N" }, "not-verified-here");
const deviceCode = async (world: World) => {
	const response = await world.call("/device/code", new Headers(), {
		client_id: "device",
	});
	return response.json();
};
const org = (world: World) => ({ organizationId: world.xs.organizationId });
const orgQuery = (world: World) => ({
	query: `?organizationId=${world.xs.organizationId}`,
});
const target = (world: World) => ({ body: { userId: world.z.id } });

const rows: Record<string, Row> = {
	"/get-session": {},
	"/list-sessions": {},
	"/list-devices": {
		shows: (_, __, text) => JSON.parse(text).length === 1,
	},
	"/list-accounts": {},
	"/account-info": {
		send: ({ x }) => ({ query: `?accountId=${x.google}` }),
		shows: (_, __, text) => text.includes("google-x"),
	},
	"/get-access-token": {
		send: ({ x }) => ({ body: { accountId: x.google } }),
	},
	"/refresh-token": { send: ({ x }) => ({ body: { accountId: x.google } }) },
	"/link-social": {
		send: async () => ({
			body: {
				provider: "google",
				idToken: { token: await idToken("google-x-2", X) },
			},
		}),
	},
	"/unlink-account": { send: ({ x }) => ({ body: { accountId: x.google } }) },
	"/update-user": { send: () => ({ body: { name: "changed" } }) },
	"/update-session": { send: () => ({ body: { theme: "dark" } }) },
	"/change-email": {
		send: () => ({ body: { newEmail: "new@test.com" } }),
		shows: ({ sent }) => sent.verification,
	},
	"/change-password": {
		send: () => ({
			body: {
				currentPassword: PASSWORD,
				newPassword: "another-password",
				revokeOtherSessions: true,
			},
		}),
	},
	"/set-password": {
		send: async ({ db, x }) => {
			await db.delete({
				model: "account",
				where: [
					{ field: "userId", value: x.id },
					{ field: "providerId", value: "credential" },
				],
			});
			return { body: { newPassword: "first-password" } };
		},
	},
	"/verify-password": {
		send: async ({ db, x }) => {
			// Only X's: Y's session would be refused.
			await db.update({
				model: "account",
				where: [
					{ field: "userId", value: x.id },
					{ field: "providerId", value: "credential" },
				],
				update: { password: "hashed:only-of-x" },
			});
			return { body: { password: "only-of-x" } };
		},
		shows: ok,
	},
	"/renew-session": { send: () => ({ body: { password: PASSWORD } }) },
	"/revoke-session": { send: ({ x }) => ({ body: { token: x.token } }) },
	"/revoke-sessions": { send: () => ({ body: {} }) },
	"/revoke-other-sessions": {
		send: async (world) => {
			await world.call("/sign-in/email", new Headers(), {
				email: X,
				password: PASSWORD,
			});
			return { body: {} };
		},
	},
	"/sign-out": { send: () => ({ body: {} }) },
	"/delete-user": {
		send: () => ({ body: { password: PASSWORD } }),
		shows: ({ sent }) => sent.deletion,
	},
	"/delete-user/callback": {
		send: async (world) => {
			await asX(world, "/delete-user", { password: PASSWORD });
			return { query: `?token=${world.sent.deletion}` };
		},
	},
	"/delete-anonymous-user": {
		send: async ({ db, x }) => {
			await db.update({
				model: "user",
				where: [{ field: "id", value: x.id }],
				update: { isAnonymous: true },
			});
			return { body: {} };
		},
	},
	"/send-verification-email": {
		send: async ({ db, x }) => {
			await db.update({
				model: "user",
				where: [{ field: "id", value: x.id }],
				update: { emailVerified: false },
			});
			return { body: { email: X } };
		},
		shows: ({ sent }) => sent.verification,
	},
	"/verify-email": {
		send: async ({ db, x }) => {
			await db.update({
				model: "user",
				where: [{ field: "id", value: x.id }],
				update: { emailVerified: false },
			});
			return {
				query: `?token=${await createEmailVerificationToken(SECRET, X)}`,
			};
		},
	},

	"/sign-in/email": {
		send: () => ({ body: { email: Z, password: PASSWORD } }),
		cookies: SIGNS_IN,
		shows: ({ z }, _, text) => text.includes(z.id),
	},
	"/sign-up/email": {
		send: () => ({
			body: { email: "new@test.com", password: PASSWORD, name: "New" },
		}),
		cookies: SIGNS_IN,
		shows: (_, __, text) => text.includes("new@test.com"),
	},
	"/sign-in/username": {
		send: () => ({ body: { username: "zzzz", password: PASSWORD } }),
		cookies: SIGNS_IN,
		shows: ({ z }, _, text) => text.includes(z.id),
	},
	"/sign-in/social": {
		send: async () => ({
			body: {
				provider: "google",
				idToken: { token: await idToken("google-z", Z) },
			},
		}),
		cookies: SIGNS_IN,
		shows: ok,
	},
	"/sign-in/anonymous": {
		send: () => ({ body: {} }),
		cookies: SIGNS_IN,
		shows: ok,
	},
	"/sign-in/email-otp": {
		send: async ({ call, sent }) => {
			await call("/email-otp/send-verification-otp", new Headers(), {
				email: Z,
				type: "sign-in",
			});
			return { body: { email: Z, otp: sent.emailOTP } };
		},
		cookies: SIGNS_IN,
		shows: ({ z }, _, text) => text.includes(z.id),
	},
	"/sign-in/phone-number": {
		send: async ({ db, z }) => {
			await db.update({
				model: "user",
				where: [{ field: "id", value: z.id }],
				update: { phoneNumber: "+15550003", phoneNumberVerified: true },
			});
			return { body: { phoneNumber: "+15550003", password: PASSWORD } };
		},
		cookies: SIGNS_IN,
		shows: ({ z }, _, text) => text.includes(z.id),
	},
	"/magic-link/verify": {
		send: async ({ call, sent }) => {
			await call("/sign-in/magic-link", new Headers(), { email: Z });
			return { query: `?token=${sent.magicLink}` };
		},
		cookies: SIGNS_IN,
		shows: ({ z }, _, text) => text.includes(z.id),
	},
	"/one-time-token/verify": {
		send: async (world) => {
			const response = await world.call(
				"/one-time-token/generate",
				world.z.bearer,
			);
			return { body: { token: (await response.json()).token } };
		},
		cookies: SIGNS_IN,
		shows: ({ z }, _, text) => text.includes(z.id),
	},
	"/one-time-token/generate": {
		shows: async (world, _, text) => {
			const { token } = JSON.parse(text);
			const verified = await world.call(
				"/one-time-token/verify",
				new Headers(),
				{ token },
			);
			return (await verified.json()).user.id === world.x.id;
		},
	},

	"/multi-session/list-device-sessions": { answersY: DEVICE, shows: ok },
	"/multi-session/set-active": {
		send: ({ y }) => ({ body: { sessionToken: y.token } }),
		cookies: SWITCHES,
		answersY: SWITCHES,
		shows: ok,
	},
	"/multi-session/revoke": {
		send: ({ y }) => ({ body: { sessionToken: y.token } }),
		cookies: DEVICE,
		changesY: DEVICE,
		shows: ok,
	},

	"/two-factor/enable": { send: () => ({ body: { password: PASSWORD } }) },
	"/two-factor/disable": {
		send: async (world) => {
			await secondStep(world);
			return { body: { password: PASSWORD } };
		},
	},
	"/two-factor/generate-backup-codes": {
		send: async (world) => {
			await secondStep(world);
			return { body: { password: PASSWORD } };
		},
	},
	"/two-factor/get-totp-uri": {
		send: async (world) => {
			await secondStep(world);
			return { body: { password: PASSWORD } };
		},
		shows: (_, __, text) =>
			text.includes(encodeURIComponent(X)) || text.includes(X),
	},
	"/two-factor/list-methods": {
		send: async (world) => {
			const { code } = await totp(world);
			await asX(world, "/two-factor/verify-totp", { code });
			return {};
		},
		shows: (_, __, text) => text.includes("totp"),
	},
	"/two-factor/send-otp": {
		send: async (world) => {
			await secondStep(world);
			return { body: {} };
		},
		shows: ({ sent }) => sent.secondStep,
	},
	"/two-factor/verify-otp": {
		send: async (world) => {
			await secondStep(world);
			await asX(world, "/two-factor/send-otp", {});
			return { body: { code: world.sent.secondStep } };
		},
	},
	"/two-factor/verify-totp": {
		send: async (world) => ({ body: await totp(world) }),
	},
	"/two-factor/verify-backup-code": {
		send: async (world) => {
			const { backupCodes } = await secondStep(world);
			return { body: { code: backupCodes[0] } };
		},
	},

	"/phone-number/verify": {
		send: async ({ call, sent }) => {
			await call("/phone-number/send-otp", new Headers(), {
				phoneNumber: "+15550001",
			});
			return {
				body: {
					phoneNumber: "+15550001",
					code: sent.phone,
					updatePhoneNumber: true,
				},
			};
		},
	},
	"/email-otp/verify-email": {
		send: async ({ call, sent, db, x }) => {
			await db.update({
				model: "user",
				where: [{ field: "id", value: x.id }],
				update: { emailVerified: false },
			});
			await call("/email-otp/send-verification-otp", new Headers(), {
				email: X,
				type: "email-verification",
			});
			return { body: { email: X, otp: sent.emailOTP } };
		},
	},
	"/email-otp/send-verification-otp": {
		send: () => ({ body: { email: X, type: "sign-in" } }),
		shows: ({ sent }) => sent.emailOTP,
	},
	"/email-otp/request-email-change": {
		send: () => ({ body: { newEmail: "new@test.com" } }),
		shows: ({ sent }) => sent.emailOTP,
	},
	"/email-otp/change-email": {
		send: async (world) => {
			await asX(world, "/email-otp/request-email-change", {
				newEmail: "new@test.com",
			});
			return {
				body: { newEmail: "new@test.com", otp: world.sent.emailOTP },
			};
		},
	},
	"/email-otp/renew-session": {
		send: async (world) => {
			await asX(world, "/email-otp/send-verification-otp", {
				email: X,
				type: "sign-in",
			});
			return { body: { otp: world.sent.emailOTP } };
		},
	},

	"/additional-email/request": {
		send: () => ({ body: { email: "more@test.com" } }),
		shows: ({ sent }) => sent.additional,
	},
	"/additional-email/verify": {
		send: async (world) => {
			await asX(world, "/additional-email/request", { email: "more@test.com" });
			return { body: { email: "more@test.com", code: world.sent.additional } };
		},
	},
	"/additional-email/list": {
		send: async (world) => {
			await asX(world, "/additional-email/request", { email: "more@test.com" });
			await asX(world, "/additional-email/verify", {
				email: "more@test.com",
				code: world.sent.additional,
			});
			return {};
		},
		shows: (_, __, text) => text.includes("more@test.com"),
	},
	"/additional-email/remove": {
		send: async (world) => {
			await asX(world, "/additional-email/request", { email: "more@test.com" });
			await asX(world, "/additional-email/verify", {
				email: "more@test.com",
				code: world.sent.additional,
			});
			return { body: { email: "more@test.com" } };
		},
	},

	"/device": {
		send: async (world) => {
			const { user_code } = await deviceCode(world);
			return { query: `?user_code=${user_code}` };
		},
		shows: async ({ db, x }) =>
			(await db.findMany<Data>({ model: "deviceCode" })).some(
				({ userId }) => userId === x.id,
			),
	},
	...Object.fromEntries(
		["approve", "deny"].map((decision): [string, Row] => [
			`/device/${decision}`,
			{
				send: async (world) => {
					const { user_code } = await deviceCode(world);
					await asX(world, `/device?user_code=${user_code}`);
					return { body: { userCode: user_code } };
				},
				shows: async ({ db, x }) =>
					(await db.findMany<Data>({ model: "deviceCode" })).some(
						({ userId, status }) => userId === x.id && status !== "pending",
					),
			},
		]),
	),
	"/token": {
		shows: ({ x }, _, text) =>
			JSON.parse(atob(JSON.parse(text).token.split(".")[1])).sub === x.id,
	},
	"/audit-log/list": {
		answersY: "an administrator reads everybody's entries",
		shows: ok,
	},
	...Object.fromEntries(
		["invite", "remove"].map((change): [string, Row] => [
			`/waitlist/${change}`,
			{
				send: async ({ call }) => {
					await call("/waitlist/join", new Headers(), { email: "w@test.com" });
					return { body: { email: "w@test.com" } };
				},
				shows: ({ sent, x }) => sent.manager === x.id,
			},
		]),
	),
	"/waitlist/list": { shows: ({ sent, x }) => sent.manager === x.id },

	"/admin/list-users": {
		answersY: "an administrator lists everybody",
	},
	"/admin/get-user": {
		send: ({ z }) => ({ query: `?id=${z.id}` }),
		shows: ok,
	},
	"/admin/create-user": {
		send: () => ({
			body: { email: "new@test.com", password: PASSWORD, name: "New" },
		}),
		shows: ok,
	},
	"/admin/update-user": {
		send: ({ z }) => ({ body: { userId: z.id, data: { name: "changed" } } }),
		shows: ok,
	},
	"/admin/set-role": {
		send: ({ z }) => ({ body: { userId: z.id, role: "admin" } }),
		shows: ok,
	},
	"/admin/set-user-password": {
		send: ({ z }) => ({ body: { userId: z.id, newPassword: "new-password" } }),
		shows: ok,
	},
	"/admin/ban-user": { send: target, shows: ok },
	"/admin/unban-user": { send: target, shows: ok },
	"/admin/remove-user": { send: target, shows: ok },
	"/admin/list-user-sessions": { send: target, shows: ok },
	"/admin/revoke-user-sessions": { send: target, shows: ok },
	"/admin/revoke-user-session": {
		send: ({ z }) => ({ body: { sessionToken: z.token } }),
		shows: ok,
	},
	"/admin/has-permission": {
		send: () => ({ body: { permissions: { user: ["ban"] } } }),
		shows: (_, __, text) => JSON.parse(text).success === true,
	},
	"/admin/impersonate-user": { send: target, cookies: SWITCHES },
	"/admin/stop-impersonating": {
		send: async (world) => {
			const started = await world.call(
				"/admin/impersonate-user",
				world.x.bearer,
				{ userId: world.z.id },
			);
			world.mixed.set(
				"authorization",
				`Bearer ${started.headers.get("set-auth-token")}`,
			);
			const name = "entro-auth.admin_session";
			const cookie = parseSetCookieHeader(
				started.headers.get("set-cookie") ?? "",
			).get(name);
			world.mixed.set(
				"cookie",
				`${world.mixed.get("cookie")}; ${name}=${encodeURIComponent(cookie?.value ?? "")}`,
			);
			return { body: {} };
		},
	},

	"/organization/create": { send: () => ({ body: { name: "N", slug: "n" } }) },
	"/organization/update": {
		send: (world) => ({ body: { ...org(world), data: { name: "changed" } } }),
		shows: ok,
	},
	"/organization/delete": { send: (world) => ({ body: org(world) }) },
	"/organization/set-active": { send: (world) => ({ body: org(world) }) },
	"/organization/get-organization": { send: orgQuery, shows: ok },
	"/organization/get-full-organization": { send: orgQuery },
	"/organization/list": {
		shows: (_, __, text) =>
			JSON.parse(text).length === 1 && text.includes('"xs"'),
	},
	"/organization/check-slug": {
		send: () => ({ body: { slug: "free" } }),
		shows: ok,
	},
	"/organization/invite-member": {
		send: (world) => ({ body: { ...org(world), email: Z, role: "member" } }),
	},
	"/organization/cancel-invitation": {
		send: async (world) => ({
			body: { invitationId: (await invite(world)).id },
		}),
	},
	...Object.fromEntries(
		["accept", "reject"].map((decision): [string, Row] => [
			`/organization/${decision}-invitation`,
			{
				send: async (world) => ({
					body: { invitationId: await invited(world) },
				}),
				shows: ok,
			},
		]),
	),
	"/organization/get-invitation": {
		send: async (world) => ({ query: `?id=${await invited(world)}` }),
	},
	"/organization/list-invitations": {
		send: async (world) => {
			await invite(world);
			return orgQuery(world);
		},
	},
	"/organization/list-user-invitations": {
		send: async (world) => {
			await invited(world);
			return {};
		},
	},
	"/organization/get-active-member": {
		send: async (world) => {
			await asX(world, "/organization/set-active", org(world));
			return {};
		},
	},
	"/organization/get-active-member-role": {
		send: orgQuery,
		shows: (_, __, text) => text.includes("owner"),
	},
	"/organization/list-members": { send: orgQuery },
	"/organization/remove-member": {
		send: async (world) => {
			await member(world, world.xs.organizationId);
			return { body: { ...org(world), memberIdOrEmail: Z } };
		},
		shows: ok,
	},
	"/organization/update-member-role": {
		send: async (world) => {
			const added = await member(world, world.xs.organizationId);
			return { body: { ...org(world), memberId: added?.id, role: "admin" } };
		},
		shows: ok,
	},
	"/organization/leave": {
		send: async (world) => {
			const id = await invited(world);
			const { invitation } = await asX(
				world,
				"/organization/accept-invitation",
				{ invitationId: id },
			);
			return { body: { organizationId: invitation.organizationId } };
		},
	},
	"/organization/has-permission": {
		send: (world) => ({
			body: { ...org(world), permissions: { organization: ["delete"] } },
		}),
		shows: (_, __, text) => JSON.parse(text).success === true,
	},
	"/organization/acknowledge-sole-owner-deletion": {
		send: (world) => ({
			body: { organizationIds: [world.xs.organizationId] },
		}),
		shows: ok,
	},
	"/organization/create-team": {
		send: (world) => ({ body: { ...org(world), name: "second" } }),
		shows: ok,
	},
	"/organization/update-team": {
		send: (world) => ({
			body: {
				teamId: world.xs.teamId,
				data: { name: "changed", ...org(world) },
			},
		}),
		shows: ok,
	},
	"/organization/remove-team": {
		send: async (world) => {
			await asX(world, "/organization/create-team", {
				...org(world),
				name: "second",
			});
			return { body: { ...org(world), teamId: world.xs.teamId } };
		},
		shows: ok,
	},
	"/organization/list-teams": {
		send: orgQuery,
		shows: ({ xs }, _, text) => text.includes(xs.teamId),
	},
	...Object.fromEntries(
		["add", "remove"].map((change): [string, Row] => [
			`/organization/${change}-team-member`,
			{
				send: async (world) => {
					await asX(world, "/organization/set-active", org(world));
					await member(world, world.xs.organizationId);
					const body = { teamId: world.xs.teamId, userId: world.z.id };
					if (change === "remove") {
						await asX(world, "/organization/add-team-member", body);
					}
					return { body };
				},
				shows: ok,
			},
		]),
	),
	...Object.fromEntries(
		["set-active-team", "list-team-members", "list-user-teams"].map(
			(name): [string, Row] => [
				`/organization/${name}`,
				{
					send: async (world) => {
						const { teamId } = world.xs;
						await asX(world, "/organization/set-active", org(world));
						await asX(world, "/organization/add-team-member", {
							teamId,
							userId: world.x.id,
						});
						if (name === "set-active-team") return { body: { teamId } };
						return name === "list-team-members"
							? { query: `?teamId=${teamId}` }
							: {};
					},
					shows: ({ xs }, _, text) => text.includes(xs.teamId),
				},
			],
		),
	),
};

const NO_SESSION = "reads and writes no session";
const RESETS = "resets a password by its own token or code; no session is read";
const ROUND_TRIP =
	"needs a round trip to a provider; it ends in the session cookie of a sign-in, as the sign-ins above do";
const WITHOUT_SESSION: Record<string, string> = {
	"/ok": NO_SESSION,
	"/error": NO_SESSION,
	"/jwks": NO_SESSION,
	"/id-token/nonce": NO_SESSION,
	"/is-username-available": NO_SESSION,
	"/siwe/nonce": NO_SESSION,
	"/siwe/get-nonce": NO_SESSION,
	"/one-tap/nonce": NO_SESSION,
	"/device/code": NO_SESSION,
	"/waitlist/join": NO_SESSION,
	"/device/token": "gives the device a session in the answer, and no cookie",
	"/sign-in/magic-link": "sends a link; no session is read",
	"/phone-number/send-otp": "sends a code; no session is read",
	"/email-otp/check-verification-otp": NO_SESSION,
	"/request-password-reset": RESETS,
	"/reset-password": RESETS,
	"/reset-password/:token": RESETS,
	"/email-otp/request-password-reset": RESETS,
	"/forget-password/email-otp": RESETS,
	"/email-otp/reset-password": RESETS,
	"/phone-number/request-password-reset": RESETS,
	"/phone-number/reset-password": RESETS,
	"/callback/:id": ROUND_TRIP,
	"/one-tap/callback": ROUND_TRIP,
	"/siwe/verify": "needs a signed message; it signs in, as the sign-ins above",
};

afterEach(() => {
	vi.unstubAllGlobals();
});

function endpoints({ instance }: World) {
	return Object.values(instance.auth.api).flatMap((endpoint: unknown) => {
		if (typeof endpoint !== "function" || !("path" in endpoint)) return [];
		const { path } = endpoint;
		if (typeof path !== "string") return [];
		const { options } = endpoint as { options?: { method?: unknown } };
		const call = (input: Data): unknown =>
			Reflect.apply(endpoint, null, [input]);
		return [{ path, method: options?.method, call }];
	});
}

/** A server's own call that passes the request it got, and no `headers`. */
function callWithRequest(world: World, path: string, url: string, body?: Data) {
	const target = new URL(`${BASE}/api/auth${url}`);
	const endpoint = endpoints(world).find((of) => of.path === path);
	return endpoint?.call({
		request: new Request(target, {
			method: body ? "POST" : "GET",
			headers: world.mixed,
		}),
		query: Object.fromEntries(target.searchParams),
		body,
		asResponse: true,
	}) as Promise<Response>;
}

/** Sends the mixed request and checks what holds for every endpoint. */
async function check(
	world: World,
	path: string,
	row: Row,
	sent: Sent,
	requestOnly = false,
) {
	const { call, x, y, mixed, names, stored, seen } = world;
	const [xBefore, yBefore] = [await stored(x), await stored(y)];
	const url = `${path}${sent.query ?? ""}`;
	seen.length = 0;
	const response = requestOnly
		? await callWithRequest(world, path, url, sent.body)
		: await call(url, mixed, sent.body);
	const [seenByHooks] = seen;
	const text = await response.clone().text();
	const touched = response.headers
		.getSetCookie()
		.map((cookie) => cookie.split("=")[0] ?? "")
		.filter((name) => names.includes(name));
	const answer = `${text} ${response.headers.get("set-auth-token")}`;
	const namesY = [y.id, y.email, y.token].filter((of) => answer.includes(of));
	return {
		response,
		text,
		found: {
			"Y seen by a later hook": seenByHooks === y.token,
			"cookies of Y's": row.cookies ? [] : touched,
			"Y in the answer": row.answersY ? [] : namesY,
			"changed of Y's": row.changesY
				? []
				: Object.entries(await stored(y))
						.filter(([model, now]) => now !== yBefore[model])
						.map(([model]) => model),
		},
		showsX:
			!!(await row.shows?.(world, response, text)) ||
			[x.id, x.email].some((of) => answer.includes(of)) ||
			JSON.stringify(await stored(x)) !== JSON.stringify(xBefore),
	};
}
const NOTHING = {
	"Y seen by a later hook": false,
	"cookies of Y's": [],
	"Y in the answer": [],
	"changed of Y's": [],
};

describe.each([
	{ name: "a hook of a plugin behind bearer()", hookFirst: false },
	{ name: "a hook that read the session before bearer()", hookFirst: true },
	{ name: "a server call with the request alone", requestOnly: true },
])(
	"a bearer token of X beside the cookies of Y, $name",
	({ hookFirst, requestOnly }) => {
		it.each(Object.entries(rows))("%s", async (path, row) => {
			const world = await createWorld(hookFirst);
			const sent = (await row.send?.(world)) ?? {};
			const { response, text, found, showsX } = await check(
				world,
				path,
				row,
				sent,
				requestOnly,
			);
			expect(`${response.status} ${response.ok ? "" : text}`).toBe("200 ");
			expect(found).toEqual(NOTHING);
			expect(showsX).toBe(true);
		});
	},
);

describe("an endpoint without a session of its own", () => {
	it.each(Object.keys(WITHOUT_SESSION))("%s leaves Y's alone", async (path) => {
		const world = await createWorld();
		const method = endpoints(world).find((of) => of.path === path)?.method;
		const { found } = await check(
			world,
			path,
			{},
			{
				body: method === "GET" ? undefined : {},
			},
		);
		expect(found).toEqual(NOTHING);
	});

	it("is listed, or has a row", async () => {
		const paths = endpoints(await createWorld()).map(({ path }) => path);
		expect([...new Set(paths)].sort()).toEqual(
			[...Object.keys(rows), ...Object.keys(WITHOUT_SESSION)].sort(),
		);
	});
});
