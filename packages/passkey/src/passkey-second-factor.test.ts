import { makeSignature, symmetricEncrypt } from "entro-auth/crypto";
import { bearer } from "entro-auth/plugins/bearer";
import { twoFactor } from "entro-auth/plugins/two-factor";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Passkey, PasskeyOptions } from ".";
import { passkey } from ".";

const serverMocks = vi.hoisted(() => ({
	verifyAuthenticationResponse: vi.fn(),
	verifyRegistrationResponse: vi.fn(),
}));

vi.mock("@simplewebauthn/server", async () => {
	const actual = await vi.importActual<typeof import("@simplewebauthn/server")>(
		"@simplewebauthn/server",
	);
	return {
		...actual,
		verifyAuthenticationResponse: serverMocks.verifyAuthenticationResponse,
		verifyRegistrationResponse: serverMocks.verifyRegistrationResponse,
	};
});

const ORIGIN = "http://localhost:3000";
const api = (path: string) => `${ORIGIN}/api/auth${path}`;

/** The session token a browser holds, read from its cookie. */
const sessionToken = (headers: Headers) => {
	const cookie = /session_token=([^;]+)/.exec(headers.get("cookie") ?? "");
	return decodeURIComponent(cookie?.[1] ?? "").split(".")[0] ?? "";
};

const assertion = (credentialID: string) => ({
	id: credentialID,
	rawId: credentialID,
	response: {
		clientDataJSON: "mockClientDataJSON",
		authenticatorData: "mockAuthenticatorData",
		signature: "mockSignature",
		userHandle: "mockUserHandle",
	},
	type: "public-key" as const,
	clientExtensionResults: {},
});

/** Another request holding the claim on an account's two-factor. */
const claimedElsewhere = (
	ctx: { adapter: { update: (query: never) => Promise<unknown> } },
	userId: string,
	forMs: number,
) =>
	ctx.adapter.update({
		model: "user",
		where: [{ field: "id", value: userId }],
		update: { twoFactorClaim: `${Date.now() + forMs}:another request` },
	} as never);

/**
 * A server with two-factor and passkeys, the test user with two-factor on,
 * and the calls a browser would make, keeping cookies in `headers`.
 */
async function setup(
	options: {
		passkey?: PasskeyOptions;
		sendOTP?: boolean;
		cookieCache?: boolean;
		/** Sessions are then served from this store, not from the database. */
		secondaryStorage?: boolean;
		/** The database numbers its own rows. */
		serialIds?: boolean;
		/** As a database whose adapter runs no transactions. */
		noTransactions?: boolean;
		/** Sessions can be sent as bearer tokens too. */
		bearer?: boolean;
	} = {},
) {
	const stored = new Map<string, string>();
	const instance = await getTestInstance({
		...(options.secondaryStorage
			? {
					secondaryStorage: {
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
					},
				}
			: {}),
		...(options.cookieCache
			? { session: { cookieCache: { enabled: true, maxAge: 300 } } }
			: {}),
		...(options.serialIds
			? { advanced: { database: { generateId: "serial" as const } } }
			: {}),
		plugins: [
			...(options.bearer ? [bearer()] : []),
			twoFactor(
				options.sendOTP ? { otpOptions: { sendOTP: async () => {} } } : {},
			),
			passkey(options.passkey ?? { secondFactor: true }),
		],
	});
	const { auth, customFetchImpl, cookieSetter, testUser } = instance;
	const ctx = await auth.$context;
	if (options.noTransactions && ctx.adapter.options) {
		ctx.adapter.options.adapterConfig.transaction = false;
	}
	const found = await ctx.internalAdapter.findUserByEmail(testUser.email);
	const user = found!.user;

	const addPasskey = (userId: string, credentialID: string) =>
		ctx.adapter.create<Passkey>({
			model: "passkey",
			data: {
				userId,
				name: credentialID,
				publicKey: "mockPublicKey",
				credentialID,
				counter: 0,
				deviceType: "singleDevice",
				createdAt: new Date(),
				backedUp: false,
				transports: "usb",
				aaguid: "mockAAGUID",
			} satisfies Omit<Passkey, "id">,
		});
	const requireSecondStep = () =>
		ctx.internalAdapter.updateUser(user.id, { twoFactorEnabled: true });

	const call = async (
		headers: Headers,
		path: string,
		body?: Record<string, unknown>,
	) => {
		const response = await customFetchImpl(api(path), {
			method: body ? "POST" : "GET",
			headers: body
				? new Headers({
						...Object.fromEntries(headers.entries()),
						"content-type": "application/json",
					})
				: headers,
			...(body ? { body: JSON.stringify(body) } : {}),
		});
		cookieSetter(headers)({ response });
		const text = await response.text();
		return {
			status: response.status,
			body: text ? JSON.parse(text) : null,
		};
	};
	/** The password step, which leaves the second one pending. */
	const password = async (
		email = testUser.email,
		secret = testUser.password,
	) => {
		const headers = new Headers({ origin: ORIGIN });
		const result = await call(headers, "/sign-in/email", {
			email,
			password: secret,
		});
		return { headers, ...result };
	};
	/** Asks for a challenge, then answers it with a credential. */
	const answer = async (
		headers: Headers,
		credentialID: string,
		verified = true,
	) => {
		const options = await call(headers, "/two-factor/passkey-options");
		if (options.status !== 200) return options;
		serverMocks.verifyAuthenticationResponse.mockResolvedValueOnce({
			verified,
			authenticationInfo: { newCounter: 1 },
		});
		return call(headers, "/two-factor/verify-passkey", {
			response: assertion(credentialID),
		});
	};
	const signedInAs = async (headers: Headers) =>
		(await call(headers, "/get-session")).body?.user?.email;
	/** A passkey sign in on its own: no password before it. */
	const signInByPasskey = async (
		credentialID: string,
		userVerified: boolean,
	) => {
		const headers = new Headers({ origin: ORIGIN });
		await call(headers, "/passkey/generate-authenticate-options");
		serverMocks.verifyAuthenticationResponse.mockResolvedValueOnce({
			verified: true,
			authenticationInfo: { newCounter: 1, userVerified },
		});
		const result = await call(headers, "/passkey/verify-authentication", {
			response: assertion(credentialID),
		});
		return { headers, ...result };
	};

	return {
		...instance,
		ctx,
		user,
		addPasskey,
		requireSecondStep,
		call,
		password,
		answer,
		signedInAs,
		signInByPasskey,
	};
}

afterEach(() => {
	serverMocks.verifyAuthenticationResponse.mockReset();
	serverMocks.verifyRegistrationResponse.mockReset();
	vi.useRealTimers();
});

