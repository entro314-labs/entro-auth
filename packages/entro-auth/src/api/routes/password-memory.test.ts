import { base32 } from "@entro-auth/core/utils/base32";
import { memoryAdapter } from "@entro-auth/memory-adapter";
import { afterEach, describe, expect, it, vi } from "vitest";
import { entroAuth } from "../../auth/full";
import { emailOTP } from "../../plugins/email-otp";
import { phoneNumber } from "../../plugins/phone-number";
import { twoFactor } from "../../plugins/two-factor";
import { nextTotpCode } from "../../plugins/two-factor/test-totp";
import { adapterWithoutAtomicMethods } from "../../test-utils/legacy-adapter";
import { send, withCookies } from "../../test-utils/secret-rotation";

const EMAIL = "person@test.com";
const OLD = "old-password-1";
const NEW = "new-password-1";

afterEach(() => {
	vi.restoreAllMocks();
});

/**
 * Until a change is applied, other requests see the old password. These are
 * real ones: they start and end while it is under way, and are let in. Only
 * the second revocation can find what they leave.
 */
describe.each([
	"/change-password",
	"/reset-password",
	"/email-otp/reset-password",
	"/phone-number/reset-password",
] as const)("a sign-in while %s is not committed yet", (path) => {
	const PHONE = "+15550001";

	const setup = async () => {
		const sent = { link: "", code: "" };
		const auth = entroAuth({
			secret: "test-secret-that-is-at-least-32-chars-long!!",
			baseURL: "http://localhost:3000",
			rateLimit: { enabled: false },
			database: memoryAdapter({}),
			emailAndPassword: {
				enabled: true,
				password: {
					hash: async (password) => `hash:${password}`,
					verify: async ({ hash, password }) => hash === `hash:${password}`,
				},
				sendResetPassword: async ({ token }) => {
					sent.link = token;
				},
			},
			plugins: [
				twoFactor(),
				emailOTP({
					sendVerificationOTP: async ({ otp }) => {
						sent.code = otp;
					},
				}),
				phoneNumber({
					sendOTP: () => {},
					sendPasswordResetOTP: ({ code }) => {
						sent.code = code;
					},
				}),
			],
		});
		const post = (to: string, body: object, headers?: Headers) =>
			send({ auth }, to, { body, headers });
		const joined = await post("/sign-up/email", {
			email: EMAIL,
			password: OLD,
			name: "Person",
		});
		const { user } = await joined.clone().json();
		const { adapter, internalAdapter } = await auth.$context;
		await adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { phoneNumber: PHONE, phoneNumberVerified: true },
		});
		let cookies = withCookies(joined);
		const signIn = (password = OLD) =>
			post("/sign-in/email", { email: EMAIL, password });
		const enableSecondStep = async () => {
			const enabled = await post(
				"/two-factor/enable",
				{ password: OLD },
				cookies,
			);
			const { totpURI } = await enabled.json();
			const secret = new TextDecoder().decode(
				base32.decode(new URL(totpURI).searchParams.get("secret") ?? ""),
			);
			const code = async () => ({ code: await nextTotpCode(secret) });
			cookies = withCookies(
				await post("/two-factor/verify-totp", await code(), cookies),
				cookies,
			);
			return code;
		};
		const ways = {
			"/change-password": () =>
				post(
					"/change-password",
					{ currentPassword: OLD, newPassword: NEW, revokeOtherSessions: true },
					cookies,
				),
			"/reset-password": async () => {
				await post("/request-password-reset", { email: EMAIL });
				return post("/reset-password", { newPassword: NEW, token: sent.link });
			},
			"/email-otp/reset-password": async () => {
				await post("/email-otp/request-password-reset", { email: EMAIL });
				return post("/email-otp/reset-password", {
					email: EMAIL,
					otp: sent.code,
					password: NEW,
				});
			},
			"/phone-number/reset-password": async () => {
				await post("/phone-number/request-password-reset", {
					phoneNumber: PHONE,
				});
				return post("/phone-number/reset-password", {
					phoneNumber: PHONE,
					otp: sent.code,
					newPassword: NEW,
				});
			},
		};
		/** Runs `race` once the password is written and sessions are ended. */
		const whileUncommitted = (race: () => Promise<Response>) => {
			const remove = internalAdapter.deleteUserSessions;
			const raced: { answer?: Response } = {};
			vi.spyOn(internalAdapter, "deleteUserSessions").mockImplementationOnce(
				async (userId) => {
					await remove(userId);
					raced.answer = await race();
				},
			);
			return raced;
		};
		const isLive = async (headers: Headers) =>
			(await (await send({ auth }, "/get-session", { headers })).json()) !==
			null;
		return {
			post,
			signIn,
			enableSecondStep,
			ways,
			whileUncommitted,
			isLive,
		};
	};

	it("does not outlast it, by the password", async () => {
		const { signIn, ways, whileUncommitted, isLive } = await setup();
		const raced = whileUncommitted(() => signIn());
		expect((await ways[path]()).status).toBe(200);
		expect(raced.answer?.status).toBe(200);
		expect(await isLive(withCookies(raced.answer ?? new Response()))).toBe(
			false,
		);
		expect((await signIn()).status).toBe(401);
		expect((await signIn(NEW)).status).toBe(200);
	});

	it("does not outlast it, by a second step", async () => {
		const { post, signIn, enableSecondStep, ways, whileUncommitted, isLive } =
			await setup();
		const code = await enableSecondStep();
		const held = withCookies(await signIn());
		const raced = whileUncommitted(async () =>
			post("/two-factor/verify-totp", await code(), held),
		);
		expect((await ways[path]()).status).toBe(200);
		expect(raced.answer?.status).toBe(200);
		expect(
			await isLive(withCookies(raced.answer ?? new Response(), held)),
		).toBe(false);
	});
});

