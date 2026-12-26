import { base32 } from "@entro-auth/core/utils/base32";
import { describe, expect, it } from "vitest";
import { parseCookies, parseSetCookieHeader } from "../../cookies";
import { send, withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import { bearer } from "../bearer";
import { twoFactor } from ".";
import { nextTotpCode } from "./test-totp";

const PASSWORD = "password1234";
const CHALLENGE = "entro-auth.two_factor";
const SESSION = "entro-auth.session_token";

type Session = { id: string; token: string; userId: string };

async function setup() {
	const sent: { to: string; otp: string }[] = [];
	const instance = await getTestInstance(
		{
			plugins: [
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
				where: [{ field: "value", value: person.id }],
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