describe("passkey as a second factor", () => {
	it("is offered after a password to an account that has a passkey", async () => {
		const { user, addPasskey, requireSecondStep, password } = await setup();
		await requireSecondStep();
		expect((await password()).body).toMatchObject({
			twoFactorRedirect: true,
			twoFactorMethods: [],
		});

		await addPasskey(user.id, "ada-key");
		expect((await password()).body.twoFactorMethods).toEqual(["passkey"]);
	});

	it("is not offered unless the passkey plugin says so", async () => {
		const { user, addPasskey, requireSecondStep, password, call } = await setup(
			{ passkey: {} },
		);
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");

		const pending = await password();
		expect(pending.body.twoFactorMethods).toEqual([]);
		expect(
			(await call(pending.headers, "/two-factor/passkey-options")).body,
		).toMatchObject({ code: "PASSKEY_NOT_CONFIGURED" });
	});

	it("opens the session with a passkey of the account, and only once", async () => {
		const { user, testUser, addPasskey, requireSecondStep, password, answer } =
			await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const pending = await password();
		// The password alone opened nothing.
		const replay = new Headers(pending.headers);

		const done = await answer(pending.headers, "ada-key");
		expect(done.status).toBe(200);
		expect(done.body.user.email).toBe(testUser.email);
		expect(typeof done.body.token).toBe("string");
		expect(serverMocks.verifyAuthenticationResponse).toHaveBeenCalledTimes(1);

		// The pending challenge was burned: the same cookies answer nothing more.
		const again = await answer(replay, "ada-key");
		expect(again.status).toBe(401);
		expect(again.body.code).toBe("INVALID_TWO_FACTOR_COOKIE");
	});

	it("signs the person in, where the password alone had not", async () => {
		const {
			user,
			testUser,
			addPasskey,
			requireSecondStep,
			password,
			answer,
			signedInAs,
		} = await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const pending = await password();
		expect(await signedInAs(pending.headers)).toBeUndefined();

		await answer(pending.headers, "ada-key");
		expect(await signedInAs(pending.headers)).toBe(testUser.email);
	});

	it("refuses another account's passkey behind the victim's password", async () => {
		const {
			auth,
			user,
			addPasskey,
			requireSecondStep,
			password,
			answer,
			signedInAs,
		} = await setup();
		await requireSecondStep();
		await addPasskey(user.id, "victim-key");
		const attacker = await auth.api.signUpEmail({
			body: {
				email: "mallory@example.com",
				name: "Mallory",
				password: "mallory's own password",
			},
		});
		await addPasskey(attacker.user.id, "mallory-key");

		// Mallory knows the victim's password and holds her own, genuine key.
		const pending = await password();
		const refused = await answer(pending.headers, "mallory-key");

		expect(refused.status).toBe(401);
		expect(refused.body.code).toBe("AUTHENTICATION_FAILED");
		// It never got as far as the signature: the key is not this account's.
		expect(serverMocks.verifyAuthenticationResponse).not.toHaveBeenCalled();
		expect(await signedInAs(pending.headers)).toBeUndefined();
	});

	it("refuses a challenge that was issued for another account's sign in", async () => {
		const {
			auth,
			ctx,
			user,
			addPasskey,
			requireSecondStep,
			password,
			call,
			signedInAs,
		} = await setup();
		await requireSecondStep();
		await addPasskey(user.id, "victim-key");
		const mallory = {
			email: "mallory@example.com",
			name: "Mallory",
			password: "mallory's own password",
		};
		const attacker = await auth.api.signUpEmail({ body: mallory });
		await addPasskey(attacker.user.id, "mallory-key");
		await ctx.internalAdapter.updateUser(attacker.user.id, {
			twoFactorEnabled: true,
		});

		// Mallory's own pending sign in gets her a challenge...
		const own = await password(mallory.email, mallory.password);
		await call(own.headers, "/two-factor/passkey-options");
		const challengeCookie = (own.headers.get("cookie") ?? "")
			.split("; ")
			.find((cookie) => cookie.includes("passkey"));
		expect(challengeCookie).toBeDefined();
		// ...which she presents with the victim's pending sign in.
		const pending = await password();
		pending.headers.set(
			"cookie",
			`${pending.headers.get("cookie")}; ${challengeCookie}`,
		);
		serverMocks.verifyAuthenticationResponse.mockResolvedValueOnce({
			verified: true,
			authenticationInfo: { newCounter: 1 },
		});
		const refused = await call(pending.headers, "/two-factor/verify-passkey", {
			response: assertion("victim-key"),
		});

		expect(refused.status).toBe(401);
		expect(serverMocks.verifyAuthenticationResponse).not.toHaveBeenCalled();
		expect(await signedInAs(pending.headers)).toBeUndefined();
	});

	it("has nothing to answer without a pending sign in", async () => {
		const { user, addPasskey, requireSecondStep, call } = await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const headers = new Headers({ origin: ORIGIN });

		const options = await call(headers, "/two-factor/passkey-options");
		expect(options.status).toBe(401);
		const verify = await call(headers, "/two-factor/verify-passkey", {
			response: assertion("ada-key"),
		});
		expect(verify.status).toBe(401);
		expect(serverMocks.verifyAuthenticationResponse).not.toHaveBeenCalled();
	});

	it("takes one answer per WebAuthn challenge", async () => {
		const {
			user,
			addPasskey,
			requireSecondStep,
			password,
			answer,
			call,
			signedInAs,
		} = await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const pending = await password();

		expect((await answer(pending.headers, "ada-key", false)).status).toBe(401);
		// The same challenge again, with an assertion that would verify.
		serverMocks.verifyAuthenticationResponse.mockResolvedValueOnce({
			verified: true,
			authenticationInfo: { newCounter: 2 },
		});
		const reused = await call(pending.headers, "/two-factor/verify-passkey", {
			response: assertion("ada-key"),
		});

		expect(reused.status).toBe(401);
		expect(serverMocks.verifyAuthenticationResponse).toHaveBeenCalledTimes(1);
		expect(await signedInAs(pending.headers)).toBeUndefined();
	});

	it("does not accept its challenge as a passkey sign in", async () => {
		const { user, addPasskey, requireSecondStep, password, call, signedInAs } =
			await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const pending = await password();
		await call(pending.headers, "/two-factor/passkey-options");

		const signIn = await call(
			pending.headers,
			"/passkey/verify-authentication",
			{
				response: assertion("ada-key"),
			},
		);

		expect(signIn.body.code).toBe("CHALLENGE_NOT_FOUND");
		expect(await signedInAs(pending.headers)).toBeUndefined();
	});

	it("spends the pending sign in's attempts, as a wrong code does", async () => {
		const { user, addPasskey, requireSecondStep, password, answer } =
			await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const pending = await password();

		for (let attempt = 0; attempt < 5; attempt++) {
			expect((await answer(pending.headers, "ada-key", false)).status).toBe(
				401,
			);
		}
		// The budget is gone, and with it the pending sign in: the right key is late.
		const late = await answer(pending.headers, "ada-key");
		expect(late.status).not.toBe(200);
		expect((await answer(pending.headers, "ada-key")).body.code).toBe(
			"INVALID_TWO_FACTOR_COOKIE",
		);
	});

	it("counts toward the account lockout an authenticator app shares", async () => {
		const { ctx, user, addPasskey, requireSecondStep, password, answer } =
			await setup();
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		await ctx.adapter.create({
			model: "twoFactor",
			data: {
				userId: user.id,
				secret: "an-encrypted-secret",
				backupCodes: "encrypted-codes",
				verified: true,
				// One failure short of the default of ten.
				failedVerificationCount: 9,
			},
		});

		const first = await password();
		expect((await answer(first.headers, "ada-key", false)).status).toBe(401);

		// Locked for every factor, on a new sign in too, the right key included.
		const second = await password();
		const locked = await answer(second.headers, "ada-key");
		expect(locked.status).toBe(429);
		expect(locked.body.code).toBe("ACCOUNT_TEMPORARILY_LOCKED");
	});
});

