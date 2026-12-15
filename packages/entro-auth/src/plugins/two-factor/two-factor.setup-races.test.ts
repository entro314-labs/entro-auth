import type { SecondaryStorage } from "@entro-auth/core/db";
import { base32 } from "@entro-auth/core/utils/base32";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import type { TwoFactorOptions } from ".";
import { twoFactor } from ".";
import { nextTotpCode } from "./test-totp";

afterEach(() => {
	vi.restoreAllMocks();
});

/** The code an authenticator app shows for a setup address. */
const codeFor = (totpURI: string) => {
	const key = new URL(totpURI).searchParams.get("secret") ?? "";
	return nextTotpCode(new TextDecoder().decode(base32.decode(key)));
};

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
			adapter.findMany<{ secret: string; verified: boolean }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			});
		const isOn = async () =>
			!!(
				(await internalAdapter.findUserById(user.id)) as {
					twoFactorEnabled?: boolean;
				}
			).twoFactorEnabled;
		/** Writes another call's row just before this call writes its own. */
		const anotherCallCreates = () => {
			const create = adapter.create.bind(adapter);
			vi.spyOn(adapter, "create").mockImplementation((async (
				query: Parameters<typeof create>[0],
			) => {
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
				return create(query);
			}) as typeof adapter.create);
		};
		return {
			auth,
			adapter,
			internalAdapter,
			user,
			headers,
			start,
			rows,
			isOn,
			anotherCallCreates,
		};
	}

	it("an account holds one row: the database refuses a second", async () => {
		const { adapter, user, rows } = await signedIn();
		const row = (secret: string) =>
			adapter.create({
				model: "twoFactor",
				data: { userId: user.id, secret, backupCodes: "[]", verified: false },
			});
		await row("the first");

		await expect(row("a second")).rejects.toThrow();

		expect((await rows()).map((stored) => stored.secret)).toEqual([
			"the first",
		]);
	});

	it("answers conflict to the one whose row the database refused", async () => {
		const { start, rows, anotherCallCreates } = await signedIn();
		anotherCallCreates();

		const lost = await start();

		expect(lost.status).toBe(409);
		expect(await lost.json()).toMatchObject({ code: "SETUP_ALREADY_STARTED" });
		expect((await rows()).map((row) => row.secret)).toEqual([
			"the other call's secret",
		]);
	});

	it("stands when the write of its row reports a failure after it landed", async () => {
		const { auth, adapter, headers, isOn } = await signedIn();
		const create = adapter.create.bind(adapter);
		vi.spyOn(adapter, "create").mockImplementation((async (
			query: Parameters<typeof create>[0],
		) => {
			const created = await create(query);
			if (query.model === "twoFactor") throw new Error("the answer was lost");
			return created;
		}) as typeof adapter.create);

		// The row that is there is this call's own: no conflict with itself.
		const started = await auth.api.enableTwoFactor({
			body: { password: "test123456" },
			headers,
		});

		if (started.method !== "totp") throw new Error("expected totp");
		expect(started.backupCodes).toHaveLength(10);
		await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
		});
		expect(await isOn()).toBe(true);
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

	it("withdraws the one whose replacement was itself replaced", async () => {
		const { adapter, user, start, rows } = await signedIn();
		expect((await start()).status).toBe(200);
		const write = adapter.incrementOne.bind(adapter);
		vi.spyOn(adapter, "incrementOne").mockImplementation((async (
			query: Parameters<typeof write>[0],
		) => {
			const written = await write(query);
			// The other call, between this one's write and its second look.
			if (query.model === "twoFactor") {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
					update: { secret: "the other call's secret" },
				});
			}
			return written;
		}) as typeof adapter.incrementOne);

		expect((await start()).status).toBe(409);
		expect((await rows()).map((row) => row.secret)).toEqual([
			"the other call's secret",
		]);
	});

	it("leaves the winner's row alone when the row it read was withdrawn", async () => {
		const { adapter, user, start, rows } = await signedIn();
		expect((await start()).status).toBe(200);
		const find = adapter.findOne.bind(adapter);
		vi.spyOn(adapter, "findOne").mockImplementation((async (
			query: Parameters<typeof find>[0],
		) => {
			const found = await find(query);
			// After this call read the row: its writer withdraws it, and a
			// third call's setup stands.
			if (query.model === "twoFactor") {
				await adapter.deleteMany({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
				});
				await adapter.create({
					model: "twoFactor",
					data: {
						userId: user.id,
						secret: "the winner's secret",
						backupCodes: "the winner's codes",
						verified: false,
					},
				});
			}
			return found;
		}) as typeof adapter.findOne);

		expect((await start()).status).toBe(409);

		expect((await rows()).map((row) => row.secret)).toEqual([
			"the winner's secret",
		]);
	});

	it("does not withdraw a row that another call replaced in place", async () => {
		const { adapter, user, start, rows } = await signedIn();
		const create = adapter.create.bind(adapter);
		vi.spyOn(adapter, "create").mockImplementation((async (
			query: Parameters<typeof create>[0],
		) => {
			const created = await create(query);
			// The other call read this row and replaced it, keeping its id.
			if (query.model === "twoFactor") {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
					update: { secret: "the other call's secret" },
				});
			}
			return created;
		}) as typeof adapter.create);

		expect((await start()).status).toBe(409);

		expect((await rows()).map((row) => row.secret)).toEqual([
			"the other call's secret",
		]);
	});

	it("does not replace a setup that was finished since it was read", async () => {
		const { adapter, user, start, rows } = await signedIn();
		expect((await start()).status).toBe(200);
		const [before] = await rows();
		const find = adapter.findOne.bind(adapter);
		vi.spyOn(adapter, "findOne").mockImplementation((async (
			query: Parameters<typeof find>[0],
		) => {
			const found = await find(query);
			// The first code from the app is verified meanwhile.
			if (query.model === "twoFactor") {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
					update: { verified: true },
				});
			}
			return found;
		}) as typeof adapter.findOne);

		expect((await start()).status).toBe(409);

		expect(await rows()).toEqual([{ ...before, verified: true }]);
	});

	it("is not finished by a second code when turning two-factor on failed after the first: it is started over", async () => {
		const { auth, internalAdapter, headers, start, rows, isOn } =
			await signedIn();
		const begin = async () => {
			const started = await auth.api.enableTwoFactor({
				body: { password: "test123456" },
				headers,
			});
			if (started.method !== "totp") throw new Error("expected totp");
			return started.totpURI;
		};
		const verify = async (totpURI: string) =>
			auth.api.verifyTOTP({
				body: { code: await codeFor(totpURI) },
				headers,
				asResponse: true,
			});
		const first = await begin();
		// The row is marked as proved, then the account is not updated.
		vi.spyOn(internalAdapter, "updateUser").mockRejectedValueOnce(
			new Error("the database went away"),
		);
		await expect(verify(first)).rejects.toThrow("the database went away");
		expect(await rows()).toMatchObject([{ verified: true }]);
		expect(await isOn()).toBe(false);

		// A setup is finished once. What is left is not one that is waiting.
		const again = await verify(first);
		expect(await again.json()).toMatchObject({ code: "TOTP_NOT_ENABLED" });
		expect(await isOn()).toBe(false);

		// Starting over asks for the password, and gives a new secret.
		expect((await start()).status).toBe(200);
		const second = await begin();
		// The new secret lives on the same row, where the two codes above spent
		// their time steps: skip those.
		await codeFor(second);
		await codeFor(second);
		expect((await verify(second)).status).toBe(200);
		expect(await isOn()).toBe(true);
	});

	it("does not turn two-factor on again with the app of a row that turning it off left behind", async () => {
		const { auth, adapter, headers, rows, isOn } = await signedIn();
		const started = await auth.api.enableTwoFactor({
			body: { password: "test123456" },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");
		const on = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});
		const session = convertSetCookieToCookie(on.headers);
		// Two-factor is turned off, and the row is not deleted.
		vi.spyOn(adapter, "consumeOne").mockRejectedValueOnce(
			new Error("the database went away"),
		);
		await expect(
			auth.api.disableTwoFactor({
				body: { password: "test123456" },
				headers: session,
			}),
		).rejects.toThrow("the database went away");
		expect(await rows()).toMatchObject([{ verified: true }]);
		expect(await isOn()).toBe(false);

		// Whoever holds a session and the app does not hold the password.
		const again = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers: session,
			asResponse: true,
		});

		expect(await again.json()).toMatchObject({ code: "TOTP_NOT_ENABLED" });
		expect(await isOn()).toBe(false);
	});

	it("is started over by the next try when turning two-factor on failed", async () => {
		const { internalAdapter, start, rows, isOn } = await signedIn({
			skipVerificationOnEnable: true,
		});
		// The row is written as verified, then the account is not updated.
		vi.spyOn(internalAdapter, "updateUser").mockRejectedValueOnce(
			new Error("the database went away"),
		);
		await expect(start()).rejects.toThrow("the database went away");
		expect(await rows()).toMatchObject([{ verified: true }]);
		expect(await isOn()).toBe(false);

		// Not "already enabled": off means the row was never finished.
		expect((await start()).status).toBe(200);

		expect(await isOn()).toBe(true);
	});

	it("does not turn on with a code for a setup that was replaced meanwhile", async () => {
		const { auth, adapter, user, headers, isOn } = await signedIn();
		const started = await auth.api.enableTwoFactor({
			body: { password: "test123456" },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");
		const find = adapter.findOne.bind(adapter);
		vi.spyOn(adapter, "findOne").mockImplementation((async (
			query: Parameters<typeof find>[0],
		) => {
			const found = await find(query);
			// Another call starts the setup again after this one read it.
			if (query.model === "twoFactor") {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
					update: { secret: "the other call's secret" },
				});
			}
			return found;
		}) as typeof adapter.findOne);

		const verified = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});

		expect(verified.status).toBe(409);
		expect(await isOn()).toBe(false);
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
		/** The other way round: the session says off, the database on. */
		const lagBehindOn = async () => {
			await internalAdapter.updateUser(user.id, { twoFactorEnabled: false });
			await adapter.update({
				model: "user",
				where: [{ field: "id", value: user.id }],
				update: { twoFactorEnabled: true },
			});
			const session = await auth.api.getSession({ headers });
			expect(session?.user).toMatchObject({ twoFactorEnabled: false });
			expect(await isOn()).toBe(true);
		};
		return {
			auth,
			testUser,
			user,
			headers,
			lag,
			lagBehindOn,
			isOn,
			code: () => sentCode,
		};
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
			body: { code: started.backupCodes?.[0] ?? "" },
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

	it("still turns two-factor on when the first code from the app is verified", async () => {
		const { auth, testUser, headers, lag, isOn } = await lagging();
		await lag();
		const started = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");

		await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
		});

		expect(await isOn()).toBe(true);
	});

	it("does not hand out new backup codes while the database says two-factor is off", async () => {
		const { auth, testUser, user, headers, lag } = await lagging();
		const started = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		await lag();

		const asked = await auth.api.generateBackupCodes({
			body: { password: testUser.password },
			headers,
			asResponse: true,
		});

		expect(await asked.json()).toMatchObject({
			code: "TWO_FACTOR_NOT_ENABLED",
		});
		// The setup that is waiting keeps the codes it was started with.
		const stored = await auth.api.viewBackupCodes({
			body: { userId: user.id },
		});
		expect(stored.backupCodes).toEqual(
			started.method === "totp" ? started.backupCodes : null,
		);
	});

	it("hands out new backup codes when the database says on, the other way round", async () => {
		const { auth, testUser, headers, lagBehindOn } = await lagging();
		await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		await lagBehindOn();

		const asked = await auth.api.generateBackupCodes({
			body: { password: testUser.password },
			headers,
		});

		expect(asked.backupCodes).toHaveLength(10);
	});

	it("keeps the backup codes of an account that has two-factor on, the other way round", async () => {
		const { auth, testUser, user, headers, lagBehindOn } = await lagging();
		const start = async () => {
			const started = await auth.api.enableTwoFactor({
				body: { password: testUser.password },
				headers,
			});
			if (started.method !== "totp") throw new Error("expected totp");
			return started.backupCodes;
		};
		// An app setup is started and left: its codes are the account's.
		const kept = await start();
		await lagBehindOn();

		expect(await start()).toBeUndefined();

		const stored = await auth.api.viewBackupCodes({
			body: { userId: user.id },
		});
		expect(stored.backupCodes).toEqual(kept);
	});
});

