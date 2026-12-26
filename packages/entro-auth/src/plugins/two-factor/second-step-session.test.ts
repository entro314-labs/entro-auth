import { APIError } from "@entro-auth/core/error";
import { base32 } from "@entro-auth/core/utils/base32";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCookies, parseSetCookieHeader } from "../../cookies";
import { send, withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions } from "../../types";
import { admin } from "../admin";
import { bearer } from "../bearer";
import { phoneNumber } from "../phone-number";
import { username } from "../username";
import { twoFactor } from ".";
import { nextTotpCode } from "./test-totp";

afterEach(() => {
	vi.restoreAllMocks();
});

const PASSWORD = "password1234";
const CHALLENGE = "entro-auth.two_factor";
const SESSION = "entro-auth.session_token";

type Session = { id: string; token: string; userId: string };

async function setup(databaseHooks?: EntroAuthOptions["databaseHooks"]) {
	const sent: { to: string; otp: string }[] = [];
	const resets: string[] = [];
	const instance = await getTestInstance(
		{
			databaseHooks,
			emailAndPassword: {
				enabled: true,
				sendResetPassword: async ({ token }) => {
					resets.push(token);
				},
			},
			plugins: [
				admin(),
				username(),
				phoneNumber(),
				bearer(),
				twoFactor({
					otpOptions: {
						sendOTP: async ({ user, otp }) => {
							sent.push({ to: user.email, otp });
						},
					},
				}),
			],
		},
		{ disableTestUser: true },
	);
	const { db } = instance;
	/** An account with two-factor on, signed in somewhere else. */
	const join = async (email: string) => {
		const joined = await send(instance, "/sign-up/email", {
			body: { email, password: PASSWORD, name: email },
		});
		const { totpURI, backupCodes } = await (
			await send(instance, "/two-factor/enable", {
				headers: withCookies(joined),
				body: { password: PASSWORD },
			})
		).json();
		const secret = new TextDecoder().decode(
			base32.decode(new URL(totpURI).searchParams.get("secret") ?? ""),
		);
		const verified = await send(instance, "/two-factor/verify-totp", {
			headers: withCookies(joined),
			body: { code: await nextTotpCode(secret) },
		});
		const { user } = await verified.clone().json();
		return {
			id: String(user.id),
			email,
			secret,
			backupCode: String(backupCodes[0]),
			cookies: withCookies(verified),
			bearer: `Bearer ${verified.headers.get("set-auth-token")}`,
		};
	};
	type Person = Awaited<ReturnType<typeof join>>;
	const holdSignIn = async (email: string) => {
		const held = await send(instance, "/sign-in/email", {
			body: { email, password: PASSWORD },
		});
		expect((await held.clone().json()).twoFactorRedirect).toBe(true);
		return withCookies(held);
	};
	const beside = (challenge: Headers, by: "bearer" | "cookie", x: Person) => {
		const headers = new Headers(challenge);
		if (by === "bearer") headers.set("authorization", x.bearer);
		else {
			headers.set(
				"cookie",
				`${x.cookies.get("cookie")}; ${headers.get("cookie")}`,
			);
		}
		return headers;
	};
	const sessionsOf = async (person: Person) =>
		(
			await db.findMany<Session>({
				model: "session",
				where: [{ field: "userId", value: person.id }],
			})
		).map(({ id, token }) => `${id} ${token}`);
	const failuresOf = async (person: Person) =>
		(
			await db.findOne<{ failedVerificationCount?: number | null }>({
				model: "twoFactor",
				where: [{ field: "userId", value: person.id }],
			})
		)?.failedVerificationCount ?? 0;
	return {
		instance,
		sent,
		resets,
		join,
		holdSignIn,
		beside,
		sessionsOf,
		failuresOf,
	};
}

/**
 * The challenge says who is signing in. A session that comes with it, another
 * one of theirs or somebody else's, has no part in that.
 */