describe("turning two-factor on with a passkey", () => {
	/** Signed in, with a passkey, and a setup started: codes issued, nothing on. */
	async function started(options?: Parameters<typeof setup>[0]) {
		const instance = await setup(options);
		const { user, testUser, addPasskey, password, call } = instance;
		const key = await addPasskey(user.id, "ada-key");
		const session = await password();
		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		const isOn = async () =>
			!!(
				(await instance.ctx.internalAdapter.findUserById(user.id)) as {
					twoFactorEnabled?: boolean;
				}
			).twoFactorEnabled;
		const row = () =>
			instance.ctx.adapter.findOne<{ verified: boolean; secret: string }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			});
		return { ...instance, key, session, begun, isOn, row };
	}

	it("needs a passkey to exist", async () => {
		const { testUser, password, call } = await setup();
		const session = await password();
		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		expect(begun.body.code).toBe("PASSKEY_NOT_REGISTERED");
	});

	it("is refused when passkeys are not a second factor", async () => {
		const { begun } = await started({ passkey: {} });
		expect(begun.body.code).toBe("PASSKEY_NOT_CONFIGURED");
	});

	it("issues backup codes and turns nothing on until the passkey is used", async () => {
		const { begun, isOn, row, password } = await started();
		expect(begun.body.method).toBe("passkey");
		expect(begun.body.backupCodes).toHaveLength(10);
		expect(await isOn()).toBe(false);
		// The codes sit in a row with no authenticator app in it.
		expect(await row()).toMatchObject({ verified: false, secret: "" });
		// A password still signs in, with no second step.
		expect((await password()).body.twoFactorRedirect).toBeUndefined();
	});

	it("turns on once the signed-in person uses the passkey", async () => {
		const {
			ctx,
			user,
			testUser,
			session,
			answer,
			isOn,
			row,
			password,
			signedInAs,
		} = await started();
		const sessions = async () =>
			(await ctx.internalAdapter.listSessions(user.id))
				.map(({ id, token }) => ({ id, token }))
				.sort((a, b) => a.id.localeCompare(b.id));
		const before = await sessions();

		const proved = await answer(session.headers, "ada-key");

		expect(proved.status).toBe(200);
		expect(await isOn()).toBe(true);
		expect((await row())?.verified).toBe(true);
		// The session got a new token and stayed the same session, so what
		// was issued in it stays valid; this browser holds the new token.
		const after = await sessions();
		expect(after.map(({ id }) => id)).toEqual(before.map(({ id }) => id));
		expect(after.map(({ token }) => token)).not.toEqual(
			before.map(({ token }) => token),
		);
		expect(await signedInAs(session.headers)).toBe(testUser.email);
		expect((await password()).body).toMatchObject({
			twoFactorRedirect: true,
			twoFactorMethods: ["passkey"],
			twoFactorBackupCodes: true,
		});
	});

	it("stays off when the passkey does not verify", async () => {
		const { session, answer, isOn, row } = await started();
		expect((await answer(session.headers, "ada-key", false)).status).toBe(401);
		expect(await isOn()).toBe(false);
		expect((await row())?.verified).toBe(false);
	});

	it("stays off when the key is another account's", async () => {
		const { auth, session, addPasskey, answer, isOn } = await started();
		const other = await auth.api.signUpEmail({
			body: {
				email: "mallory@example.com",
				name: "Mallory",
				password: "mallory's own password",
			},
		});
		await addPasskey(other.user.id, "mallory-key");

		expect((await answer(session.headers, "mallory-key")).status).toBe(401);
		expect(await isOn()).toBe(false);
	});

	it("is not turned on by using a passkey when no setup was started", async () => {
		const { user, addPasskey, password, answer, ctx } = await setup();
		await addPasskey(user.id, "ada-key");
		const session = await password();

		// Not a success: nothing was finished.
		expect((await answer(session.headers, "ada-key")).body.code).toBe(
			"SETUP_NOT_STARTED",
		);
		expect(
			(await ctx.internalAdapter.findUserById(user.id)) as {
				twoFactorEnabled?: boolean;
			},
		).not.toMatchObject({ twoFactorEnabled: true });
	});

	it("does not vouch for an authenticator app that was never verified", async () => {
		const { user, testUser, addPasskey, password, call, answer, ctx } =
			await setup();
		await addPasskey(user.id, "ada-key");
		const session = await password();
		// An app setup is started and left; its proof is the app's own code.
		await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
		});

		expect((await answer(session.headers, "ada-key")).body.code).toBe(
			"SETUP_NOT_STARTED",
		);

		expect(
			await ctx.adapter.findOne<{ verified: boolean }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			}),
		).toMatchObject({ verified: false });
		expect(
			(await ctx.internalAdapter.findUserById(user.id)) as {
				twoFactorEnabled?: boolean;
			},
		).not.toMatchObject({ twoFactorEnabled: true });
	});

	it("starts over on a row that two-factor being off left behind", async () => {
		const { user, testUser, session, call, ctx, isOn, row } = await started();
		// As a turn-off that failed halfway leaves it, or a setup from before
		// rows said whether they were finished.
		await ctx.adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { verified: true },
		});

		const again = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});

		expect(again.body.backupCodes).toHaveLength(10);
		expect((await row())?.verified).toBe(false);
		expect(await isOn()).toBe(false);
	});

	it("does not vouch for an authenticator app that took the setup's place meanwhile", async () => {
		let meanwhile = async () => {};
		const { user, session, answer, isOn, row, ctx } = await started({
			passkey: {
				secondFactor: true,
				authentication: { afterVerification: () => meanwhile() },
			},
		});
		// Between the key being checked and the setup being finished.
		meanwhile = async () => {
			await ctx.adapter.update({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
				update: { secret: "an authenticator app's secret" },
			});
		};

		expect((await answer(session.headers, "ada-key")).body.code).toBe(
			"SETUP_NOT_STARTED",
		);

		expect(await isOn()).toBe(false);
		expect(await row()).toMatchObject({ verified: false });
	});

	it("stays off when the last passkey is removed while it is being used", async () => {
		let meanwhile = async () => {};
		const { key, session, answer, isOn, row, ctx } = await started({
			passkey: {
				secondFactor: true,
				authentication: { afterVerification: () => meanwhile() },
			},
		});
		// The delete saw two-factor off, so nothing stopped it.
		meanwhile = async () => {
			await ctx.adapter.delete({
				model: "passkey",
				where: [{ field: "id", value: key.id }],
			});
		};

		const proved = await answer(session.headers, "ada-key");

		expect(proved.body.code).toBe("PASSKEY_NOT_FOUND");
		expect(await isOn()).toBe(false);
		// As it was before the call: a setup still waiting for its passkey.
		expect((await row())?.verified).toBe(false);
	});

	it("leaves two-factor on when it was turned on another way while the last passkey went", async () => {
		const { user, key, session, answer, isOn, ctx } = await started();
		const count = ctx.adapter.count.bind(ctx.adapter);
		vi.spyOn(ctx.adapter, "count").mockImplementation(async (query) => {
			// While this call looks for a passkey: the last one is gone, and a
			// third request has turned two-factor on its own way.
			if (query.model === "passkey") {
				await ctx.adapter.delete({
					model: "passkey",
					where: [{ field: "id", value: key.id }],
				});
				await ctx.internalAdapter.updateUser(user.id, {
					twoFactorEnabled: true,
				});
			}
			return count(query);
		});

		const proved = await answer(session.headers, "ada-key");

		expect(proved.body.code).toBe("PASSKEY_NOT_FOUND");
		// Not this call's to turn off again.
		expect(await isOn()).toBe(true);
	});

	it("keeps its passkey while two-factor is being turned on: a removal at that moment waits", async () => {
		const { user, key, session, call, answer, isOn, ctx } = await started();
		const update = ctx.internalAdapter.updateUser.bind(ctx.internalAdapter);
		let removal: Awaited<ReturnType<typeof call>> | undefined;
		vi.spyOn(ctx.internalAdapter, "updateUser").mockImplementationOnce(
			async (...args) => {
				// The setup is marked, and two-factor is not on yet: a removal
				// that looked now would find nothing that needs the passkey.
				removal = await call(session.headers, "/passkey/delete-passkey", {
					id: key.id,
				});
				return update(...args);
			},
		);

		expect((await answer(session.headers, "ada-key")).status).toBe(200);

		expect(removal?.status).toBe(409);
		expect(removal?.body.code).toBe("SECOND_FACTOR_CHANGE_IN_PROGRESS");
		expect(await isOn()).toBe(true);
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(1);
	});

	it("is not started over while it is being finished", async () => {
		const { testUser, session, call, answer, isOn, row, ctx } = await started();
		const update = ctx.internalAdapter.updateUser.bind(ctx.internalAdapter);
		let restart: Awaited<ReturnType<typeof call>> | undefined;
		vi.spyOn(ctx.internalAdapter, "updateUser").mockImplementationOnce(
			async (...args) => {
				restart = await call(session.headers, "/two-factor/enable", {
					password: testUser.password,
					method: "passkey",
				});
				return update(...args);
			},
		);

		expect((await answer(session.headers, "ada-key")).status).toBe(200);

		expect(restart?.body.code).toBe("SECOND_FACTOR_CHANGE_IN_PROGRESS");
		expect(await isOn()).toBe(true);
		// On, over the setup that the passkey proved.
		expect((await row())?.verified).toBe(true);
	});

	it("keeps its challenge when it has to try again: the same assertion then finishes it", async () => {
		const { user, session, call, isOn, ctx } = await started();
		await claimedElsewhere(ctx, user.id, 30_000);
		await call(session.headers, "/two-factor/passkey-options");
		const use = () => {
			serverMocks.verifyAuthenticationResponse.mockResolvedValueOnce({
				verified: true,
				authenticationInfo: { newCounter: 1 },
			});
			return call(session.headers, "/two-factor/verify-passkey", {
				response: assertion("ada-key"),
			});
		};
		expect((await use()).body.code).toBe("SECOND_FACTOR_CHANGE_IN_PROGRESS");
		// The other request is done.
		await ctx.adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { twoFactorClaim: null },
		});

		expect((await use()).status).toBe(200);

		expect(await isOn()).toBe(true);
	});

	it("does not read a refused turn-on as nothing to finish", async () => {
		const { session, answer, isOn, ctx } = await started();
		// As a database hook that vetoes the update does.
		vi.spyOn(ctx.internalAdapter, "updateUser").mockResolvedValueOnce(
			null as never,
		);

		const proved = await answer(session.headers, "ada-key");

		expect(proved.body.code).toBe("FAILED_TO_UPDATE_USER");
		expect(await isOn()).toBe(false);
	});

	it("stays off when the removal of its passkey lands after the claim on the account ran out", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const { user, key, session, call, answer, isOn, ctx } = await started();
		const drop = ctx.adapter.delete.bind(ctx.adapter);
		let finished: Awaited<ReturnType<typeof answer>> | undefined;
		let held = false;
		vi.spyOn(ctx.adapter, "delete").mockImplementation(async (query) => {
			// The removal is on its way. Its claim runs out, and the setup is
			// finished with the passkey that is still there.
			if (query.model === "passkey" && !held) {
				held = true;
				vi.setSystemTime(Date.now() + 31_000);
				finished = await answer(session.headers, "ada-key");
			}
			return drop(query);
		});

		await call(session.headers, "/passkey/delete-passkey", { id: key.id });

		// Whoever took the account over removed the passkey first, so it
		// counted none and turned nothing on.
		expect(finished?.status).not.toBe(200);
		expect(await isOn()).toBe(false);
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(0);
	});

	it("is not discarded by sent codes being turned on, when it was started over meanwhile", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const { testUser, session, call, row, ctx } = await started({
			sendOTP: true,
		});
		const enable = (method: string) =>
			call(session.headers, "/two-factor/enable", {
				password: testUser.password,
				method,
			});
		const drop = ctx.adapter.consumeOne.bind(ctx.adapter);
		let restarted: Awaited<ReturnType<typeof call>> | undefined;
		let held = false;
		vi.spyOn(ctx.adapter, "consumeOne").mockImplementation((async (
			query: Parameters<typeof drop>[0],
		) => {
			// The discard is on its way. Its claim runs out, and the passkey
			// setup is started over: the same row, with new codes.
			if (query.model === "twoFactor" && !held) {
				held = true;
				vi.setSystemTime(Date.now() + 31_000);
				restarted = await enable("passkey");
			}
			return drop(query);
		}) as typeof ctx.adapter.consumeOne);

		await enable("otp");

		// The codes that were just shown are still stored.
		expect(restarted?.body.backupCodes).toHaveLength(10);
		expect(await row()).toMatchObject({ verified: false });
	});

	it("is not marked finished by a passkey step that was sent for the setup before it", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const { testUser, session, call, answer, isOn, row, ctx } = await started();
		const write = ctx.adapter.incrementOne.bind(ctx.adapter);
		let held = false;
		vi.spyOn(ctx.adapter, "incrementOne").mockImplementation((async (
			query: Parameters<typeof write>[0],
		) => {
			// The mark is on its way. Its claim runs out, and the setup is
			// started over, with new codes.
			if (
				query.model === "twoFactor" &&
				query.set?.verified === true &&
				!held
			) {
				held = true;
				vi.setSystemTime(Date.now() + 31_000);
				await call(session.headers, "/two-factor/enable", {
					password: testUser.password,
					method: "passkey",
				});
			}
			return write(query);
		}) as typeof ctx.adapter.incrementOne);

		const stale = await answer(session.headers, "ada-key");

		expect(stale.status).not.toBe(200);
		expect(await isOn()).toBe(false);
		// The setup that was started over is still waiting for its passkey.
		expect((await row())?.verified).toBe(false);
		expect((await answer(session.headers, "ada-key")).status).toBe(200);
		expect(await isOn()).toBe(true);
	});

	it("answers that the passkey is removed when only withdrawing the announcement failed", async () => {
		const { user, key, session, call, ctx } = await started();
		const write = ctx.adapter.incrementOne.bind(ctx.adapter);
		let announcements = 0;
		vi.spyOn(ctx.adapter, "incrementOne").mockImplementation((async (
			query: Parameters<typeof write>[0],
		) => {
			// The second write of the claim after it is taken: the withdrawal.
			if (
				query.model === "user" &&
				typeof query.where?.[1]?.value === "string" &&
				String(query.where[1].value).includes(":passkey:") &&
				announcements++ === 0
			) {
				throw new Error("the database went away");
			}
			return write(query);
		}) as typeof ctx.adapter.incrementOne);

		const removed = await call(session.headers, "/passkey/delete-passkey", {
			id: key.id,
		});

		expect(removed.body).toEqual({ status: true });
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(0);
		// And the account is not left claimed: the next change gets through.
		vi.restoreAllMocks();
		const next = await call(session.headers, "/two-factor/enable", {
			password: "test123456",
			method: "totp",
		});
		expect(next.status).toBe(200);
	});

	it("removes a passkey whose removal was announced by a request that was not heard of again", async () => {
		const { user, key, session, answer, isOn, ctx } = await started();
		// As that request left the claim: run out, with the removal in it.
		await ctx.adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: {
				twoFactorClaim: `${Date.now() - 1000}:gone:passkey:${key.id}`,
			},
		});

		const proved = await answer(session.headers, "ada-key");

		expect(proved.status).not.toBe(200);
		expect(await isOn()).toBe(false);
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(0);
	});

	it("is refused while another change to the account holds the claim", async () => {
		const { user, session, answer, isOn, row, ctx } = await started();
		// A request removing the passkey is not done yet.
		await claimedElsewhere(ctx, user.id, 30_000);

		const proved = await answer(session.headers, "ada-key");

		expect(proved.status).toBe(409);
		expect(proved.body.code).toBe("SECOND_FACTOR_CHANGE_IN_PROGRESS");
		expect(await isOn()).toBe(false);
		// Still waiting: the next try finishes it.
		expect((await row())?.verified).toBe(false);
	});

	it("proves the codes of an account that has two-factor on by sent codes", async () => {
		const { testUser, user, addPasskey, password, call, answer, ctx } =
			await setup({ sendOTP: true });
		await addPasskey(user.id, "ada-key");
		const session = await password();
		await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "otp",
		});
		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		expect(begun.body.backupCodes).toHaveLength(10);

		expect((await answer(session.headers, "ada-key")).status).toBe(200);

		expect(
			await ctx.adapter.findOne<{ verified: boolean }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			}),
		).toMatchObject({ verified: true });
	});

	it("is not finished by a second try when the first one failed halfway: it is started over", async () => {
		const { testUser, session, call, answer, isOn, row, ctx } = await started();
		// The row is marked, then turning two-factor on fails.
		vi.spyOn(ctx.internalAdapter, "updateUser").mockRejectedValueOnce(
			new Error("the database went away"),
		);
		expect((await answer(session.headers, "ada-key")).status).toBe(500);
		expect(await row()).toMatchObject({ verified: true });
		expect(await isOn()).toBe(false);

		// A setup is finished once. What is left is not one that is waiting.
		expect((await answer(session.headers, "ada-key")).body.code).toBe(
			"SETUP_NOT_STARTED",
		);
		expect(await isOn()).toBe(false);

		// Starting over asks for the password, and issues new codes.
		const again = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		expect(again.body.backupCodes).toHaveLength(10);
		expect((await answer(session.headers, "ada-key")).status).toBe(200);
		expect(await isOn()).toBe(true);
	});

	it("is not turned on again by the passkey of a row that turning it off left behind", async () => {
		const { testUser, session, call, answer, isOn, row, ctx } = await started();
		expect((await answer(session.headers, "ada-key")).status).toBe(200);
		// Two-factor is turned off, and the row is not deleted.
		const drop = ctx.adapter.consumeOne.bind(ctx.adapter);
		vi.spyOn(ctx.adapter, "consumeOne").mockImplementation((async (
			query: Parameters<typeof drop>[0],
		) => {
			if (query.model === "twoFactor") {
				throw new Error("the database went away");
			}
			return drop(query);
		}) as typeof ctx.adapter.consumeOne);
		const off = await call(session.headers, "/two-factor/disable", {
			password: testUser.password,
		});
		expect(off.status).toBe(500);
		expect(await row()).toMatchObject({ verified: true });
		expect(await isOn()).toBe(false);

		// Whoever holds a session and the key does not hold the password.
		expect((await answer(session.headers, "ada-key")).body.code).toBe(
			"SETUP_NOT_STARTED",
		);

		expect(await isOn()).toBe(false);
	});

	it("says so when sent codes were turned on meanwhile and took the setup away", async () => {
		const { testUser, session, call, answer, row } = await started({
			sendOTP: true,
		});
		// Turning two-factor on another way discards the unfinished setup.
		await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "otp",
		});
		expect(await row()).toBeNull();

		// The codes that were shown are not stored: this must not read as done.
		expect((await answer(session.headers, "ada-key")).body.code).toBe(
			"SETUP_NOT_STARTED",
		);
	});

	it("starts by what the database says, not a session that lags behind it", async () => {
		const { user, testUser, session, call, ctx } = await started({
			secondaryStorage: true,
		});
		// A row that reads as finished, a stored session that says two-factor
		// is on, and a database that says it is off.
		await ctx.adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { verified: true },
		});
		await ctx.internalAdapter.updateUser(user.id, { twoFactorEnabled: true });
		await ctx.adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { twoFactorEnabled: false },
		});

		const again = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});

		// Off in the database, so there is a setup to start, with its codes.
		expect(again.body.backupCodes).toHaveLength(10);
	});

	it("stands when new backup codes are asked for while it is being written, and shows none", async () => {
		const { testUser, user, addPasskey, password, call, ctx } = await setup({
			sendOTP: true,
		});
		await addPasskey(user.id, "ada-key");
		const session = await password();
		await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "otp",
		});
		const create = ctx.adapter.create.bind(ctx.adapter);
		vi.spyOn(ctx.adapter, "create").mockImplementation((async (
			query: Parameters<typeof create>[0],
		) => {
			const created = await create(query);
			// `generateBackupCodes`, between this call's write and its
			// second look: whoever asked was shown the new codes.
			if (query.model === "twoFactor") {
				await ctx.adapter.update({
					model: "twoFactor",
					where: [{ field: "id", value: created.id }],
					update: { backupCodes: "the codes asked for meanwhile" },
				});
			}
			return created;
		}) as typeof ctx.adapter.create);

		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});

		// Not a conflict that leaves its row behind: the setup is there.
		expect(begun.status).toBe(200);
		expect(begun.body).toEqual({ method: "passkey" });
	});

	it("answers conflict when another request started a setup at the same moment", async () => {
		const { user, testUser, addPasskey, password, call, ctx } = await setup();
		await addPasskey(user.id, "ada-key");
		const session = await password();
		const create = ctx.adapter.create.bind(ctx.adapter);
		vi.spyOn(ctx.adapter, "create").mockImplementation((async (
			query: Parameters<typeof create>[0],
		) => {
			// The other request's row, written just before this one's: an
			// account holds one, so the database refuses the second.
			if (query.model === "twoFactor") {
				await create({
					model: "twoFactor",
					data: {
						userId: user.id,
						secret: "",
						backupCodes: "the other request's codes",
						verified: false,
					},
				});
			}
			return create(query);
		}) as typeof ctx.adapter.create);

		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});

		expect(begun.status).toBe(409);
		expect(begun.body.code).toBe("SETUP_ALREADY_STARTED");
		// Nobody keeps codes that are not the stored ones.
		const rows = await ctx.adapter.findMany<{ backupCodes: string }>({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
		});
		expect(rows.map((row) => row.backupCodes)).toEqual([
			"the other request's codes",
		]);
	});

	it("turns on by what the database says, not a session that lags behind it", async () => {
		const { user, session, answer, isOn, ctx } = await started({
			secondaryStorage: true,
		});
		// The stored session says two-factor is on; the database says off.
		await ctx.internalAdapter.updateUser(user.id, { twoFactorEnabled: true });
		await ctx.adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { twoFactorEnabled: false },
		});
		expect(
			(await ctx.internalAdapter.findSession(sessionToken(session.headers)))
				?.user,
		).toMatchObject({ twoFactorEnabled: true });
		expect(await isOn()).toBe(false);

		expect((await answer(session.headers, "ada-key")).status).toBe(200);

		expect(await isOn()).toBe(true);
	});

	it("does not overwrite a setup that another request replaced first", async () => {
		const { user, testUser, session, call, ctx } = await started();
		const find = ctx.adapter.findOne.bind(ctx.adapter);
		vi.spyOn(ctx.adapter, "findOne").mockImplementation((async (
			query: Parameters<typeof find>[0],
		) => {
			const found = await find(query);
			// The other request, between this one's read and its write.
			if (query.model === "twoFactor") {
				await ctx.adapter.update({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
					update: { backupCodes: "the other request's codes" },
				});
			}
			return found;
		}) as typeof ctx.adapter.findOne);

		const again = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});

		expect(again.status).toBe(409);
		expect(again.body.code).toBe("SETUP_ALREADY_STARTED");
		vi.restoreAllMocks();
		expect(
			await ctx.adapter.findOne<{ backupCodes: string }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			}),
		).toMatchObject({ backupCodes: "the other request's codes" });
	});

	it("takes the place of an app setup that was left on an account with two-factor on, keeping its codes", async () => {
		const { testUser, user, addPasskey, password, call, answer, ctx } =
			await setup({ sendOTP: true });
		await addPasskey(user.id, "ada-key");
		const session = await password();
		const enable = (method?: string) =>
			call(session.headers, "/two-factor/enable", {
				password: testUser.password,
				...(method ? { method } : {}),
			});
		const row = () =>
			ctx.adapter.findOne<{
				secret: string;
				backupCodes: string;
				verified: boolean;
			}>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			});
		await enable("otp");
		// An app setup is started and left: its codes are the account's now.
		expect((await enable()).body.backupCodes).toHaveLength(10);
		const left = await row();

		const begun = await enable("passkey");

		expect(begun.body).toEqual({ method: "passkey" });
		expect(await row()).toMatchObject({
			secret: "",
			backupCodes: left?.backupCodes,
			verified: false,
		});
		expect((await answer(session.headers, "ada-key")).status).toBe(200);
		expect(await row()).toMatchObject({ verified: true });
	});

	it("does not issue codes twice to an account with two-factor on", async () => {
		const { testUser, user, addPasskey, password, call, ctx } = await setup({
			sendOTP: true,
		});
		await addPasskey(user.id, "ada-key");
		const session = await password();
		const enable = (method: string) =>
			call(session.headers, "/two-factor/enable", {
				password: testUser.password,
				method,
			});
		const codes = async () =>
			(
				await ctx.adapter.findOne<{ backupCodes: string }>({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
				})
			)?.backupCodes;
		await enable("otp");
		expect((await enable("passkey")).body.backupCodes).toHaveLength(10);
		const issued = await codes();

		// The setup was not finished, and is started again.
		expect((await enable("passkey")).body).toEqual({ method: "passkey" });

		expect(await codes()).toBe(issued);
	});

	it("replaces a setup that was left, with new codes", async () => {
		const { testUser, session, begun, call, answer, password, isOn } =
			await started();
		const again = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		expect(again.body.backupCodes).toHaveLength(10);
		expect(again.body.backupCodes).not.toEqual(begun.body.backupCodes);
		expect((await answer(session.headers, "ada-key")).status).toBe(200);
		expect(await isOn()).toBe(true);

		// The first setup's codes went with it.
		const pending = await password();
		const stale = await call(
			pending.headers,
			"/two-factor/verify-backup-code",
			{
				code: begun.body.backupCodes[0],
			},
		);
		expect(stale.status).toBe(401);
	});
});

