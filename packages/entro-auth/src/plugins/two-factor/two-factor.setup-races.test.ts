import type { SecondaryStorage } from "@entro-auth/core/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import type { TwoFactorOptions } from ".";
import { twoFactor } from ".";

afterEach(() => {
	vi.restoreAllMocks();
});

/**
 * Adapters run without transactions unless they are asked to, and nothing
 * makes an account's two-factor row unique. Two calls that start a setup at
 * the same moment must not both stand: the person would keep a secret or codes
 * that are not the stored ones.
 */
describe("authenticator app setups started at the same moment", () => {
	async function signedIn(options: TwoFactorOptions = {}) {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor(options)],
		});
		const { user, headers } = await signInWithTestUser();
		const { adapter, internalAdapter } = await auth.$context;
		const start = () =>
			auth.api.enableTwoFactor({
				body: { password: testUser.password },
				headers,
				asResponse: true,
			});
		const rows = () =>
			adapter.findMany<{ secret: string }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			});
		const isOn = async () =>
			!!(
				(await internalAdapter.findUserById(user.id)) as {
					twoFactorEnabled?: boolean;
				}
			).twoFactorEnabled;
		/** Writes another call's row right after this call wrote its own. */
		const anotherCallCreates = () => {
			const create = adapter.create.bind(adapter);
			vi.spyOn(adapter, "create").mockImplementation((async (
				query: Parameters<typeof create>[0],
			) => {
				const created = await create(query);
				if (query.model === "twoFactor") {
					await create({
						model: "twoFactor",
						data: {
							userId: user.id,
							secret: "the other call's secret",
							backupCodes: "the other call's codes",
							verified: false,
						},
					});
				}
				return created;
			}) as typeof adapter.create);
		};
		return { adapter, user, start, rows, isOn, anotherCallCreates };
	}

	it("withdraws the one that finds another beside it", async () => {
		const { start, rows, anotherCallCreates } = await signedIn();
		anotherCallCreates();

		const lost = await start();

		expect(lost.status).toBe(409);
		expect(await lost.json()).toMatchObject({ code: "SETUP_ALREADY_STARTED" });
		expect((await rows()).map((row) => row.secret)).toEqual([
			"the other call's secret",
		]);
	});

	it("turns nothing on for the one that lost, when no first code is asked for", async () => {
		const { start, isOn, anotherCallCreates } = await signedIn({
			skipVerificationOnEnable: true,
		});
		anotherCallCreates();

		expect((await start()).status).toBe(409);

		expect(await isOn()).toBe(false);
	});

	it("does not overwrite a setup that another call replaced first", async () => {
		const { adapter, user, start, rows } = await signedIn();
		expect((await start()).status).toBe(200);
		const find = adapter.findOne.bind(adapter);
		vi.spyOn(adapter, "findOne").mockImplementation((async (
			query: Parameters<typeof find>[0],
		) => {
			const found = await find(query);
			// The other call, between this one's read and its write.
			if (query.model === "twoFactor") {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
					update: { secret: "the other call's secret" },
				});
			}
			return found;
		}) as typeof adapter.findOne);

		const lost = await start();

		expect(lost.status).toBe(409);
		expect((await rows()).map((row) => row.secret)).toEqual([
			"the other call's secret",
		]);
	});
});

/**
 * With a secondary storage, a session is read from the stored copy of the
 * user, which can lag behind the database. Whether two-factor is on has to
 * come from the database.
 */
describe("a stored session that says two-factor is on when the database says off", () => {
	async function lagging() {
		let sentCode = "";
		const stored = new Map<string, string>();
		const secondaryStorage: SecondaryStorage = {
			get: (key) => stored.get(key) ?? null,
			set: (key, value) => {
				stored.set(key, value);
			},
			delete: (key) => {
				stored.delete(key);
			},
			getAndDelete: (key) => {
				const value = stored.get(key) ?? null;
				stored.delete(key);
				return value;
			},
			increment: (key) => {
				const count = Number(stored.get(key) ?? 0) + 1;
				stored.set(key, String(count));
				return count;
			},
		};
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			secondaryStorage,
			plugins: [
				twoFactor({
					otpOptions: {
						sendOTP: async ({ otp }) => {
							sentCode = otp;
						},
					},
				}),
			],
		});
		const { user, headers } = await signInWithTestUser();
		const { adapter, internalAdapter } = await auth.$context;
		const lag = async () => {
			await internalAdapter.updateUser(user.id, { twoFactorEnabled: true });
			await adapter.update({
				model: "user",
				where: [{ field: "id", value: user.id }],
				update: { twoFactorEnabled: false },
			});
			// The premise: the session answers on, the database off.
			const session = await auth.api.getSession({ headers });
			expect(session?.user).toMatchObject({ twoFactorEnabled: true });
			expect(await isOn()).toBe(false);
		};
		const isOn = async () =>
			!!(
				(await internalAdapter.findUserById(user.id)) as {
					twoFactorEnabled?: boolean;
				}
			).twoFactorEnabled;
		return { auth, testUser, headers, lag, isOn, code: () => sentCode };
	}

	it("still discards an unfinished app setup when sent codes are turned on", async () => {
		const { auth, testUser, headers, lag } = await lagging();
		const started = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");
		await lag();

		await auth.api.enableTwoFactor({
			body: { password: testUser.password, method: "otp" },
			headers,
		});

		const signIn = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			asResponse: true,
		});
		const used = await auth.api.verifyBackupCode({
			body: { code: started.backupCodes[0]! },
			headers: convertSetCookieToCookie(signIn.headers),
			asResponse: true,
		});
		expect(await used.json()).toMatchObject({
			code: "BACKUP_CODES_NOT_ENABLED",
		});
	});

	it("still turns two-factor on when a sent code is verified", async () => {
		const { auth, headers, lag, isOn, code } = await lagging();
		await lag();
		await auth.api.sendTwoFactorOTP({ headers, body: {} });

		await auth.api.verifyTwoFactorOTP({ headers, body: { code: code() } });

		expect(await isOn()).toBe(true);
	});
});