describe.each(["bearer", "cookie"] as const)(
	"the second step of a sign-in beside a session (sent by %s)",
	(by) => {
		describe.each(["the same", "another"])("of %s user", (of) => {
			const ways = {
				"/two-factor/verify-totp": async (_: unknown, code: string) => code,
				"/two-factor/verify-otp": async (sendCode: () => Promise<string>) =>
					sendCode(),
				"/two-factor/verify-backup-code": async (
					_: unknown,
					__: string,
					backupCode: string,
				) => backupCode,
			};
			it.each(Object.entries(ways))("signs in (%s)", async (path, codeOf) => {
				const world = await setup();
				const { instance, sent, beside, sessionsOf, failuresOf } = world;
				const person = await world.join("signing-in@test.com");
				const other = await world.join("other@test.com");
				const x = of === "another" ? other : person;
				const headers = beside(await world.holdSignIn(person.email), by, x);
				const [had, hadX] = [await sessionsOf(person), await sessionsOf(x)];

				const code = await codeOf(
					async () => {
						const asked = await send(instance, "/two-factor/send-otp", {
							headers,
							body: {},
						});
						expect(asked.status).toBe(200);
						expect(sent.map(({ to }) => to)).toEqual([person.email]);
						return sent[0]?.otp ?? "";
					},
					await nextTotpCode(person.secret),
					person.backupCode,
				);
				const verified = await send(instance, path, {
					headers,
					body: { code },
				});

				expect(verified.status).toBe(200);
				const answer = await verified.clone().json();
				expect(answer.user.email).toBe(person.email);
				// A new session of the person's, in the cookie and the header.
				const now = await sessionsOf(person);
				expect(now).toHaveLength(had.length + 1);
				expect(now).toEqual(expect.arrayContaining(had));
				expect(had.some((session) => session.includes(answer.token))).toBe(
					false,
				);
				const set = parseSetCookieHeader(
					verified.headers.get("set-cookie") ?? "",
				);
				expect(set.get(SESSION)?.value).toContain(answer.token);
				expect(verified.headers.get("set-auth-token")).toContain(answer.token);
				expect(set.get(CHALLENGE)).toMatchObject({ value: "", "max-age": 0 });
				// The other session is as it was, and still good.
				expect(await sessionsOf(x)).toEqual(expect.arrayContaining(hadX));
				const read = await send(instance, "/get-session", {
					headers: new Headers({ authorization: x.bearer }),
				});
				expect((await read.json())?.user.email).toBe(x.email);
				expect(await failuresOf(other)).toBe(0);
				// The challenge is used up.
				const again = await send(instance, path, { headers, body: { code } });
				expect(again.status).toBe(401);
			});

			it("counts a wrong code against the sign-in alone", async () => {
				const world = await setup();
				const person = await world.join("signing-in@test.com");
				const other = await world.join("other@test.com");
				const x = of === "another" ? other : person;
				const hadX = await world.sessionsOf(x);
				const headers = world.beside(
					await world.holdSignIn(person.email),
					by,
					x,
				);
				const verified = await send(
					world.instance,
					"/two-factor/verify-backup-code",
					{ headers, body: { code: "wrong-code" } },
				);
				expect(verified.status).toBe(401);
				expect(await world.failuresOf(person)).toBe(1);
				expect(await world.failuresOf(other)).toBe(0);
				expect(await world.sessionsOf(x)).toEqual(hadX);
			});
		});

		it("is refused when its time is up, and does not become a check of the session", async () => {
			const world = await setup();
			const person = await world.join("signing-in@test.com");
			const headers = world.beside(
				await world.holdSignIn(person.email),
				by,
				person,
			);
			const had = await world.sessionsOf(person);
			await world.instance.db.deleteMany({
				model: "verification",
				where: [
					{ field: "identifier", operator: "starts_with", value: "2fa-" },
				],
			});
			const code = await nextTotpCode(person.secret);

			const refused = await send(world.instance, "/two-factor/verify-totp", {
				headers,
				body: { code },
			});

			expect(refused.status).toBe(401);
			expect((await refused.json()).code).toBe("INVALID_TWO_FACTOR_COOKIE");
			expect(await world.sessionsOf(person)).toEqual(had);
			// The dead challenge is cleared, so the next call is the session's.
			const set = parseSetCookieHeader(refused.headers.get("set-cookie") ?? "");
			expect(set.get(CHALLENGE)).toMatchObject({ value: "", "max-age": 0 });
		});
	},
);

describe("a code checked while signed in", () => {
	it.each(["bearer", "cookie"])(
		"still renews the session of the request (sent by %s)",
		async (by) => {
			const { instance, join, sessionsOf } = await setup();
			const person = await join("person@test.com");
			const [had = ""] = await sessionsOf(person);
			const checked = await send(instance, "/two-factor/verify-totp", {
				headers:
					by === "cookie"
						? person.cookies
						: new Headers({ authorization: person.bearer }),
				body: { code: await nextTotpCode(person.secret) },
			});
			expect(checked.status).toBe(200);
			const [now = "", ...more] = await sessionsOf(person);
			expect(more).toEqual([]);
			expect(now.split(" ")[0]).toBe(had.split(" ")[0]);
			expect(now).not.toBe(had);
		},
	);

	it("is not taken for a sign-in that was left at its second step", async () => {
		const { instance, join, holdSignIn, sessionsOf } = await setup();
		const left = await join("left@test.com");
		const abandoned = await holdSignIn(left.email);
		// The same browser goes on as somebody else.
		const signedUp = await send(instance, "/sign-up/email", {
			headers: abandoned,
			body: { email: "new@test.com", password: PASSWORD, name: "New" },
		});
		const browser = withCookies(signedUp, abandoned);
		expect(
			parseCookies(browser.get("cookie") ?? "").get(CHALLENGE),
		).toBeFalsy();
		const { totpURI } = await (
			await send(instance, "/two-factor/enable", {
				headers: browser,
				body: { password: PASSWORD },
			})
		).json();
		const secret = new TextDecoder().decode(
			base32.decode(new URL(totpURI).searchParams.get("secret") ?? ""),
		);
		const had = await sessionsOf(left);

		const finished = await send(instance, "/two-factor/verify-totp", {
			headers: browser,
			body: { code: await nextTotpCode(secret) },
		});

		expect(finished.status).toBe(200);
		expect((await finished.json()).user.email).toBe("new@test.com");
		expect(await sessionsOf(left)).toEqual(had);
	});

	it("leaves a pending sign-in alone while a session is only read", async () => {
		const { instance, join, holdSignIn, beside } = await setup();
		const person = await join("person@test.com");
		const headers = beside(await holdSignIn(person.email), "cookie", person);
		const read = await send(instance, "/get-session", { headers });
		expect((await read.json())?.user.email).toBe(person.email);
		const set = parseSetCookieHeader(read.headers.get("set-cookie") ?? "");
		expect(set.has(CHALLENGE)).toBe(false);
	});
});