describe("an account whose second step is a passkey", () => {
	/** Two-factor on by passkey, the way a person turns it on. */
	async function withTwoFactorByPasskey(options?: Parameters<typeof setup>[0]) {
		const instance = await setup(options);
		const { user, testUser, addPasskey, password, call, answer } = instance;
		const first = await addPasskey(user.id, "ada-key");
		const session = await password();
		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		await answer(session.headers, "ada-key");
		const remove = (id: string) =>
			call(session.headers, "/passkey/delete-passkey", { id });
		return {
			...instance,
			first,
			session,
			backupCodes: begun.body.backupCodes as string[],
			remove,
		};
	}

	it("gets back in with a backup code when the key is lost", async () => {
		const { testUser, backupCodes, password, call, signedInAs } =
			await withTwoFactorByPasskey();
		const pending = await password();

		const recovered = await call(
			pending.headers,
			"/two-factor/verify-backup-code",
			{ code: backupCodes[0] },
		);

		expect(recovered.status).toBe(200);
		expect(await signedInAs(pending.headers)).toBe(testUser.email);
		// Each code works once.
		const reused = await call(
			(await password()).headers,
			"/two-factor/verify-backup-code",
			{ code: backupCodes[0] },
		);
		expect(reused.status).toBe(401);
	});

	it("answers success again when the passkey is used once more, signed in", async () => {
		const { testUser, session, answer, signedInAs } =
			await withTwoFactorByPasskey();

		expect((await answer(session.headers, "ada-key")).status).toBe(200);

		expect(await signedInAs(session.headers)).toBe(testUser.email);
	});

	/**
	 * Signed in to an account with two-factor on, a passkey is proof the
	 * person is there now, as a right code from an authenticator app is: the
	 * session is renewed, which makes it fresh for a change that asks for that.
	 */
	it("renews the session when the passkey is used once more, signed in", async () => {
		const { session, answer, call } = await withTwoFactorByPasskey();
		const before = (await call(session.headers, "/get-session")).body.session;
		const old = new Headers(session.headers);

		const again = await answer(session.headers, "ada-key");
		expect(again.status).toBe(200);
		expect(again.body.token).not.toBe(before.token);

		const after = (await call(session.headers, "/get-session")).body.session;
		expect(after.id).toBe(before.id);
		expect(after.token).not.toBe(before.token);
		expect((await call(old, "/get-session")).body).toBeNull();
	});

	it("has no authenticator app, though it has a row of codes", async () => {
		const { password, call } = await withTwoFactorByPasskey();
		const pending = await password();
		expect(pending.body.twoFactorMethods).toEqual(["passkey"]);
		const totp = await call(pending.headers, "/two-factor/verify-totp", {
			code: "000000",
		});
		expect(totp.body.code).toBe("TOTP_NOT_ENABLED");
	});

	it("keeps its backup codes when an authenticator app is added", async () => {
		const { testUser, session, backupCodes, password, call } =
			await withTwoFactorByPasskey();
		const app = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
		});
		expect(app.body.method).toBe("totp");
		expect(app.body.totpURI).toContain("otpauth://");
		// The app setup may be left unfinished: the codes the person saved
		// stay as they are, are not shown again, and still work.
		expect(app.body.backupCodes).toBeUndefined();
		const pending = await password();
		const recovered = await call(
			pending.headers,
			"/two-factor/verify-backup-code",
			{ code: backupCodes[0] },
		);
		expect(recovered.status).toBe(200);
	});

	it("asks for new backup codes itself when it has none left: an app setup issues none", async () => {
		const { user, testUser, session, call, ctx } =
			await withTwoFactorByPasskey();
		await ctx.adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: {
				backupCodes: await symmetricEncrypt({
					key: ctx.secretConfig,
					data: JSON.stringify([]),
				}),
			},
		});

		const app = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
		});
		expect(app.status).toBe(200);
		expect(app.body.backupCodes).toBeUndefined();

		const fresh = await call(
			session.headers,
			"/two-factor/generate-backup-codes",
			{ password: testUser.password },
		);
		expect(fresh.body.backupCodes).toHaveLength(10);
	});

	it("is refused a removal while another change to the account holds the claim", async () => {
		const { user, first, addPasskey, remove, ctx } =
			await withTwoFactorByPasskey();
		await addPasskey(user.id, "ada-second-key");
		// Another request, removing the other passkey, is not done yet.
		await claimedElsewhere(ctx, user.id, 30_000);

		const removed = await remove(first.id);

		expect(removed.status).toBe(409);
		expect(removed.body.code).toBe("SECOND_FACTOR_CHANGE_IN_PROGRESS");
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(2);
	});

	it("takes over a claim whose holder never released it, once it has expired", async () => {
		const { user, first, addPasskey, remove, ctx } =
			await withTwoFactorByPasskey();
		await addPasskey(user.id, "ada-second-key");
		await claimedElsewhere(ctx, user.id, -1000);

		expect((await remove(first.id)).body).toEqual({ status: true });
	});

	it("releases the claim, whether the removal went through or was refused", async () => {
		const { user, first, addPasskey, remove } = await withTwoFactorByPasskey();
		expect((await remove(first.id)).body.code).toBe("ONLY_SECOND_FACTOR");
		const second = await addPasskey(user.id, "ada-second-key");
		const third = await addPasskey(user.id, "ada-third-key");

		expect((await remove(second.id)).body).toEqual({ status: true });
		expect((await remove(third.id)).body).toEqual({ status: true });
	});

	it("is claimed on a database that numbers its own rows, with nothing beside it", async () => {
		const { user, addPasskey, requireSecondStep, password, call, ctx } =
			await setup({ serialIds: true });
		const first = await addPasskey(user.id, "ada-key");
		await addPasskey(user.id, "ada-second-key");
		const session = await password();
		await requireSecondStep();
		await claimedElsewhere(ctx, user.id, 30_000);

		const removed = await call(session.headers, "/passkey/delete-passkey", {
			id: String(first.id),
		});

		expect(removed.body.code).toBe("SECOND_FACTOR_CHANGE_IN_PROGRESS");
	});

	it("is removed without a claim where there is no two-factor plugin to hold one", async () => {
		const { auth, customFetchImpl, cookieSetter, testUser } =
			await getTestInstance({ plugins: [passkey({ secondFactor: true })] });
		const context = await auth.$context;
		const found = await context.internalAdapter.findUserByEmail(testUser.email);
		const created = await context.adapter.create<Passkey>({
			model: "passkey",
			data: {
				userId: found!.user.id,
				name: "ada-key",
				publicKey: "mockPublicKey",
				credentialID: "ada-key",
				counter: 0,
				deviceType: "singleDevice",
				createdAt: new Date(),
				backedUp: false,
				transports: "usb",
				aaguid: "mockAAGUID",
			} satisfies Omit<Passkey, "id">,
		});
		const headers = new Headers({
			origin: ORIGIN,
			"content-type": "application/json",
		});
		const signIn = await customFetchImpl(api("/sign-in/email"), {
			method: "POST",
			headers,
			body: JSON.stringify({
				email: testUser.email,
				password: testUser.password,
			}),
		});
		cookieSetter(headers)({ response: signIn });

		const removed = await customFetchImpl(api("/passkey/delete-passkey"), {
			method: "POST",
			headers,
			body: JSON.stringify({ id: created.id }),
		});

		expect(removed.status).toBe(200);
	});

	it("is removed at the second try when the first delete failed", async () => {
		const { user, first, addPasskey, remove, ctx } =
			await withTwoFactorByPasskey({ noTransactions: true });
		await addPasskey(user.id, "ada-second-key");
		const drop = ctx.adapter.delete.bind(ctx.adapter);
		let failed = false;
		vi.spyOn(ctx.adapter, "delete").mockImplementation(async (query) => {
			if (query.model === "passkey" && !failed) {
				failed = true;
				throw new Error("the database went away");
			}
			return drop(query);
		});

		expect((await remove(first.id)).body).toEqual({ status: true });

		expect(failed).toBe(true);
		expect(
			await ctx.adapter.findMany<Passkey>({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toMatchObject([{ credentialID: "ada-second-key" }]);
	});

	describe("when the database refuses the delete inside a transaction", () => {
		/**
		 * With real transactions the delete runs in one of its own. A statement
		 * that fails there is rolled back with it: the delete is known not to be
		 * on its way, which an error alone cannot say.
		 */
		async function refusedInTransaction() {
			const instance = await withTwoFactorByPasskey({
				sendOTP: true,
			});
			const { user, first, addPasskey, remove, ctx } = instance;
			const second = await addPasskey(user.id, "ada-second-key");
			const begin = ctx.adapter.transaction.bind(ctx.adapter);
			const refuse = vi
				.spyOn(ctx.adapter, "transaction")
				.mockImplementation((callback) =>
					begin((trx) => {
						vi.spyOn(trx, "delete").mockRejectedValue(
							new Error("a row elsewhere still points at it"),
						);
						return callback(trx);
					}),
				);
			const refused = await remove(first.id);
			refuse.mockRestore();
			return { ...instance, second, refused };
		}

		it("says the passkey was not removed, and does not leave it marked", async () => {
			const { refused, user, first, ctx } = await refusedInTransaction();

			expect(refused.status).toBe(409);
			expect(refused.body.code).toBe("PASSKEY_NOT_REMOVED");
			const account = await ctx.adapter.findOne<{ twoFactorClaim?: string }>({
				model: "user",
				where: [{ field: "id", value: user.id }],
			});
			expect(account?.twoFactorClaim ?? "").not.toContain(first.id);
		});

		it("lets another passkey of the account be removed straight away", async () => {
			const { second, remove, user, ctx } = await refusedInTransaction();

			expect((await remove(second.id)).body).toEqual({ status: true });
			expect(
				await ctx.adapter.findMany<Passkey>({
					model: "passkey",
					where: [{ field: "userId", value: user.id }],
				}),
			).toMatchObject([{ credentialID: "ada-key" }]);
		});

		it("removes it at the second try when only the first was refused", async () => {
			const { user, first, addPasskey, remove, ctx } =
				await withTwoFactorByPasskey();
			await addPasskey(user.id, "ada-second-key");
			const begin = ctx.adapter.transaction.bind(ctx.adapter);
			let refusals = 0;
			vi.spyOn(ctx.adapter, "transaction").mockImplementation((callback) =>
				begin((trx) => {
					if (refusals++ === 0) {
						vi.spyOn(trx, "delete").mockRejectedValue(
							new Error("the database went away"),
						);
					}
					return callback(trx);
				}),
			);

			expect((await remove(first.id)).body).toEqual({ status: true });
			expect(refusals).toBe(2);
			expect(
				await ctx.adapter.findMany<Passkey>({
					model: "passkey",
					where: [{ field: "userId", value: user.id }],
				}),
			).toMatchObject([{ credentialID: "ada-second-key" }]);
		});

		it("still counts the passkey that was kept as one of the account's", async () => {
			// No sent codes: a passkey is what the second step rests on.
			const instance = await withTwoFactorByPasskey();
			const { first, remove, ctx } = instance;
			const begin = ctx.adapter.transaction.bind(ctx.adapter);
			const refuse = vi
				.spyOn(ctx.adapter, "transaction")
				.mockImplementation((callback) =>
					begin((trx) => {
						vi.spyOn(trx, "delete").mockRejectedValue(new Error("refused"));
						return callback(trx);
					}),
				);
			// It is the only one, so its removal is refused before any delete.
			expect((await remove(first.id)).body.code).toBe("ONLY_SECOND_FACTOR");
			refuse.mockRestore();
		});
	});

	// Without a transaction an error cannot tell a delete that was refused
	// from one that is still on its way, so the removal stays announced.
	describe("when the database will not delete it", () => {
		/** A passkey whose removal was asked for, and that the database keeps. */
		async function kept() {
			const instance = await withTwoFactorByPasskey({
				sendOTP: true,
				noTransactions: true,
			});
			const { user, first, addPasskey, remove, ctx } = instance;
			const second = await addPasskey(user.id, "ada-second-key");
			for (const method of ["delete", "deleteMany"] as const) {
				const real = ctx.adapter[method].bind(ctx.adapter) as (
					query: unknown,
				) => Promise<never>;
				vi.spyOn(ctx.adapter, method).mockImplementation((async (query: {
					model: string;
				}) => {
					if (query.model === "passkey") {
						throw new Error("a row elsewhere still points at it");
					}
					return real(query);
				}) as never);
			}
			const refused = await remove(first.id);
			return { ...instance, second, refused };
		}

		it("says so, and does not answer that it is removed", async () => {
			const { refused } = await kept();

			expect(refused.status).toBe(503);
			expect(refused.body.code).toBe("PASSKEY_REMOVAL_PENDING");
		});

		it("does not hold up the account's other changes", async () => {
			const { testUser, session, call } = await kept();

			const app = await call(session.headers, "/two-factor/enable", {
				password: testUser.password,
			});

			expect(app.status).toBe(200);
			expect(app.body.totpURI).toContain("otpauth://");
		});

		it("no longer counts as a passkey of the account", async () => {
			const { second, remove, ctx } = await kept();
			// The only other passkey goes: allowed, since sent codes can take
			// the second step.
			vi.restoreAllMocks();
			const drop = ctx.adapter.delete.bind(ctx.adapter);
			vi.spyOn(ctx.adapter, "delete").mockImplementation(async (query) => {
				if (query.model === "passkey") {
					throw new Error("a row elsewhere still points at it");
				}
				return drop(query);
			});
			vi.spyOn(ctx.adapter, "deleteMany").mockRejectedValue(
				new Error("a row elsewhere still points at it"),
			);

			// Another removal waits until this one is through.
			const other = await remove(second.id);

			expect(other.body.code).toBe("PASSKEY_REMOVAL_PENDING");
		});

		it("does not count toward a passkey setup", async () => {
			const { testUser, user, first, session, call, ctx } = await kept();
			// The other passkey is gone, the plain way.
			vi.restoreAllMocks();
			await ctx.adapter.deleteMany({
				model: "passkey",
				where: [
					{ field: "userId", value: user.id },
					{ field: "id", operator: "ne", value: first.id },
				],
			});
			vi.spyOn(ctx.adapter, "deleteMany").mockImplementation((async (query: {
				model: string;
			}) => {
				if (query.model === "passkey") {
					throw new Error("a row elsewhere still points at it");
				}
				return 0;
			}) as never);
			await call(session.headers, "/two-factor/disable", {
				password: testUser.password,
			});

			const begun = await call(session.headers, "/two-factor/enable", {
				password: testUser.password,
				method: "passkey",
			});

			// The one passkey left is the one being removed.
			expect(begun.body.code).toBe("PASSKEY_NOT_REGISTERED");
		});

		it("answers that it is removed when asking again is what removed it, though one passkey is left", async () => {
			// No sent codes here: the passkey that is left is the last one.
			const { user, first, addPasskey, remove, ctx } =
				await withTwoFactorByPasskey({ noTransactions: true });
			await addPasskey(user.id, "ada-second-key");
			const refuse = vi
				.spyOn(ctx.adapter, "delete")
				.mockRejectedValue(new Error("a row elsewhere still points at it"));
			expect((await remove(first.id)).body.code).toBe(
				"PASSKEY_REMOVAL_PENDING",
			);
			refuse.mockRestore();

			// The request that takes the account over removes it first: that
			// is the removal that was asked for, not a try at the last passkey.
			expect((await remove(first.id)).body).toEqual({ status: true });

			expect(
				await ctx.adapter.findMany<Passkey>({
					model: "passkey",
					where: [{ field: "userId", value: user.id }],
				}),
			).toMatchObject([{ credentialID: "ada-second-key" }]);
		});

		it("does not prove a passkey setup, being on its way out", async () => {
			const { testUser, session, call, answer, ctx, user } = await kept();
			await call(session.headers, "/two-factor/disable", {
				password: testUser.password,
			});
			// The setup is started on the passkey that stays.
			const begun = await call(session.headers, "/two-factor/enable", {
				password: testUser.password,
				method: "passkey",
			});
			expect(begun.status).toBe(200);
			const isOn = async () =>
				!!(
					(await ctx.internalAdapter.findUserById(user.id)) as {
						twoFactorEnabled?: boolean;
					}
				).twoFactorEnabled;

			// Two-factor must not rest on a key that nobody used for it.
			expect((await answer(session.headers, "ada-key")).status).not.toBe(200);
			expect(await isOn()).toBe(false);

			expect((await answer(session.headers, "ada-second-key")).status).toBe(
				200,
			);
			expect(await isOn()).toBe(true);
		});

		it("is removed when it is asked for again and the database lets it go", async () => {
			const { user, first, remove, ctx } = await kept();
			vi.restoreAllMocks();

			expect((await remove(first.id)).status).not.toBe(503);

			expect(
				await ctx.adapter.findMany<Passkey>({
					model: "passkey",
					where: [{ field: "userId", value: user.id }],
				}),
			).toMatchObject([{ credentialID: "ada-second-key" }]);
		});
	});

	it("cannot remove its last passkey, which nobody could sign in without", async () => {
		const { ctx, user, first, remove } = await withTwoFactorByPasskey();
		const refused = await remove(first.id);
		expect(refused.status).toBe(400);
		expect(refused.body.code).toBe("ONLY_SECOND_FACTOR");
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(1);
	});

	it("can remove one of two", async () => {
		const { user, addPasskey, first, remove } = await withTwoFactorByPasskey();
		await addPasskey(user.id, "spare-key");
		expect((await remove(first.id)).body).toEqual({ status: true });
	});

	it("can remove the last one when a sent code can take its place", async () => {
		const { first, remove } = await withTwoFactorByPasskey({ sendOTP: true });
		expect((await remove(first.id)).body).toEqual({ status: true });
	});

	it("answers that there is nothing left to do when it also has a finished authenticator app", async () => {
		const { ctx, user, testUser, session, call, answer } =
			await withTwoFactorByPasskey();
		await ctx.adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { secret: "an-encrypted-secret", verified: true },
		});
		const row = () =>
			ctx.adapter.findOne<{ secret: string; verified: boolean }>({
				model: "twoFactor",
				where: [{ field: "userId", value: user.id }],
			});
		const before = await row();

		// Asking for a passkey as the second step changes nothing: with
		// `secondFactor`, a passkey of the account takes it already.
		const begun = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		expect(begun.body).toEqual({ method: "passkey" });

		// So the step that follows has nothing to finish, and says so by
		// succeeding, not by claiming no setup was started.
		expect((await answer(session.headers, "ada-key")).status).toBe(200);
		expect(await row()).toEqual(before);
	});

	it("can remove the last one when an authenticator app is set up", async () => {
		const { ctx, user, first, remove } = await withTwoFactorByPasskey();
		await ctx.adapter.update({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
			update: { secret: "an-encrypted-secret", verified: true },
		});
		expect((await remove(first.id)).body).toEqual({ status: true });
	});

	it("cannot remove it from a browser whose session predates two-factor", async () => {
		const { ctx, user, addPasskey, requireSecondStep, password, call } =
			await setup({ cookieCache: true });
		const only = await addPasskey(user.id, "ada-key");
		// This browser signed in before two-factor was on, and caches that.
		const stale = await password();
		// Two-factor is then turned on from somewhere else.
		await requireSecondStep();

		const refused = await call(stale.headers, "/passkey/delete-passkey", {
			id: only.id,
		});

		expect(refused.status).toBe(400);
		expect(refused.body.code).toBe("ONLY_SECOND_FACTOR");
		expect(
			await ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: user.id }],
			}),
		).toBe(1);
	});
});