/**
 * With two-factor on, the backup codes in the row are the ones the person
 * saved. A setup that is started must not replace them, since it may be left
 * unfinished, nor show them again.
 */
describe("an authenticator app setup on an account that has two-factor on already", () => {
	async function onBySentCodes() {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const signedIn = await signInWithTestUser();
		const turnedOn = await auth.api.enableTwoFactor({
			body: { password: testUser.password, method: "otp" },
			headers: signedIn.headers,
			asResponse: true,
		});
		const headers = convertSetCookieToCookie(turnedOn.headers);
		const startApp = async () => {
			const started = await auth.api.enableTwoFactor({
				body: { password: testUser.password },
				headers,
			});
			if (started.method !== "totp") throw new Error("expected totp");
			return started;
		};
		const storedCodes = async () =>
			(await auth.api.viewBackupCodes({ body: { userId: signedIn.user.id } }))
				.backupCodes;
		return { auth, testUser, headers, startApp, storedCodes };
	}

	it("is given backup codes when the account holds none", async () => {
		const { startApp, storedCodes } = await onBySentCodes();

		const started = await startApp();

		expect(started.backupCodes).toHaveLength(10);
		expect(await storedCodes()).toEqual(started.backupCodes);
	});

	it("stands when new backup codes are asked for while it is being written", async () => {
		const { auth, headers, startApp } = await onBySentCodes();
		const { adapter } = await auth.$context;
		const create = adapter.create.bind(adapter);
		vi.spyOn(adapter, "create").mockImplementation((async (
			query: Parameters<typeof create>[0],
		) => {
			const created = await create(query);
			// `generateBackupCodes`, between this call's write and its
			// second look: whoever asked was shown the new codes.
			if (query.model === "twoFactor") {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "id", value: created.id }],
					update: { backupCodes: "the codes asked for meanwhile" },
				});
			}
			return created;
		}) as typeof adapter.create);

		// Not a conflict: the secret that is stored is this call's.
		const started = await startApp();

		// Its own codes are not the stored ones, so it shows none.
		expect("backupCodes" in started).toBe(false);
		const proved = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});
		expect(proved.status).toBe(200);
	});

	it("stands when a backup code is used while it is being written", async () => {
		const { auth, headers, startApp } = await onBySentCodes();
		await startApp();
		const { adapter } = await auth.$context;
		const write = adapter.incrementOne.bind(adapter);
		vi.spyOn(adapter, "incrementOne").mockImplementation((async (
			query: Parameters<typeof write>[0],
		) => {
			const written = await write(query);
			// A sign in spends one of the account's codes meanwhile.
			if (query.model === "twoFactor" && written) {
				await adapter.update({
					model: "twoFactor",
					where: [{ field: "id", value: (written as { id: string }).id }],
					update: { backupCodes: "one code fewer" },
				});
			}
			return written;
		}) as typeof adapter.incrementOne);

		const started = await startApp();

		vi.restoreAllMocks();
		const proved = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});
		expect(proved.status).toBe(200);
	});

	it("keeps the codes the account holds, and does not show them again", async () => {
		const { startApp, storedCodes } = await onBySentCodes();
		const first = await startApp();

		// The first setup was left; its codes work, and were saved.
		const second = await startApp();

		expect(second.totpURI).not.toBe(first.totpURI);
		expect("backupCodes" in second).toBe(false);
		expect(await storedCodes()).toEqual(first.backupCodes);
	});
});