const cleared = (response: Response) =>
	parseSetCookieHeader(response.headers.get("set-cookie") ?? "").get(CHALLENGE);
const CLEARED = { value: "", "max-age": 0 };

describe("a sign-in left at its second step", () => {
	it("is given up by a sign-in that the server makes without the request's headers", async () => {
		const { instance, join, holdSignIn, failuresOf, sent } = await setup();
		const alice = await join("alice@test.com");
		const browser = await holdSignIn(alice.email);
		await instance.auth.api.signUpEmail({
			body: { email: "bob@test.com", password: PASSWORD, name: "Bob" },
		});

		const signedIn = await instance.auth.api.signInEmail({
			body: { email: "bob@test.com", password: PASSWORD },
			asResponse: true,
		});

		expect(cleared(signedIn)).toMatchObject(CLEARED);
		// The browser is Bob's now, and so is the check of a code.
		const headers = withCookies(signedIn, browser);
		await send(instance, "/two-factor/send-otp", { headers, body: {} });
		await send(instance, "/two-factor/verify-backup-code", {
			headers,
			body: { code: "wrong-code" },
		});
		expect(sent.map(({ to }) => to)).not.toContain(alice.email);
		expect(await failuresOf(alice)).toBe(0);
	});

	it("is not given up by the sign-in that leaves it there", async () => {
		const { instance, join } = await setup();
		const { email } = await join("alice@test.com");
		const held = await instance.auth.api.signInEmail({
			body: { email, password: PASSWORD },
			asResponse: true,
		});
		expect(cleared(held)?.value).toBeTruthy();
	});

	it.each(["is deleted", "turns two-factor off"])(
		"is over when its account %s",
		async (what) => {
			const { instance, join, holdSignIn } = await setup();
			const person = await join("person@test.com");
			const headers = await holdSignIn(person.email);
			if (what === "is deleted") {
				await instance.db.delete({
					model: "user",
					where: [{ field: "id", value: person.id }],
				});
			} else {
				const off = await send(instance, "/two-factor/disable", {
					headers: person.cookies,
					body: { password: PASSWORD },
				});
				expect(off.status).toBe(200);
			}
			const refused = await send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
			expect(refused.status).toBe(401);
			expect((await refused.clone().json()).code).toBe(
				"INVALID_TWO_FACTOR_COOKIE",
			);
			expect(cleared(refused)).toMatchObject(CLEARED);
		},
	);

	it("is over when a wrong code cannot be counted", async () => {
		const { instance, join, holdSignIn } = await setup();
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const { internalAdapter } = await instance.auth.$context;
		vi.spyOn(internalAdapter, "createVerificationValue").mockRejectedValue(
			new Error("the database is down"),
		);
		const wrong = { headers, body: { code: "wrong-code" } };
		const path = "/two-factor/verify-backup-code";
		const refused = await send(instance, path, wrong);
		expect((await refused.clone().json()).code).toBe("INVALID_BACKUP_CODE");
		expect(cleared(refused)).toMatchObject(CLEARED);
	});

	it("goes on after two wrong codes at once", async () => {
		const { instance, join, holdSignIn } = await setup();
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const path = "/two-factor/verify-backup-code";
		const both = await Promise.all(
			["wrong-code-1", "wrong-code-2"].map((code) =>
				send(instance, path, { headers, body: { code } }),
			),
		);
		// One of them may find the attempt taken by the other. The challenge is
		// still good, so neither answer takes it away.
		expect(both.map(cleared)).toEqual([undefined, undefined]);
		const right = await send(instance, path, {
			headers,
			body: { code: person.backupCode },
		});
		expect(right.status).toBe(200);
	});
});