describe("signing in with a passkey alone, to an account with two-factor on", () => {
	async function withTwoFactor(options?: Parameters<typeof setup>[0]) {
		const instance = await setup(options);
		await instance.requireSecondStep();
		await instance.addPasskey(instance.user.id, "ada-key");
		return instance;
	}

	it("is refused when the key did not check who held it", async () => {
		const { signInByPasskey, signedInAs } = await withTwoFactor();

		const touched = await signInByPasskey("ada-key", false);

		expect(touched.status).toBe(401);
		expect(touched.body.code).toBe("USER_VERIFICATION_REQUIRED");
		expect(await signedInAs(touched.headers)).toBeUndefined();
	});

	it("signs in when the key checked a PIN, a fingerprint or a face", async () => {
		const { testUser, signInByPasskey, signedInAs } = await withTwoFactor();

		const verified = await signInByPasskey("ada-key", true);

		expect(verified.status).toBe(200);
		expect(await signedInAs(verified.headers)).toBe(testUser.email);
	});

	it("is not asked of an account with two-factor off", async () => {
		const { user, testUser, addPasskey, signInByPasskey, signedInAs } =
			await setup();
		await addPasskey(user.id, "ada-key");

		const touched = await signInByPasskey("ada-key", false);

		expect(await signedInAs(touched.headers)).toBe(testUser.email);
	});

	it("lets an account without a password in, which has no other way", async () => {
		const { ctx, user, testUser, signInByPasskey, signedInAs } =
			await withTwoFactor();
		await ctx.adapter.deleteMany({
			model: "account",
			where: [{ field: "userId", value: user.id }],
		});

		const touched = await signInByPasskey("ada-key", false);

		expect(await signedInAs(touched.headers)).toBe(testUser.email);
	});

	it("is left as it was when passkeys are not a second factor", async () => {
		const { testUser, signInByPasskey, signedInAs } = await withTwoFactor({
			passkey: {},
		});

		const touched = await signInByPasskey("ada-key", false);

		expect(await signedInAs(touched.headers)).toBe(testUser.email);
	});
});

