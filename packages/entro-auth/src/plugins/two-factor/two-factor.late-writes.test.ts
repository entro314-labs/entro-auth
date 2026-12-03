import { base32 } from "@entro314labs/entro-auth-core/utils/base32";
import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convertSetCookieToCookie } from "../../test-utils/headers";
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

type Method = (...args: never[]) => Promise<unknown>;

/**
 * A claim on an account lasts for a time. A write that was begun under it can
 * still be on its way when the claim has run out and another request has taken
 * the account over and finished. Nothing can stop a write that is on its way,
 * so each one is made to change nothing when it lands late: guarded, in its
 * own statement, on the claim or on what it was decided on.
 *
 * Here the first write of a kind is held back until the clock has passed the
 * claim and a real second request has taken over and completed.
 */
describe("a write that lands after its claim on the account has run out", () => {
	async function signedIn() {
		vi.useFakeTimers({ toFake: ["Date"] });
		const { auth, testUser, signInWithTestUser } = await getTestInstance({
			plugins: [twoFactor({ otpOptions: { sendOTP: async () => {} } })],
		});
		const { user, headers } = await signInWithTestUser();
		const { adapter, internalAdapter } = await auth.$context;
		const password = testUser.password;
		const rows = () =>
			adapter.findMany<{ secret: string; verified: boolean | null }>({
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
		const turnOnBySentCodes = async () => {
			const turnedOn = await auth.api.enableTwoFactor({
				body: { password, method: "otp" },
				headers,
				asResponse: true,
			});
			return convertSetCookieToCookie(turnedOn.headers);
		};
		/**
		 * Holds back the first call that `matches`, on any of the `methods`,
		 * until the claim has run out and `meanwhile` has been done.
		 */
		const landLate = (
			object: object,
			methods: string[],
			matches: (query: Record<string, unknown>, more?: unknown) => boolean,
			meanwhile: () => Promise<unknown>,
		) => {
			let held = false;
			for (const method of methods) {
				const target = object as Record<string, Method>;
				const real = target[method]!.bind(object);
				vi.spyOn(target, method).mockImplementation((async (
					...args: unknown[]
				) => {
					if (!held && matches(args[0] as Record<string, unknown>, args[1])) {
						held = true;
						vi.setSystemTime(Date.now() + 31_000);
						await meanwhile();
					}
					return real(...(args as never[]));
				}) as Method);
			}
		};
		const told = async (response: Response) => ({
			status: response.status,
			...(await response.json()),
		});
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
			landLate,
			told,
		};
	}
	const stopped = { status: 409, code: "SECOND_FACTOR_CHANGE_TIMED_OUT" };
	const turnsOn = (query: unknown, data?: unknown) =>
		(data as { twoFactorEnabled?: boolean } | undefined)?.twoFactorEnabled ===
		true;
	const turnsOff = (query: unknown, data?: unknown) =>
		(data as { twoFactorEnabled?: boolean } | undefined)?.twoFactorEnabled ===
		false;
	const onTwoFactor = (query: Record<string, unknown>) =>
		query.model === "twoFactor";

	it("does not turn two-factor on over a setup that was removed meanwhile", async () => {
		const {
			auth,
			internalAdapter,
			headers,
			password,
			rows,
			isOn,
			startApp,
			landLate,
			told,
		} = await signedIn();
		const started = await startApp();
		landLate(internalAdapter, ["updateUser"], turnsOn, () =>
			// The row is marked as proved. Two-factor is turned off, row and all.
			auth.api.disableTwoFactor({ body: { password }, headers }),
		);

		const verified = await auth.api.verifyTOTP({
			body: { code: await codeFor(started.totpURI) },
			headers,
			asResponse: true,
		});

		expect(await told(verified)).toMatchObject(stopped);
		expect(await isOn()).toBe(false);
		expect(await rows()).toEqual([]);
	});

	it("does not turn two-factor off under an app that was proved meanwhile", async () => {
		const {
			auth,
			internalAdapter,
			password,
			rows,
			isOn,
			startApp,
			turnOnBySentCodes,
			landLate,
			told,
		} = await signedIn();
		const session = await turnOnBySentCodes();
		const started = await startApp(session);
		landLate(internalAdapter, ["updateUser"], turnsOff, async () =>
			auth.api.verifyTOTP({
				body: { code: await codeFor(started.totpURI) },
				headers: session,
			}),
		);

		const off = await auth.api.disableTwoFactor({
			body: { password },
			headers: session,
			asResponse: true,
		});

		expect(await told(off)).toMatchObject(stopped);
		expect(await isOn()).toBe(true);
		expect(await rows()).toMatchObject([{ verified: true }]);
	});

	it("does not delete a setup that was started after two-factor was turned off", async () => {
		const {
			auth,
			adapter,
			password,
			rows,
			startApp,
			turnOnBySentCodes,
			landLate,
		} = await signedIn();
		const session = await turnOnBySentCodes();
		await startApp(session);
		let restarted: Awaited<ReturnType<typeof startApp>> | undefined;
		landLate(
			adapter,
			["delete", "deleteMany", "consumeOne"],
			onTwoFactor,
			async () => {
				// Two-factor is off by now. A setup is started over the row
				// that is about to be deleted.
				restarted = await startApp(session);
			},
		);

		const off = await auth.api.disableTwoFactor({
			body: { password },
			headers: session,
			asResponse: true,
		});
		expect(off.status).toBe(200);

		// The setup that was answered is the one that is stored.
		expect(await rows()).toHaveLength(1);
		const proved = await auth.api.verifyTOTP({
			body: { code: await codeFor(restarted?.totpURI ?? "") },
			headers: convertSetCookieToCookie(off.headers),
			asResponse: true,
		});
		expect(proved.status).toBe(200);
	});

	it("does not discard a setup that was finished meanwhile", async () => {
		const {
			auth,
			adapter,
			headers,
			password,
			rows,
			isOn,
			startApp,
			landLate,
			told,
		} = await signedIn();
		const started = await startApp();
		landLate(
			adapter,
			["delete", "deleteMany", "consumeOne"],
			onTwoFactor,
			async () =>
				auth.api.verifyTOTP({
					body: { code: await codeFor(started.totpURI) },
					headers,
				}),
		);

		const turnedOn = await auth.api.enableTwoFactor({
			body: { password, method: "otp" },
			headers,
			asResponse: true,
		});

		expect(await told(turnedOn)).toMatchObject(stopped);
		// The app that was proved is still there, and two-factor is on by it.
		expect(await isOn()).toBe(true);
		expect(await rows()).toMatchObject([{ verified: true }]);
	});

	it("does not replace backup codes that were handed out meanwhile", async () => {
		const {
			auth,
			adapter,
			user,
			password,
			startApp,
			turnOnBySentCodes,
			landLate,
			told,
		} = await signedIn();
		const session = await turnOnBySentCodes();
		await startApp(session);
		const ask = () =>
			auth.api.generateBackupCodes({
				body: { password },
				headers: session,
				asResponse: true,
			});
		let handedOut: string[] = [];
		landLate(
			adapter,
			["update", "incrementOne"],
			(query) =>
				query.model === "twoFactor" &&
				"backupCodes" in
					((query.update ?? query.set ?? {}) as Record<string, unknown>),
			async () => {
				handedOut = (await (await ask()).json()).backupCodes;
			},
		);

		const late = await ask();

		expect(await told(late)).toMatchObject(stopped);
		expect(handedOut).toHaveLength(10);
		const stored = await auth.api.viewBackupCodes({
			body: { userId: user.id },
		});
		expect(stored.backupCodes).toEqual(handedOut);
	});

	it("does not delete a setup that was finished after two-factor was turned off", async () => {
		const {
			auth,
			adapter,
			password,
			rows,
			isOn,
			startApp,
			turnOnBySentCodes,
			landLate,
		} = await signedIn();
		const session = await turnOnBySentCodes();
		const started = await startApp(session);
		landLate(
			adapter,
			["delete", "deleteMany", "consumeOne"],
			onTwoFactor,
			async () =>
				// Two-factor is off by now. The setup that is about to be
				// deleted is finished, which turns two-factor on again.
				auth.api.verifyTOTP({
					body: { code: await codeFor(started.totpURI) },
					headers: session,
				}),
		);

		await auth.api.disableTwoFactor({
			body: { password },
			headers: session,
			asResponse: true,
		});

		// On, by the app that was proved: its row is still there.
		expect(await isOn()).toBe(true);
		expect(await rows()).toMatchObject([{ verified: true }]);
	});

	it("does not replace a setup from before rows recorded it that was finished meanwhile", async () => {
		const {
			auth,
			adapter,
			user,
			headers,
			password,
			rows,
			isOn,
			startApp,
			landLate,
			told,
		} = await signedIn();
		const started = await startApp();
		await adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { verified: null },
		});
		const [before] = await rows();
		landLate(
			adapter,
			["incrementOne"],
			(query) =>
				query.model === "twoFactor" &&
				"secret" in ((query.set ?? {}) as Record<string, unknown>),
			async () =>
				auth.api.verifyTOTP({
					body: { code: await codeFor(started.totpURI) },
					headers,
				}),
		);

		const restarted = await auth.api.enableTwoFactor({
			body: { password },
			headers,
			asResponse: true,
		});

		expect(await told(restarted)).toMatchObject({
			status: 409,
			code: "SETUP_ALREADY_STARTED",
		});
		// On, over the app that was proved, not over one nobody has scanned.
		expect(await isOn()).toBe(true);
		expect(await rows()).toEqual([{ ...before, verified: true }]);
	});
});
