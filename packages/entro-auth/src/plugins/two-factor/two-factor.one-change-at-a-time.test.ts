import { base32 } from "@entro314labs/entro-auth-core/utils/base32";
import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { memoryAdapter } from "../../adapters/memory-adapter";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { adapterWithoutAtomicMethods } from "../../test-utils/legacy-adapter";
import { getTestInstance } from "../../test-utils/test-instance";
import { twoFactor } from ".";

afterEach(() => {
	vi.restoreAllMocks();
	vi.useRealTimers();
});

/** The code an authenticator app shows for a setup address. */
const codeFor = (totpURI: string) => {
	const key = new URL(totpURI).searchParams.get("secret") ?? "";
	return createOTP(new TextDecoder().decode(base32.decode(key))).totp();
};

/**
 * Whether two-factor is on and the row that proves it are two rows, written
 * by two statements, and adapters run without transactions unless they are
 * asked to. A second request of the same person that runs between the two
 * writes of a first would leave them disagreeing. So every change claims the
 * account first, and the second request is told to try again.
 *
 * The second request here is a real one, sent from inside a write of the
 * first: a change made through the adapter would not meet the claim.
 */
describe("two changes to one account's two-factor at the same moment", () => {
	async function signedIn() {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const { user, headers } = await signInWithTestUser();
		const { adapter, internalAdapter } = await auth.$context;
		const password = testUser.password;
		const rows = () =>
			adapter.findMany<{
				secret: string;
				backupCodes: string;
				verified: boolean | null;
			}>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			});
		const isOn = async () =>
			!!(
				(await internalAdapter.findUserById(user.id)) as {
					twoFactorEnabled?: boolean;
				}
			).twoFactorEnabled;
		const startApp = async (as: Headers = headers) => {
			const started = await auth.api.enableTwoFactor({
				body: { password },
				headers: as,
			});
			if (started.method !== "totp") throw new Error("expected totp");
			return started;
		};
		/** Two-factor on by sent codes; the session that turning it on opens. */
		const turnOnBySentCodes = async () => {
			const turnedOn = await auth.api.enableTwoFactor({
				body: { password, method: "otp" },
				headers,
				asResponse: true,
			});
			return convertSetCookieToCookie(turnedOn.headers);
		};
		const told = async (response: Response | undefined) =>
			response ? { status: response.status, ...(await response.json()) } : null;
		return {
			auth,
			adapter,
			internalAdapter,
			user,
			headers,
			password,
			rows,
			isOn,
			startApp,
			turnOnBySentCodes,
			told,
		};
	}
	const tryAgain = { status: 409, code: "SECOND_FACTOR_CHANGE_IN_PROGRESS" };

	it("does not start a setup over while its first code is being verified", async () => {
		const {
			auth,
			internalAdapter,
			headers,
			password,
			rows,
			isOn,
			startApp,
			told,
		} = await signedIn();
		const started = await startApp();
		const [before] = await rows();
		const update = internalAdapter.updateUser.bind(internalAdapter);
		let other: Response | undefined;
		vi.spyOn(internalAdapter, "updateUser").mockImplementationOnce(
			async (...args) => {
				// The row is marked as proved, and two-factor is not on yet.
				other = await auth.api.enableTwoFactor({
					body: { password },
					headers,
					asResponse: true,
				});
				return update(...args);
			},
		);

		await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
		});

		expect(await told(other)).toMatchObject(tryAgain);
		// On, over the app that was proved.
		expect(await isOn()).toBe(true);
		expect(await rows()).toEqual([{ ...before, verified: true }]);
	});

	it("does not finish a setup while two-factor is being turned off", async () => {
		const {
			auth,
			adapter,
			password,
			rows,
			isOn,
			startApp,
			turnOnBySentCodes,
			told,
		} = await signedIn();
		const session = await turnOnBySentCodes();
		const started = await startApp(session);
		const drop = adapter.consumeOne.bind(adapter);
		let other: Response | undefined;
		vi.spyOn(adapter, "consumeOne").mockImplementation((async (
			query: Parameters<typeof drop>[0],
		) => {
			// Two-factor is off by now, and its row is not deleted yet.
			if (query.model === "twoFactor") {
				other = await auth.api.verifyTOTP({
					body: { code: await codeFor(started.totpURI) },
					headers: session,
					asResponse: true,
				});
			}
			return drop(query);
		}) as typeof adapter.consumeOne);

		await auth.api.disableTwoFactor({ body: { password }, headers: session });

		expect(await told(other)).toMatchObject(tryAgain);
		expect(await isOn()).toBe(false);
		expect(await rows()).toEqual([]);
	});

	it("does not finish an app setup while sent codes are being turned on and discard it", async () => {
		const { auth, adapter, headers, password, rows, isOn, startApp, told } =
			await signedIn();
		const started = await startApp();
		const dropAll = adapter.consumeOne.bind(adapter);
		let other: Response | undefined;
		vi.spyOn(adapter, "consumeOne").mockImplementation((async (
			query: Parameters<typeof dropAll>[0],
		) => {
			// Two-factor was found off, and the setup is not discarded yet.
			if (query.model === "twoFactor") {
				other = await auth.api.verifyTOTP({
					body: { code: await codeFor(started.totpURI) },
					headers,
					asResponse: true,
				});
			}
			return dropAll(query);
		}) as typeof adapter.consumeOne);

		await auth.api.enableTwoFactor({
			body: { password, method: "otp" },
			headers,
		});

		// Nobody was told that an app works which is then discarded.
		expect(await told(other)).toMatchObject(tryAgain);
		expect(await isOn()).toBe(true);
		expect(await rows()).toEqual([]);
	});

	it("finishes a setup from before rows recorded it once, whoever else tries", async () => {
		const {
			auth,
			adapter,
			internalAdapter,
			user,
			headers,
			rows,
			isOn,
			startApp,
			told,
		} = await signedIn();
		const started = await startApp();
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { verified: null },
		});
		const verify = async (as: Headers) =>
			auth.api.verifyTOTP({
				body: { code: await codeFor(started.totpURI) },
				headers: as,
				asResponse: true,
			});
		const sessions = async () =>
			(await internalAdapter.listSessions(user.id)).length;
		const before = await sessions();
		const update = internalAdapter.updateUser.bind(internalAdapter);
		let other: Response | undefined;
		vi.spyOn(internalAdapter, "updateUser").mockImplementationOnce(
			async (...args) => {
				other = await verify(headers);
				return update(...args);
			},
		);

		const first = await verify(headers);

		expect(first.status).toBe(200);
		expect(await told(other)).toMatchObject(tryAgain);
		expect(await isOn()).toBe(true);
		expect(await rows()).toMatchObject([{ verified: true }]);
		// Turning two-factor on renewed the session: none added, none ended.
		expect(await sessions()).toBe(before);
		// Sent again afterwards, the same code is a check for a signed-in session:
		// it turns nothing on, and renews the session one for one.
		const again = await verify(convertSetCookieToCookie(first.headers));
		expect(again.status).toBe(200);
		expect(again.headers.get("set-cookie")).toContain("session_token=");
		expect(await sessions()).toBe(before);
	});

	it("lets a sign in through with a row from before rows recorded it, whoever holds the claim", async () => {
		const { auth, adapter, user, headers, rows, startApp } = await signedIn();
		const started = await startApp();
		const on = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});
		expect(on.status).toBe(200);
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { verified: null },
		});
		// Another request of the account is changing its two-factor.
		await adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { twoFactorClaim: `${Date.now() + 30_000}:another request` },
		});
		const signIn = await auth.api.signInEmail({
			body: { email: "test@test.com", password: "test123456" },
			asResponse: true,
		});

		// The second step of a sign in changes nothing that needs the claim.
		const second = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers: convertSetCookieToCookie(signIn.headers),
			asResponse: true,
		});

		expect(second.status).toBe(200);
		expect(await rows()).toMatchObject([{ verified: true }]);
	});

	it("does not answer success when turning two-factor on was refused", async () => {
		const { auth, internalAdapter, headers, isOn, startApp } = await signedIn();
		const started = await startApp();
		// As a database hook that vetoes the update does.
		vi.spyOn(internalAdapter, "updateUser").mockResolvedValueOnce(
			null as never,
		);

		const verified = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});

		expect(verified.status).not.toBe(200);
		expect(await isOn()).toBe(false);
	});

	it("knows its own claim when the write of it reported a failure after it landed", async () => {
		const { auth, adapter, user, headers, password } = await signedIn();
		const write = adapter.incrementOne.bind(adapter);
		let lost = false;
		vi.spyOn(adapter, "incrementOne").mockImplementation((async (
			query: Parameters<typeof write>[0],
		) => {
			const written = await write(query);
			// The claim is written, and the call that wrote it is told it failed.
			if (query.model === "user" && query.set?.twoFactorClaim && !lost) {
				lost = true;
				throw new Error("the answer was lost");
			}
			return written;
		}) as typeof adapter.incrementOne);

		const started = await auth.api.enableTwoFactor({
			body: { password },
			headers,
			asResponse: true,
		});

		expect(started.status).toBe(200);
		expect(lost).toBe(true);
		// And released, as a claim that was taken the plain way is.
		const row = await adapter.findOne<{ twoFactorClaim?: string | null }>({
			model: "user",
			where: [{ field: "id", value: user.id }],
		});
		expect(row?.twoFactorClaim ?? null).toBeNull();
	});

	it("does not hand out new backup codes while a setup is being written", async () => {
		const { auth, adapter, password, startApp, turnOnBySentCodes, told } =
			await signedIn();
		const session = await turnOnBySentCodes();
		const create = adapter.create.bind(adapter);
		let other: Response | undefined;
		vi.spyOn(adapter, "create").mockImplementation((async (
			query: Parameters<typeof create>[0],
		) => {
			const created = await create(query);
			// The row is written, and not yet looked at again.
			if (query.model === "twoFactor") {
				other = await auth.api.generateBackupCodes({
					body: { password },
					headers: session,
					asResponse: true,
				});
			}
			return created;
		}) as typeof adapter.create);

		const started = await startApp(session);

		expect(await told(other)).toMatchObject(tryAgain);
		// The codes it shows are the stored ones.
		expect(started.backupCodes).toHaveLength(10);
	});
});