/** Somebody who knew the old password got as far as the second step with it. */
describe("a sign-in left at its second step, and a new password", () => {
	const NEXT = "another-password";
	type World = Awaited<ReturnType<typeof setup>>;
	type Person = Awaited<ReturnType<World["join"]>>;
	const changes: Record<string, (w: World, p: Person) => Promise<unknown>> = {
		"a reset": async ({ instance, resets }, { email }) => {
			await send(instance, "/request-password-reset", { body: { email } });
			return send(instance, "/reset-password", {
				body: { newPassword: NEXT, token: resets[0] },
			});
		},
		"a change": ({ instance }, { cookies }) =>
			send(instance, "/change-password", {
				headers: cookies,
				body: { currentPassword: PASSWORD, newPassword: NEXT },
			}),
		"an administrator": async (world, { id }) => {
			const boss = await world.join("boss@test.com");
			await world.instance.db.update({
				model: "user",
				where: [{ field: "id", value: boss.id }],
				update: { role: "admin" },
			});
			return send(world.instance, "/admin/set-user-password", {
				headers: boss.cookies,
				body: { userId: id, newPassword: NEXT },
			});
		},
	};

	it.each(
		Object.keys(changes).flatMap((by) =>
			["totp", "otp", "backup-code"].map((way) => ({ by, way })),
		),
	)("is over once $by set one ($way)", async ({ by, way }) => {
		const world = await setup();
		const { instance, sent } = world;
		const person = await world.join("person@test.com");
		const headers = await world.holdSignIn(person.email);
		await send(instance, "/two-factor/send-otp", { headers, body: {} });
		const had = await world.sessionsOf(person);
		const changed = await changes[by]?.(world, person);
		expect(changed).toMatchObject({ status: 200 });

		const code = {
			totp: await nextTotpCode(person.secret),
			otp: sent[0]?.otp,
			"backup-code": person.backupCode,
		}[way];
		const refused = await send(instance, `/two-factor/verify-${way}`, {
			headers,
			body: { code },
		});

		expect(refused.status).toBe(401);
		expect((await refused.clone().json()).code).toBe(
			"INVALID_TWO_FACTOR_COOKIE",
		);
		expect(cleared(refused)).toMatchObject(CLEARED);
		expect((await world.sessionsOf(person)).length).toBeLessThanOrEqual(
			had.length,
		);
		// The new password leads to a second step of its own.
		const again = await send(instance, "/sign-in/email", {
			body: { email: person.email, password: NEXT },
		});
		expect((await again.json()).twoFactorRedirect).toBe(true);
	});

	it("is over when the password changes while the code is checked", async () => {
		const { instance, join, holdSignIn, sessionsOf } = await setup();
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const had = await sessionsOf(person);
		const { internalAdapter } = await instance.auth.$context;
		const consume = internalAdapter.consumeVerificationValue;
		vi.spyOn(internalAdapter, "consumeVerificationValue").mockImplementation(
			async (identifier) => {
				if (/^2fa-(?!attempts-)/.test(identifier)) {
					await internalAdapter.updatePassword(person.id, "a-new-hash");
				}
				return consume(identifier);
			},
		);
		const refused = await send(instance, "/two-factor/verify-totp", {
			headers,
			body: { code: await nextTotpCode(person.secret) },
		});
		expect(refused.status).toBe(401);
		expect(await sessionsOf(person)).toEqual(had);
	});

	it.each([
		{ changed: false, status: 200 },
		{ changed: true, status: 401 },
	])(
		"counts for one from before the update as well (password changed: $changed)",
		async ({ changed, status }) => {
			const { instance, join, holdSignIn } = await setup();
			const person = await join("person@test.com");
			await instance.db.update({
				model: "account",
				where: [{ field: "userId", value: person.id }],
				update: { updatedAt: new Date(Date.now() - 60_000) },
			});
			const headers = await holdSignIn(person.email);
			const identifier = (
				parseCookies(headers.get("cookie") ?? "").get(CHALLENGE) ?? ""
			).split(".")[0];
			// It held the user's id and nothing else.
			await instance.db.update({
				model: "verification",
				where: [{ field: "identifier", value: identifier ?? "" }],
				update: {
					value: person.id,
					createdAt: new Date(Date.now() - 30_000),
				},
			});
			if (changed) {
				const { internalAdapter } = await instance.auth.$context;
				await internalAdapter.updatePassword(person.id, "a-new-hash");
			}
			const verified = await send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
			expect(verified.status).toBe(status);
		},
	);
});

/**
 * Server code asks "is it you?" of the person whose session came in. The
 * challenge of a sign-in, to an account of the caller's choice, must not
 * answer for them.
 */