/**
 * Registering a passkey with `createSession` opens a session by that passkey
 * alone, as signing in with it would. The same rule holds, when the request
 * came without a session: one that is signed in has taken its second step.
 *
 * Who the account belongs to is not for a key that was registered a moment
 * ago to say: the app's `resolveUser` vouches for that.
 */
describe("registering a passkey and signing in with it, on an account with two-factor on", () => {
	async function register(
		userVerified: boolean,
		as?: (instance: Awaited<ReturnType<typeof setup>>) => Promise<Headers>,
	) {
		let userId = "";
		const instance = await setup({
			passkey: {
				secondFactor: true,
				registration: {
					requireSession: false,
					resolveUser: async () => ({ id: userId, name: "ada" }),
				},
			},
		});
		userId = instance.user.id;
		const headers = as ? await as(instance) : new Headers({ origin: ORIGIN });
		await instance.requireSecondStep();
		await instance.call(headers, "/passkey/generate-register-options");
		serverMocks.verifyRegistrationResponse.mockResolvedValueOnce({
			verified: true,
			registrationInfo: {
				aaguid: "mockAAGUID",
				credentialDeviceType: "singleDevice",
				credentialBackedUp: false,
				credential: {
					id: "new-key",
					publicKey: new Uint8Array([1, 2, 3]),
					counter: 0,
				},
				userVerified,
			},
		});
		const result = await instance.call(
			headers,
			"/passkey/verify-registration",
			{
				response: { id: "new-key", response: { transports: ["usb"] } },
				createSession: true,
			},
		);
		const passkeys = () =>
			instance.ctx.adapter.count({
				model: "passkey",
				where: [{ field: "userId", value: instance.user.id }],
			});
		return { ...instance, headers, result, passkeys };
	}

	it("is refused when the key did not check who held it, and registers nothing", async () => {
		const { headers, result, passkeys, signedInAs } = await register(false);

		expect(result.status).toBe(401);
		expect(result.body.code).toBe("USER_VERIFICATION_REQUIRED");
		expect(await passkeys()).toBe(0);
		expect(await signedInAs(headers)).toBeUndefined();
	});

	it("opens the session when the key checked a PIN, a fingerprint or a face", async () => {
		const { testUser, headers, result, passkeys, signedInAs } =
			await register(true);

		expect(result.status).toBe(200);
		expect(await passkeys()).toBe(1);
		expect(await signedInAs(headers)).toBe(testUser.email);
	});

	it("is not asked of a request that is signed in already", async () => {
		const { result, passkeys } = await register(
			false,
			// Signed in before two-factor went on: the session is its proof.
			async (instance) => (await instance.password()).headers,
		);

		expect(result.status).toBe(200);
		expect(await passkeys()).toBe(1);
	});
});