/**
 * The claim is a member of the account's own row, taken by a write guarded on
 * what it held before. That is one statement on every database, whatever ids
 * it uses and whether or not there is a secondary storage beside it.
 */
describe("the claim on an account, whatever the database", () => {
	it.for([
		{
			database: "a database that numbers its own rows",
			config: { advanced: { database: { generateId: "serial" as const } } },
		},
		{
			database: "an adapter without the atomic methods",
			config: { database: adapterWithoutAtomicMethods() },
		},
		{
			database: "the in-memory adapter",
			config: {
				database: memoryAdapter({
					user: [],
					session: [],
					account: [],
					verification: [],
					twoFactor: [],
				}),
			},
		},
	])("keeps a second request out on $database", async ({ config }) => {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			...config,
			plugins: [twoFactor()],
		});
		const { user, headers } = await signInWithTestUser();
		const { internalAdapter } = await auth.$context;
		const password = testUser.password;
		const started = await auth.api.enableTwoFactor({
			body: { password },
			headers,
		});
		if (started.method !== "totp") throw new Error("expected totp");
		const update = internalAdapter.updateUser.bind(internalAdapter);
		let other: Response | undefined;
		vi.spyOn(internalAdapter, "updateUser").mockImplementationOnce(
			async (...args) => {
				// The row is marked as proved, and two-factor is not on yet.
				other = await auth.api.enableTwoFactor({
					body: { password },
					headers,
					asResponse: true,
				});
				return update(...args);
			},
		);

		await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
		});

		expect(other?.status).toBe(409);
		expect(await other?.json()).toMatchObject({
			code: "SECOND_FACTOR_CHANGE_IN_PROGRESS",
		});
		const stored = (await internalAdapter.findUserById(String(user.id))) as {
			twoFactorEnabled?: boolean;
		};
		expect(stored.twoFactorEnabled).toBe(true);
	});

	it.for([
		{ what: "a value that is no claim", value: () => "planted" },
		{
			what: "a claim dated further ahead than any claim lasts",
			value: () => `${Date.now() + 365 * 24 * 60 * 60 * 1000}:planted`,
		},
	])("is not held for good by $what", async ({ value }) => {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor()],
		});
		const { user, headers } = await signInWithTestUser();
		const { adapter } = await auth.$context;
		await adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { twoFactorClaim: value() },
		});

		const started = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
			asResponse: true,
		});

		expect(started.status).toBe(200);
	});

	it("leaves the row where it is when turning two-factor off was refused", async () => {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const signedInUser = await signInWithTestUser();
		const password = testUser.password;
		const turnedOn = await auth.api.enableTwoFactor({
			body: { password, method: "otp" },
			headers: signedInUser.headers,
			asResponse: true,
		});
		const headers = convertSetCookieToCookie(turnedOn.headers);
		await auth.api.enableTwoFactor({ body: { password }, headers });
		const { adapter, internalAdapter } = await auth.$context;
		// As a database hook that vetoes the update does.
		vi.spyOn(internalAdapter, "updateUser").mockResolvedValueOnce(
			null as never,
		);

		const off = await auth.api.disableTwoFactor({
			body: { password },
			headers,
			asResponse: true,
		});

		expect(await off.json()).toMatchObject({ code: "FAILED_TO_UPDATE_USER" });
		// Still on, so still with its row and the backup codes in it.
		expect(
			await adapter.count({
				model: "twoFactor",
				where: [{ field: "userId", value: signedInUser.user.id }],
			}),
		).toBe(1);
	});

	it("is not shown with the account, and is given back when the change is done", async () => {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor()],
		});
		const { user, headers } = await signInWithTestUser();
		const { adapter } = await auth.$context;
		await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});

		const session = await auth.api.getSession({ headers });
		expect(session?.user).not.toHaveProperty("twoFactorClaim");
		// Nor can the account's owner write it.
		await auth.api
			.updateUser({ body: { twoFactorClaim: "mine" } as never, headers })
			.catch(() => {});
		const row = await adapter.findOne<{ twoFactorClaim?: string | null }>({
			model: "user",
			where: [{ field: "id", value: user.id }],
		});
		expect(row?.twoFactorClaim ?? null).toBeNull();
	});
});