describe("a check of the signed-in person that asks for the session", () => {
	it.each(["totp", "otp", "backup-code"])(
		"is not answered by a pending sign-in (%s)",
		async (way) => {
			const { instance, sent, join, holdSignIn, beside, sessionsOf } =
				await setup();
			const person = await join("person@test.com");
			const other = await join("other@test.com");
			const headers = beside(await holdSignIn(other.email), "cookie", person);
			const had = await sessionsOf(other);
			const { api } = instance.auth;
			const verify = (code: string) => {
				const input = { headers, body: { code, requireSession: true } };
				if (way === "totp") return api.verifyTOTP(input);
				if (way === "otp") return api.verifyTwoFactorOTP(input);
				return api.verifyBackupCode(input);
			};
			if (way === "otp") {
				await api.sendTwoFactorOTP({
					headers,
					body: { requireSession: true },
				});
				expect(sent.map(({ to }) => to)).toEqual([person.email]);
			}
			const theirs = {
				totp: await nextTotpCode(other.secret),
				otp: "000000x",
				"backup-code": other.backupCode,
			}[way];
			await expect(verify(theirs ?? "")).rejects.toMatchObject({
				status: "UNAUTHORIZED",
			});

			const own = {
				totp: await nextTotpCode(person.secret),
				otp: sent[0]?.otp,
				"backup-code": person.backupCode,
			}[way];
			const { user } = await verify(own ?? "");
			expect(user.id).toBe(person.id);
			expect(await sessionsOf(other)).toEqual(had);
		},
	);

	it("is refused without a session", async () => {
		const { instance, join, holdSignIn, sessionsOf } = await setup();
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const had = await sessionsOf(person);
		const refused = await send(instance, "/two-factor/verify-totp", {
			headers,
			body: {
				code: await nextTotpCode(person.secret),
				requireSession: true,
			},
		});
		expect(refused.status).toBe(401);
		expect((await refused.clone().json()).code).toBe("UNAUTHORIZED");
		expect(cleared(refused)).toBeUndefined();
		expect(await sessionsOf(person)).toEqual(had);
	});
});

/**
 * The password may change at any point between the moment it is checked and
 * the moment the session is there. Each test changes it at one of them.
 */
describe("a password that changes during a sign-in with two steps", () => {
	const NEW_HASH = "a-new-hash";

	it.each([
		{ path: "/sign-in/email", name: { email: "person@test.com" } },
		{ path: "/sign-in/username", name: { username: "person" } },
		{ path: "/sign-in/phone-number", name: { phoneNumber: "+15550001" } },
	])(
		"does not pass for the one that was checked ($path)",
		async ({ path, name }) => {
			const { instance, join, sessionsOf } = await setup();
			const person = await join("person@test.com");
			await instance.db.update({
				model: "user",
				where: [{ field: "id", value: person.id }],
				update: {
					username: "person",
					phoneNumber: "+15550001",
					phoneNumberVerified: true,
				},
			});
			const { internalAdapter } = await instance.auth.$context;
			const remove = internalAdapter.deleteSession;
			// After the last look at the old password: the session of the first
			// step is being taken back for the second.
			vi.spyOn(internalAdapter, "deleteSession").mockImplementationOnce(
				async (token) => {
					await internalAdapter.updatePassword(person.id, NEW_HASH);
					return remove(token);
				},
			);
			const held = await send(instance, path, {
				body: { ...name, password: PASSWORD },
			});
			expect((await held.clone().json()).twoFactorRedirect).toBe(true);
			const had = await sessionsOf(person);

			const refused = await send(instance, "/two-factor/verify-totp", {
				headers: withCookies(held),
				body: { code: await nextTotpCode(person.secret) },
			});

			expect(refused.status).toBe(401);
			expect((await refused.json()).code).toBe("INVALID_TWO_FACTOR_COOKIE");
			expect(await sessionsOf(person)).toEqual(had);
		},
	);

	it("does not count for a challenge from before the update that is put back", async () => {
		const { instance, join, holdSignIn } = await setup();
		const { db } = instance;
		const person = await join("person@test.com");
		await db.update({
			model: "account",
			where: [{ field: "userId", value: person.id }],
			update: { updatedAt: new Date(Date.now() - 60_000) },
		});
		const headers = await holdSignIn(person.email);
		const [identifier = ""] = (
			parseCookies(headers.get("cookie") ?? "").get(CHALLENGE) ?? ""
		).split(".");
		await db.update({
			model: "verification",
			where: [{ field: "identifier", value: identifier }],
			update: { value: person.id, createdAt: new Date(Date.now() - 30_000) },
		});
		const { adapter, internalAdapter } = await instance.auth.$context;
		const increment = adapter.incrementOne;
		let failed = false;
		vi.spyOn(adapter, "incrementOne").mockImplementation(async (query) => {
			// The codes that remain are being stored.
			if (query.model === "twoFactor" && query.set?.backupCodes && !failed) {
				failed = true;
				await internalAdapter.updatePassword(person.id, NEW_HASH);
				// A moment before the challenge is put back.
				await db.update({
					model: "account",
					where: [{ field: "userId", value: person.id }],
					update: { updatedAt: new Date(Date.now() - 1000) },
				});
				throw new Error("the database is down");
			}
			return increment(query);
		});
		const verify = () =>
			send(instance, "/two-factor/verify-backup-code", {
				headers,
				body: { code: person.backupCode },
			});
		expect((await verify()).status).toBe(500);
		expect(failed).toBe(true);
		const [restored] = await db.findMany({
			model: "verification",
			where: [{ field: "identifier", value: identifier }],
		});
		expect(restored).toBeTruthy();

		const again = await verify();

		expect(again.status).toBe(401);
		expect((await again.json()).code).toBe("INVALID_TWO_FACTOR_COOKIE");
	});

	it.each(["totp", "otp", "backup-code"])(
		"leaves no session behind when it does so last (%s)",
		async (way) => {
			const { instance, sent, join, holdSignIn, sessionsOf } = await setup();
			const person = await join("person@test.com");
			const headers = await holdSignIn(person.email);
			await send(instance, "/two-factor/send-otp", { headers, body: {} });
			const had = await sessionsOf(person);
			const { internalAdapter } = await instance.auth.$context;
			const create = internalAdapter.createSession;
			// The challenge was compared and used up already.
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					await internalAdapter.updatePassword(person.id, NEW_HASH);
					return create(...args);
				},
			);
			const code = {
				totp: await nextTotpCode(person.secret),
				otp: sent[0]?.otp,
				"backup-code": person.backupCode,
			}[way];

			const refused = await send(instance, `/two-factor/verify-${way}`, {
				headers,
				body: { code },
			});

			expect(refused.status).toBe(401);
			expect(cleared(refused)).toMatchObject(CLEARED);
			const set = parseSetCookieHeader(refused.headers.get("set-cookie") ?? "");
			expect(set.has(SESSION)).toBe(false);
			expect(await sessionsOf(person)).toEqual(had);
		},
	);

	it.each(["totp", "otp", "backup-code"])(
		"is noticed before the account is written to (%s)",
		async (way) => {
			const { instance, sent, join, holdSignIn, failuresOf } = await setup();
			const person = await join("person@test.com");
			const headers = await holdSignIn(person.email);
			await send(instance, "/two-factor/send-otp", { headers, body: {} });
			await instance.db.update({
				model: "twoFactor",
				where: [{ field: "userId", value: person.id }],
				update: { failedVerificationCount: 2 },
			});
			const { internalAdapter } = await instance.auth.$context;
			const consume = internalAdapter.consumeVerificationValue;
			const spy = vi
				.spyOn(internalAdapter, "consumeVerificationValue")
				.mockImplementation(async (identifier) => {
					if (/^2fa-(?!attempts-|otp-)/.test(identifier)) {
						await internalAdapter.updatePassword(person.id, NEW_HASH);
					}
					return consume(identifier);
				});
			const code = {
				totp: await nextTotpCode(person.secret),
				otp: sent[0]?.otp,
				"backup-code": person.backupCode,
			}[way];
			const refused = await send(instance, `/two-factor/verify-${way}`, {
				headers,
				body: { code },
			});
			spy.mockRestore();

			expect(refused.status).toBe(401);
			expect(await failuresOf(person)).toBe(2);
			if (way === "otp") return;
			// The code was not spent on a sign-in that did not happen.
			const checked = await send(instance, `/two-factor/verify-${way}`, {
				headers: person.cookies,
				body: { code },
			});
			expect(checked.status).toBe(200);
		},
	);
});