describe("changing passkeys with a session that was revoked", () => {
	it("is refused, though the browser still holds a cached cookie", async () => {
		const { ctx, user, testUser, addPasskey, password, call, signedInAs } =
			await setup({ cookieCache: true });
		const key = await addPasskey(user.id, "ada-key");
		const session = await password();
		await ctx.internalAdapter.deleteSession(sessionToken(session.headers));
		// The cached cookie still reads as a session.
		expect(await signedInAs(session.headers)).toBe(testUser.email);

		const renamed = await call(session.headers, "/passkey/update-passkey", {
			id: key.id,
			name: "renamed",
		});
		const removed = await call(session.headers, "/passkey/delete-passkey", {
			id: key.id,
		});

		expect(renamed.status).toBe(401);
		expect(removed.status).toBe(401);
		expect(
			await ctx.adapter.findOne<Passkey>({
				model: "passkey",
				where: [{ field: "id", value: key.id }],
			}),
		).toMatchObject({ name: "ada-key" });
	});
});

describe("passkeys as a second step only", () => {
	it("refuse to sign in alone, and still take the second step", async () => {
		const {
			user,
			addPasskey,
			requireSecondStep,
			password,
			call,
			answer,
			signedInAs,
		} = await setup({ passkey: { secondFactor: true, disableSignIn: true } });
		await requireSecondStep();
		await addPasskey(user.id, "ada-key");
		const headers = new Headers({ origin: ORIGIN });

		const options = await call(
			headers,
			"/passkey/generate-authenticate-options",
		);
		expect(options.body.code).toBe("SIGN_IN_DISABLED");
		const signIn = await call(headers, "/passkey/verify-authentication", {
			response: assertion("ada-key"),
		});
		expect(signIn.body.code).toBe("SIGN_IN_DISABLED");
		expect(await signedInAs(headers)).toBeUndefined();

		const pending = await password();
		expect((await answer(pending.headers, "ada-key")).status).toBe(200);
	});

	it("refuse to open a session by registering", async () => {
		const { password, call } = await setup({
			passkey: { secondFactor: true, disableSignIn: true },
		});
		const session = await password();
		const registered = await call(
			session.headers,
			"/passkey/verify-registration",
			{
				response: { id: "new-key", response: { transports: ["usb"] } },
				createSession: true,
			},
		);
		expect(registered.body.code).toBe("SIGN_IN_DISABLED");
	});
});