/**
 * An adapter without `incrementOne` is served by a look and a conditional
 * `updateMany`, whose count says whether the password was written.
 */
describe("a new password with an adapter without incrementOne", () => {
	const DOWN = new Error("the connection broke");
	type Around = NonNullable<Parameters<typeof adapterWithoutAtomicMethods>[0]>;
	const ofPassword = (query: Parameters<Around>[1]) =>
		query.update.password === `hash:${NEW}`;
	const saved: Record<string, Around> = {
		"counts right": (write) => write(),
		"counts none after a write": async (write, query) => {
			const count = await write();
			return ofPassword(query) ? 0 : count;
		},
		"counts two after a write": async (write, query) => {
			const count = await write();
			return ofPassword(query) ? 2 : count;
		},
		"fails after a write": async (write, query) => {
			const count = await write();
			if (ofPassword(query)) throw DOWN;
			return count;
		},
	};
	const setup = async (around: Around) => {
		let link = "";
		const failedWith: unknown[] = [];
		const auth = entroAuth({
			secret: "test-secret-that-is-at-least-32-chars-long!!",
			baseURL: "http://localhost:3000",
			rateLimit: { enabled: false },
			database: adapterWithoutAtomicMethods(around),
			onAPIError: {
				onError: (error) => {
					failedWith.push(error);
				},
			},
			emailAndPassword: {
				enabled: true,
				password: {
					hash: async (password) => `hash:${password}`,
					verify: async ({ hash, password }) => hash === `hash:${password}`,
				},
				sendResetPassword: async ({ token }) => {
					link = token;
				},
			},
		});
		const post = (path: string, body: object, headers?: Headers) =>
			send({ auth }, path, { body, headers });
		const joined = await post("/sign-up/email", {
			email: EMAIL,
			password: OLD,
			name: "Person",
		});
		const cookies = withCookies(joined);
		const signIn = (password: string) =>
			post("/sign-in/email", { email: EMAIL, password });
		const other = withCookies(await signIn(OLD));
		return {
			failedWith,
			signIn,
			isLive: async () =>
				(await (
					await send({ auth }, "/get-session", { headers: other })
				).json()) !== null,
			ways: {
				"/change-password": () =>
					post(
						"/change-password",
						{
							currentPassword: OLD,
							newPassword: NEW,
							revokeOtherSessions: true,
						},
						cookies,
					),
				"/reset-password": async () => {
					await post("/request-password-reset", { email: EMAIL });
					return post("/reset-password", { newPassword: NEW, token: link });
				},
			},
		};
	};
	const paths = ["/change-password", "/reset-password"] as const;

	it.each(
		paths.flatMap((path) => Object.keys(saved).map((how) => ({ path, how }))),
	)("is told as saved when it $how ($path)", async ({ path, how }) => {
		const world = await setup(saved[how] ?? ((write) => write()));
		expect((await world.ways[path]()).status).toBe(200);
		expect((await world.signIn(NEW)).status).toBe(200);
		expect((await world.signIn(OLD)).status).toBe(401);
		expect(await world.isLive()).toBe(false);
	});

	it.each(paths)(
		"fails, and is not refused, when the row never holds still (%s)",
		async (path) => {
			let tries = 0;
			const world = await setup(async (write, query, database) => {
				if (ofPassword(query)) {
					tries += 1;
					await database.updateMany({
						model: "account",
						where: [],
						update: { updatedAt: new Date(Date.now() + tries * 1000) },
					});
				}
				return write();
			});
			expect((await world.ways[path]()).status).toBe(500);
			expect(tries).toBe(5);
			expect(world.failedWith).toEqual([
				expect.objectContaining({
					message: expect.stringContaining("due to contention"),
				}),
			]);
			expect((await world.signIn(OLD)).status).toBe(200);
			expect(await world.isLive()).toBe(true);
		},
	);
});