describe("a fault of the server's after a right answer", () => {
	const DOWN = new Error("the database is down");

	it.each(
		["totp", "otp", "backup-code"].flatMap((way) => [
			{ way, what: "the session" },
			{ way, what: "the count of wrong codes" },
		]),
	)(
		"leaves the sign-in to be tried again ($way, $what)",
		async ({ way, what }) => {
			const { instance, sent, join, holdSignIn, sessionsOf } = await setup();
			const { db } = instance;
			const person = await join("person@test.com");
			const headers = await holdSignIn(person.email);
			const [identifier = ""] = (
				parseCookies(headers.get("cookie") ?? "").get(CHALLENGE) ?? ""
			).split(".");
			const pending = async () => {
				const [row] = await db.findMany<{
					value: string;
					createdAt: Date;
					expiresAt: Date;
				}>({
					model: "verification",
					where: [{ field: "identifier", value: identifier }],
				});
				return row && [row.value, row.createdAt, row.expiresAt];
			};
			const issued = await pending();
			expect(issued).toBeTruthy();
			const had = await sessionsOf(person);
			await send(instance, "/two-factor/send-otp", { headers, body: {} });
			const { adapter, internalAdapter } = await instance.auth.$context;
			if (what === "the session") {
				vi.spyOn(internalAdapter, "createSession").mockRejectedValueOnce(DOWN);
			} else {
				const update = adapter.update;
				let failed = false;
				vi.spyOn(adapter, "update").mockImplementation(async (query) => {
					if (query.model === "twoFactor" && !failed) {
						failed = true;
						throw DOWN;
					}
					return update(query);
				});
			}
			const code = {
				totp: await nextTotpCode(person.secret),
				otp: sent[0]?.otp,
				"backup-code": person.backupCode,
			}[way];
			const failed = await send(instance, `/two-factor/verify-${way}`, {
				headers,
				body: { code },
			});
			expect(failed.status).toBe(500);
			expect(cleared(failed)).toBeUndefined();
			// As it was issued: it lasts no longer for it.
			expect(await pending()).toEqual(issued);
			expect(await sessionsOf(person)).toEqual(had);

			const again = await send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
			expect(again.status).toBe(200);
			expect(await pending()).toBeUndefined();
		},
	);

	it.each(["totp", "otp", "backup-code"])(
		"gives the challenge back when the password could not be read again (%s)",
		async (way) => {
			const { instance, sent, join, holdSignIn, sessionsOf } = await setup();
			const person = await join("person@test.com");
			const headers = await holdSignIn(person.email);
			await send(instance, "/two-factor/send-otp", { headers, body: {} });
			const had = await sessionsOf(person);
			const { internalAdapter } = await instance.auth.$context;
			const { consumeVerificationValue, findCredentialAccount } =
				internalAdapter;
			let used = false;
			let failed = false;
			vi.spyOn(internalAdapter, "consumeVerificationValue").mockImplementation(
				async (identifier) => {
					const row = await consumeVerificationValue(identifier);
					used ||= /^2fa-(?!attempts-|otp-)/.test(identifier);
					return row;
				},
			);
			vi.spyOn(internalAdapter, "findCredentialAccount").mockImplementation(
				async (userId) => {
					if (used && !failed) {
						failed = true;
						throw DOWN;
					}
					return findCredentialAccount(userId);
				},
			);
			const code = {
				totp: await nextTotpCode(person.secret),
				otp: sent[0]?.otp,
				"backup-code": person.backupCode,
			}[way];
			const down = await send(instance, `/two-factor/verify-${way}`, {
				headers,
				body: { code },
			});
			expect(failed).toBe(true);
			expect(down.status).toBe(500);
			expect(await sessionsOf(person)).toEqual(had);
			const again = await send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
			expect(again.status).toBe(200);
		},
	);

	it.each(["totp", "otp", "backup-code"])(
		"gives it back, and leaves no session, when the last look at the password fails (%s)",
		async (way) => {
			const { instance, sent, join, holdSignIn, sessionsOf } = await setup();
			const person = await join("person@test.com");
			const headers = await holdSignIn(person.email);
			await send(instance, "/two-factor/send-otp", { headers, body: {} });
			const had = await sessionsOf(person);
			const { internalAdapter } = await instance.auth.$context;
			const create = internalAdapter.createSession;
			let made = 0;
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					const session = await create(...args);
					made = (await sessionsOf(person)).length;
					vi.spyOn(
						internalAdapter,
						"findCredentialAccount",
					).mockRejectedValueOnce(DOWN);
					return session;
				},
			);
			const code = {
				totp: await nextTotpCode(person.secret),
				otp: sent[0]?.otp,
				"backup-code": person.backupCode,
			}[way];
			const failed = await send(instance, `/two-factor/verify-${way}`, {
				headers,
				body: { code },
			});
			expect(made).toBe(had.length + 1);
			expect(failed.status).toBe(500);
			expect(cleared(failed)).toBeUndefined();
			expect(await sessionsOf(person)).toEqual(had);
			const again = await send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
			expect(again.status).toBe(200);
		},
	);

	it("leaves no session of a hook that failed after it was written", async () => {
		let down = false;
		const { instance, join, holdSignIn, sessionsOf } = await setup({
			session: {
				create: {
					after: async () => {
						if (down) throw DOWN;
					},
				},
			},
		});
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const had = await sessionsOf(person);
		const verify = async () =>
			send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
		down = true;
		expect((await verify()).status).toBe(500);
		expect(await sessionsOf(person)).toEqual(had);
		down = false;
		expect((await verify()).status).toBe(200);
		expect(await sessionsOf(person)).toHaveLength(had.length + 1);
	});

	it("is still what the request answers with when its session cannot be deleted, nor that be logged", async () => {
		let down = false;
		const { instance, join, holdSignIn } = await setup({
			session: {
				create: {
					after: async () => {
						if (down) throw DOWN;
					},
				},
			},
		});
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const { internalAdapter, logger } = await instance.auth.$context;
		vi.spyOn(internalAdapter, "deleteSession").mockRejectedValueOnce(
			new Error("the store is down"),
		);
		const logged: unknown[] = [];
		vi.spyOn(logger, "error").mockImplementation((message, error) => {
			logged.push(error);
			if (message.startsWith("Failed to delete")) {
				throw new Error("the logger is down");
			}
		});
		down = true;
		const failed = await send(instance, "/two-factor/verify-totp", {
			headers,
			body: { code: await nextTotpCode(person.secret) },
		});
		expect(failed.status).toBe(500);
		expect(logged).toHaveLength(2);
		expect(logged[1]).toBe(DOWN);
	});

	it("is not a 4xx of the hook after the session: that ends the sign-in", async () => {
		let refuse = false;
		const { instance, join, holdSignIn, sessionsOf } = await setup({
			session: {
				create: {
					after: async () => {
						if (refuse) throw new APIError("FORBIDDEN", { code: "NOT_HERE" });
					},
				},
			},
		});
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const had = await sessionsOf(person);
		const verify = async () =>
			send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
		refuse = true;
		expect((await verify()).status).toBe(403);
		refuse = false;
		expect((await verify()).status).toBe(401);
		expect(await sessionsOf(person)).toEqual(had);
	});

	it("gives nothing back when a hook refuses the session", async () => {
		let refuse = false;
		const { instance, join, holdSignIn, sessionsOf } = await setup({
			session: { create: { before: async () => (refuse ? false : undefined) } },
		});
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const had = await sessionsOf(person);
		const verify = async () =>
			send(instance, "/two-factor/verify-totp", {
				headers,
				body: { code: await nextTotpCode(person.secret) },
			});
		refuse = true;
		const refused = await verify();
		expect(refused.status).toBe(500);
		expect((await refused.clone().json()).code).toBe(
			"FAILED_TO_CREATE_SESSION",
		);
		expect(cleared(refused)).toMatchObject(CLEARED);
		refuse = false;
		expect((await verify()).status).toBe(401);
		expect(await sessionsOf(person)).toEqual(had);
	});

	it("does not give a challenge back once it led to a session", async () => {
		const { instance, join, holdSignIn, sessionsOf } = await setup();
		const person = await join("person@test.com");
		const headers = await holdSignIn(person.email);
		const had = await sessionsOf(person);
		const { internalAdapter } = await instance.auth.$context;
		const create = internalAdapter.createVerificationValue;
		vi.spyOn(internalAdapter, "createVerificationValue").mockImplementation(
			async (data) => {
				if (data.identifier.startsWith("trust-device-")) throw DOWN;
				return create(data);
			},
		);
		const verify = async () =>
			send(instance, "/two-factor/verify-totp", {
				headers,
				body: {
					code: await nextTotpCode(person.secret),
					trustDevice: true,
				},
			});
		expect((await verify()).status).toBe(500);
		expect(await sessionsOf(person)).toHaveLength(had.length + 1);
		expect((await verify()).status).toBe(401);
		expect(await sessionsOf(person)).toHaveLength(had.length + 1);
	});
});