// A removal the database neither confirmed nor refused leaves the passkey
// announced in the account's claim; until a retry removes it, it must not
// sign anyone in.
describe("a passkey whose removal is still pending", () => {
	async function marked() {
		const instance = await setup({
			passkey: { secondFactor: true },
			sendOTP: true,
		});
		const { user, addPasskey, ctx } = instance;
		const key = await addPasskey(user.id, "ada-key");
		await addPasskey(user.id, "ada-second-key");
		await ctx.adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { twoFactorClaim: `0:gone:passkey:${key.id}` },
		});
		return instance;
	}

	it("does not sign in with it", async () => {
		const { signInByPasskey, signedInAs, testUser } = await marked();

		const refused = await signInByPasskey("ada-key", true);
		expect(refused.status).not.toBe(200);
		expect(await signedInAs(refused.headers)).toBeUndefined();

		const other = await signInByPasskey("ada-second-key", true);
		expect(other.status).toBe(200);
		expect(await signedInAs(other.headers)).toBe(testUser.email);
	});

	it("does not answer the second step with it", async () => {
		const { requireSecondStep, password, answer } = await marked();
		await requireSecondStep();

		const pending = await password();
		expect((await answer(pending.headers, "ada-key")).status).not.toBe(200);

		const again = await password();
		expect((await answer(again.headers, "ada-second-key")).status).toBe(200);
	});
});

/** As with a code: the challenge says who is signing in. */
describe("a passkey as the second step beside a session", () => {
	const OTHER = { email: "other@test.com", password: "password1234" };

	async function world() {
		const instance = await setup({ bearer: true });
		const { ctx, user, auth, testUser } = instance;
		await instance.addPasskey(user.id, "own-key");
		const { user: other } = await auth.api.signUpEmail({
			body: { ...OTHER, name: "Other" },
		});
		await instance.addPasskey(other.id, "other-key");
		await instance.requireSecondStep();
		/** A live session of somebody, from another device. */
		const liveSession = async (userId: string) => {
			const { token } = await ctx.internalAdapter.createSession(userId);
			const signature = await makeSignature(token, ctx.secret);
			return { token, signed: `${token}.${signature}` };
		};
		const beside = (headers: Headers, by: string, signed: string) => {
			if (by === "bearer") headers.set("authorization", `Bearer ${signed}`);
			else {
				// The held sign-in left an empty one.
				const others = (headers.get("cookie") ?? "")
					.split("; ")
					.filter((pair) => !pair.startsWith("entro-auth.session_token="));
				headers.set(
					"cookie",
					[
						`entro-auth.session_token=${encodeURIComponent(signed)}`,
						...others,
					].join("; "),
				);
			}
		};
		return { ...instance, other, testUser, liveSession, beside };
	}

	it.each(
		["bearer", "cookie"].flatMap((by) =>
			["the same", "another"].map((of) => ({ by, of })),
		),
	)("signs in (sent by $by, of $of user)", async ({ by, of }) => {
		const { ctx, user, other, password, answer, liveSession, beside } =
			await world();
		const x = await liveSession(of === "another" ? other.id : user.id);
		const { headers } = await password();
		beside(headers, by, x.signed);

		const answered = await answer(headers, "own-key");

		expect(answered.status).toBe(200);
		expect(answered.body.user.id).toBe(user.id);
		expect(answered.body.token).not.toBe(x.token);
		// The other session keeps its token.
		expect(await ctx.internalAdapter.findSession(x.token)).not.toBeNull();
	});

	it("is not answered by the passkey of the session's owner", async () => {
		const { ctx, other, password, answer, liveSession, beside } = await world();
		const x = await liveSession(other.id);
		const { headers } = await password();
		beside(headers, "bearer", x.signed);
		expect((await answer(headers, "other-key")).status).toBe(401);
		expect(await ctx.internalAdapter.findSession(x.token)).not.toBeNull();
	});

	it("is over once the password changed", async () => {
		const { ctx, user, password, answer } = await world();
		const { headers } = await password();
		await ctx.internalAdapter.updatePassword(user.id, "a-new-hash");
		const answered = await answer(headers, "own-key");
		expect(answered.status).toBe(401);
		expect(answered.body.code).toBe("INVALID_TWO_FACTOR_COOKIE");
	});

	it("is refused before the passkey is written to when the password just changed", async () => {
		const { ctx, user, password, answer } = await world();
		const { headers } = await password();
		const consume = ctx.internalAdapter.consumeVerificationValue;
		vi.spyOn(
			ctx.internalAdapter,
			"consumeVerificationValue",
		).mockImplementation(async (identifier) => {
			if (/^2fa-(?!attempts-)/.test(identifier)) {
				await ctx.internalAdapter.updatePassword(user.id, "a-new-hash");
			}
			return consume(identifier);
		});
		const answered = await answer(headers, "own-key");
		expect(answered.status).toBe(401);
		const [key] = await ctx.adapter.findMany<Passkey>({
			model: "passkey",
			where: [{ field: "credentialID", value: "own-key" }],
		});
		expect(key?.counter).toBe(0);
	});

	it("can be answered again when the server failed after a right answer", async () => {
		const { ctx, user, password, answer } = await world();
		const { headers } = await password();
		const update = ctx.adapter.update;
		let failed = false;
		vi.spyOn(ctx.adapter, "update").mockImplementation(async (query) => {
			if (query.model === "passkey" && !failed) {
				failed = true;
				throw new Error("the database is down");
			}
			return update(query);
		});
		expect((await answer(headers, "own-key")).status).toBe(500);
		expect(failed).toBe(true);
		const answered = await answer(headers, "own-key");
		expect(answered.status).toBe(200);
		expect(answered.body.user.id).toBe(user.id);
	});

	it("checks the signed-in person when it asks for the session", async () => {
		const { ctx, other, call, password, liveSession, beside } = await world();
		await ctx.internalAdapter.updateUser(other.id, { twoFactorEnabled: true });
		const x = await liveSession(other.id);
		const { headers } = await password();
		beside(headers, "bearer", x.signed);
		const options = await call(
			headers,
			"/two-factor/passkey-options?requireSession=true",
		);
		expect(options.status).toBe(200);
		expect(
			options.body.allowCredentials.map(({ id }: { id: string }) => id),
		).toEqual(["other-key"]);
		const refused = await call(headers, "/two-factor/verify-passkey", {
			response: assertion("own-key"),
			requireSession: true,
		});
		expect(refused.status).toBe(401);
		expect(refused.body.code).toBe("AUTHENTICATION_FAILED");
	});
});
