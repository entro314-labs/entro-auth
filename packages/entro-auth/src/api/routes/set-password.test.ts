import { createHash } from "@entro-auth/core/utils/hash";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emailOTP } from "../../plugins/email-otp";
import { haveIBeenPwned } from "../../plugins/haveibeenpwned";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions } from "../../types";

const BASE = "http://localhost:3000/api/auth";

/**
 * A first password over HTTP, for an account that has none. It stays off
 * unless asked for: a session alone would otherwise add a way in.
 */
describe("POST /set-password", () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	/** An instance, and a person who signed in with a code and has no password. */
	const withoutPassword = async (options: Partial<EntroAuthOptions> = {}) => {
		let code = "";
		const instance = await getTestInstance(
			{
				...options,
				plugins: [
					emailOTP({
						async sendVerificationOTP(data) {
							code = data.otp;
						},
					}),
					...(options.plugins ?? []),
				],
			},
			// Its password would be put to the breach check, over the network.
			{ disableTestUser: true },
		);
		const email = "no-password@example.com";
		await instance.auth.api.sendVerificationOTP({
			body: { email, type: "sign-in" },
		});
		const signedIn = await instance.auth.api.signInEmailOTP({
			body: { email, otp: code },
			asResponse: true,
		});
		const headers = new Headers({
			cookie: signedIn.headers
				.getSetCookie()
				.map((cookie) => cookie.split(";")[0])
				.join("; "),
		});
		const post = (body: unknown, as: Headers = headers) =>
			instance.auth.handler(
				new Request(`${BASE}/set-password`, {
					method: "POST",
					headers: {
						cookie: as.get("cookie") ?? "",
						"content-type": "application/json",
						origin: "http://localhost:3000",
					},
					body: JSON.stringify(body),
				}),
			);
		return { ...instance, email, headers, post };
	};
	const on = { emailAndPassword: { enabled: true, allowSetPassword: true } };

	it("does not exist unless the option is on", async () => {
		const { post, auth, email } = await withoutPassword();
		const response = await post({ newPassword: "a-long-enough-password" });
		expect(response.status).toBe(404);
		await expect(
			auth.api.signInEmail({
				body: { email, password: "a-long-enough-password" },
			}),
		).rejects.toMatchObject({ statusCode: 401 });
	});

	it("gives an account without a password its first one, from a fresh session", async () => {
		const { post, auth, email } = await withoutPassword(on);

		const response = await post({ newPassword: "a-long-enough-password" });
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ status: true });
		const signedIn = await auth.api.signInEmail({
			body: { email, password: "a-long-enough-password" },
		});
		expect(signedIn.user.email).toBe(email);

		// A second call would be changing a password, which asks for the old one.
		const again = await post({ newPassword: "another-long-password" });
		expect(again.status).toBe(400);
		expect(await again.json()).toMatchObject({ code: "PASSWORD_ALREADY_SET" });
	});

	it("stores one of two first passwords that are sent at once", async () => {
		const wheres: unknown[] = [];
		const { post, auth } = await withoutPassword({
			...on,
			databaseHooks: {
				account: {
					update: {
						after: async (_account, _context, { where }) => {
							wheres.push(where);
						},
					},
				},
			},
		});
		const { internalAdapter, password } = await auth.$context;
		const { user } = (await internalAdapter.findUserByEmail(
			"no-password@example.com",
		)) ?? { user: undefined };
		if (!user) throw new Error("the person is there");
		// An account that lost its password, or never had one.
		await internalAdapter.linkAccount({
			userId: user.id,
			providerId: "credential",
			accountId: user.id,
		});
		const { hash } = password;
		let waiting = 0;
		let release = () => {};
		const both = new Promise<void>((resolve) => {
			release = resolve;
		});
		vi.spyOn(password, "hash").mockImplementation(async (value) => {
			waiting += 1;
			if (waiting === 2) release();
			await both;
			return hash(value);
		});
		const answers = await Promise.all([
			post({ newPassword: "a-first-password" }),
			post({ newPassword: "another-first-password" }),
		]);
		expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
		const refused = answers.find(({ status }) => status === 400);
		expect(await refused?.json()).toMatchObject({
			code: "PASSWORD_ALREADY_SET",
		});
		// Hooks are told of the one that was written, and which account it was.
		expect(wheres).toEqual([[{ field: "id", value: expect.any(String) }]]);
	});

	it("keeps one of two first passwords for an account that has no row yet", async () => {
		const { post, auth, email } = await withoutPassword(on);
		const { internalAdapter, password } = await auth.$context;
		const found = await internalAdapter.findUserByEmail(email);
		if (!found) throw new Error("the person is there");
		// Both have found none before either makes one, and both have made
		// theirs before either looks again.
		const gate = () => {
			let waiting = 0;
			let release = () => {};
			const both = new Promise<void>((resolve) => {
				release = resolve;
			});
			return () => {
				waiting += 1;
				if (waiting === 2) release();
				return both;
			};
		};
		const [hashed, made] = [gate(), gate()];
		const { hash } = password;
		const { linkAccount } = internalAdapter;
		vi.spyOn(password, "hash").mockImplementation(async (value) => {
			await hashed();
			return hash(value);
		});
		const link = vi
			.spyOn(internalAdapter, "linkAccount")
			.mockImplementation(async (data) => {
				const account = await linkAccount(data);
				await made();
				return account;
			});
		const passwords = ["a-first-password", "another-first-password"];
		const answers = await Promise.all(
			passwords.map((newPassword) => post({ newPassword })),
		);
		expect(link).toHaveBeenCalledTimes(2);
		expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
		const won = answers.findIndex(({ status }) => status === 200);
		expect(await answers[1 - won]?.json()).toMatchObject({
			code: "PASSWORD_ALREADY_SET",
		});
		const accounts = await internalAdapter.findAccounts(found.user.id);
		expect(accounts).toHaveLength(1);
		expect(
			await password.verify({
				hash: accounts[0]?.password ?? "",
				password: passwords[won] ?? "",
			}),
		).toBe(true);
	});

	it("refuses a session that signed in too long ago, and one that is not there", async () => {
		const { post, auth, email } = await withoutPassword(on);

		const nobody = await post(
			{ newPassword: "a-long-enough-password" },
			new Headers(),
		);
		expect(nobody.status).toBe(401);

		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
		const stale = await post({ newPassword: "a-long-enough-password" });
		expect(stale.status).toBe(403);
		expect(await stale.json()).toMatchObject({ code: "SESSION_NOT_FRESH" });
		vi.useRealTimers();

		await expect(
			auth.api.signInEmail({
				body: { email, password: "a-long-enough-password" },
			}),
		).rejects.toMatchObject({ statusCode: 401 });
	});

	it("holds the password to the same rules as any other: its length, and a known breach", async () => {
		const { post } = await withoutPassword({
			...on,
			plugins: [haveIBeenPwned()],
		});

		const short = await post({ newPassword: "short" });
		expect(await short.json()).toMatchObject({ code: "PASSWORD_TOO_SHORT" });

		const breached = "a-password-in-a-breach";
		const sha1 = (
			await createHash("SHA-1", "hex").digest(breached)
		).toUpperCase();
		const realFetch = globalThis.fetch;
		vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
			const url = input instanceof Request ? input.url : input.toString();
			if (url.startsWith("https://api.pwnedpasswords.com/range/")) {
				return new Response(`${sha1.substring(5)}:42\n`, { status: 200 });
			}
			return realFetch(input, init);
		});
		const refused = await post({ newPassword: breached });
		expect(refused.status).toBe(400);
		expect(await refused.json()).toMatchObject({
			code: "PASSWORD_COMPROMISED",
		});
	});

	it("is rate limited as the other password routes are", async () => {
		const { post } = await withoutPassword({
			...on,
			rateLimit: { enabled: true },
		});
		const statuses: number[] = [];
		for (let attempt = 0; attempt < 4; attempt++) {
			// oxlint-disable-next-line no-await-in-loop
			statuses.push((await post({ newPassword: "short" })).status);
		}
		expect(statuses).toEqual([400, 400, 400, 429]);
	});
});