describe("the session of a second step", () => {
	it('has a token like any other, and ends with the browser without "remember me"', async () => {
		const { instance, sent, join } = await setup();
		const person = await join("person@test.com");
		const { internalAdapter } = await instance.auth.$context;
		const tokens: string[] = [];
		// A stray character shows in about two tokens of three.
		for (let i = 0; i < 8; i++) {
			const held = await send(instance, "/sign-in/email", {
				body: { email: person.email, password: PASSWORD, rememberMe: false },
			});
			const headers = withCookies(held);
			await send(instance, "/two-factor/send-otp", { headers, body: {} });
			const verified = await send(instance, "/two-factor/verify-otp", {
				headers,
				body: { code: sent.at(-1)?.otp },
			});
			expect(verified.status).toBe(200);
			const cookie = verified.headers
				.getSetCookie()
				.find((one) => one.startsWith(`${SESSION}=`));
			expect(cookie).not.toMatch(/max-age/i);
			tokens.push((await verified.json()).token);
		}
		for (const token of tokens) expect(token).toMatch(/^[a-zA-Z0-9]{32}$/);
		const found = await internalAdapter.findSession(tokens[0] ?? "");
		const day = 24 * 60 * 60 * 1000;
		expect(Number(found?.session.expiresAt)).toBeLessThanOrEqual(
			Date.now() + day,
		);
	});
});