/**
 * A claim is held for a time, not for as long as its request lives: one whose
 * request died must not hold the account for good. A request that is slower
 * than that must therefore stop of its own accord.
 */
describe("a change that takes longer than its claim on the account lasts", () => {
	async function onBySentCodesWithAnApp() {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const signedIn = await signInWithTestUser();
		const password = testUser.password;
		const turnedOn = await auth.api.enableTwoFactor({
			body: { password, method: "otp" },
			headers: signedIn.headers,
			asResponse: true,
		});
		const headers = convertSetCookieToCookie(turnedOn.headers);
		await auth.api.enableTwoFactor({ body: { password }, headers });
		const { adapter } = await auth.$context;
		const claim = async () =>
			(
				await adapter.findOne<{ twoFactorClaim?: string | null }>({
					model: "user",
					where: [{ field: "id", value: signedIn.user.id }],
				})
			)?.twoFactorClaim ?? null;
		const claimFor = (holder: string) =>
			adapter.update({
				model: "user",
				where: [{ field: "id", value: signedIn.user.id }],
				update: { twoFactorClaim: `${Date.now() + 30_000}:${holder}` },
			});
		const codes = async () =>
			(
				await adapter.findOne<{ backupCodes: string }>({
					model: "twoFactor",
					where: [{ field: "userId", value: signedIn.user.id }],
				})
			)?.backupCodes;
		/** Stalls the change, after it has looked and before it writes. */
		const stall = (seconds: number, meanwhile = async () => {}) => {
			vi.useFakeTimers({ toFake: ["Date"] });
			const find = adapter.findOne.bind(adapter);
			vi.spyOn(adapter, "findOne").mockImplementation((async (
				query: Parameters<typeof find>[0],
			) => {
				const found = await find(query);
				if (query.model === "twoFactor") {
					vi.setSystemTime(Date.now() + seconds * 1000);
					await meanwhile();
				}
				return found;
			}) as typeof adapter.findOne);
		};
		const askForCodes = () =>
			auth.api.generateBackupCodes({
				body: { password },
				headers,
				asResponse: true,
			});
		return { claim, claimFor, codes, stall, askForCodes };
	}

	it("writes nothing once its time is up", async () => {
		const { codes, stall, askForCodes } = await onBySentCodesWithAnApp();
		const before = await codes();
		stall(25);

		const asked = await askForCodes();

		// Not the answer of a call that found the account claimed: this one
		// was stopped, and says so.
		expect(asked.status).toBe(409);
		expect(await asked.json()).toMatchObject({
			code: "SECOND_FACTOR_CHANGE_TIMED_OUT",
		});
		expect(await codes()).toBe(before);
	});

	it("does not discard a setup once its time is up", async () => {
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const { user, headers } = await signInWithTestUser();
		const password = testUser.password;
		await auth.api.enableTwoFactor({ body: { password }, headers });
		const { adapter, internalAdapter } = await auth.$context;
		// Stalls the look that comes before the discard, once the claim is held.
		vi.useFakeTimers({ toFake: ["Date"] });
		let claimed = false;
		const write = adapter.incrementOne.bind(adapter);
		vi.spyOn(adapter, "incrementOne").mockImplementation((async (
			query: Parameters<typeof write>[0],
		) => {
			if (query.model === "user" && query.set?.twoFactorClaim) claimed = true;
			return write(query);
		}) as typeof adapter.incrementOne);
		const find = internalAdapter.findUserById.bind(internalAdapter);
		vi.spyOn(internalAdapter, "findUserById").mockImplementation(async (id) => {
			const found = await find(id);
			if (claimed) vi.setSystemTime(Date.now() + 25_000);
			return found;
		});

		const turnedOn = await auth.api.enableTwoFactor({
			body: { password, method: "otp" },
			headers,
			asResponse: true,
		});

		expect(await turnedOn.json()).toMatchObject({
			code: "SECOND_FACTOR_CHANGE_TIMED_OUT",
		});
		expect(
			await adapter.count({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(1);
	});

	it("does not release the claim of the request that took over from it", async () => {
		const { claim, claimFor, stall, askForCodes } =
			await onBySentCodesWithAnApp();
		// Its claim has run out, and another request holds the account now.
		stall(31, async () => {
			await claimFor("the request that took over");
		});

		expect((await askForCodes()).status).toBe(409);

		expect(await claim()).toContain("the request that took over");
	});
});
