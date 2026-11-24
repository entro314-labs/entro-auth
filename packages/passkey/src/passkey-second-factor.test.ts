import { twoFactor } from "entro-auth/plugins/two-factor";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Passkey, PasskeyOptions } from ".";
import { passkey } from ".";

const serverMocks = vi.hoisted(() => ({
	verifyAuthenticationResponse: vi.fn(),
}));

vi.mock("@simplewebauthn/server", async () => {
	const actual = await vi.importActual<typeof import("@simplewebauthn/server")>(
		"@simplewebauthn/server",
	);
	return {
		...actual,
		verifyAuthenticationResponse: serverMocks.verifyAuthenticationResponse,
	};
});

const ORIGIN = "http://localhost:3000";
const api = (path: string) => `${ORIGIN}/api/auth${path}`;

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

/**
 * A server with two-factor and passkeys, the test user with two-factor on,
 * and the calls a browser would make, keeping cookies in `headers`.
 */
async function setup(
	options: { passkey?: PasskeyOptions; sendOTP?: boolean } = {},
) {
	const instance = await getTestInstance({
		plugins: [
			twoFactor(
				options.sendOTP ? { otpOptions: { sendOTP: async () => {} } } : {},
			),
			passkey(options.passkey ?? { secondFactor: true }),
		],
	});
	const { auth, customFetchImpl, cookieSetter, testUser } = instance;
	const ctx = await auth.$context;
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
	};
}

afterEach(() => {
	serverMocks.verifyAuthenticationResponse.mockReset();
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
	it("needs a passkey to exist, then asks for it at the next sign in", async () => {
		const { ctx, user, testUser, addPasskey, password, call } = await setup();
		const session = await password();
		const enable = () =>
			call(session.headers, "/two-factor/enable", {
				password: testUser.password,
				method: "passkey",
			});

		expect((await enable()).body.code).toBe("PASSKEY_NOT_REGISTERED");

		await addPasskey(user.id, "ada-key");
		expect((await enable()).body).toEqual({ method: "passkey" });
		expect(
			(await ctx.internalAdapter.findUserById(user.id)) as {
				twoFactorEnabled?: boolean;
			},
		).toMatchObject({ twoFactorEnabled: true });
		expect((await password()).body.twoFactorMethods).toEqual(["passkey"]);
	});

	it("is refused when passkeys are not a second factor", async () => {
		const { user, testUser, addPasskey, password, call } = await setup({
			passkey: {},
		});
		await addPasskey(user.id, "ada-key");
		const session = await password();
		const enabled = await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		expect(enabled.body.code).toBe("PASSKEY_NOT_CONFIGURED");
	});
});

describe("removing a passkey that is a second factor", () => {
	async function withTwoFactorByPasskey(options?: { sendOTP?: boolean }) {
		const instance = await setup(options);
		const { user, testUser, addPasskey, password, call } = instance;
		const first = await addPasskey(user.id, "ada-key");
		const session = await password();
		await call(session.headers, "/two-factor/enable", {
			password: testUser.password,
			method: "passkey",
		});
		const remove = (id: string) =>
			call(session.headers, "/passkey/delete-passkey", { id });
		return { ...instance, first, remove };
	}

	it("refuses the last one, which nobody could sign in without", async () => {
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

	it("removes one of two", async () => {
		const { user, addPasskey, first, remove } = await withTwoFactorByPasskey();
		await addPasskey(user.id, "spare-key");
		expect((await remove(first.id)).body).toEqual({ status: true });
	});

	it("removes the last one when a sent code can take its place", async () => {
		const { first, remove } = await withTwoFactorByPasskey({ sendOTP: true });
		expect((await remove(first.id)).body).toEqual({ status: true });
	});
});