describe("a code that was used before", () => {
	it("leaves the pending sign-in for another one", async () => {
		const { instance, join, holdSignIn } = await setup();
		const person = await join("person@test.com");
		const used = await nextTotpCode(person.secret);
		const path = "/two-factor/verify-totp";
		const checked = await send(instance, path, {
			headers: person.cookies,
			body: { code: used },
		});
		expect(checked.status).toBe(200);
		const headers = await holdSignIn(person.email);
		const refused = await send(instance, path, {
			headers,
			body: { code: used },
		});
		expect((await refused.json()).code).toBe("INVALID_CODE");
		const other = await send(instance, "/two-factor/verify-backup-code", {
			headers,
			body: { code: person.backupCode },
		});
		expect(other.status).toBe(200);
	});
});

it("gives up a pending sign-in once the browser's own session is checked", async () => {
	const { instance, join, holdSignIn, beside } = await setup();
	const person = await join("person@test.com");
	const left = await join("left@test.com");
	const checked = await send(instance, "/two-factor/verify-totp", {
		headers: beside(await holdSignIn(left.email), "cookie", person),
		body: { code: await nextTotpCode(person.secret), requireSession: true },
	});
	expect(checked.status).toBe(200);
	// The browser has a session, and it was just renewed.
	expect(cleared(checked)).toMatchObject(CLEARED);
});
