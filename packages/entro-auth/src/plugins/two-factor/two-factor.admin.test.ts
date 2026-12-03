import { base32 } from "@entro314labs/entro-auth-core/utils/base32";
import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import { admin } from "../admin";
import { twoFactor } from ".";

afterEach(() => {
	vi.restoreAllMocks();
});

/** The code an authenticator app shows for a setup address. */
const codeFor = (totpURI: string) => {
	const key = new URL(totpURI).searchParams.get("secret") ?? "";
	return createOTP(new TextDecoder().decode(base32.decode(key))).totp();
};

/**
 * An admin's update of an account can carry `twoFactorEnabled`. It is a change
 * to that account's two-factor like any other: made under the account's claim,
 * and turning it off removes the row as `disable` does.
 */
describe("an admin changing an account's two-factor", () => {
	async function setup({ sentCodes = true } = {}) {
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				admin(),
				twoFactor(sentCodes ? { otpOptions: { sendOTP: async () => {} } } : {}),
			],
		});
		const { adapter, internalAdapter } = await auth.$context;
		const signedIn = await signInWithTestUser();
		await adapter.update({
			model: "user",
			where: [{ field: "id", value: signedIn.user.id }],
			update: { role: "admin" },
		});
		const ada = {
			email: "ada@example.com",
			name: "Ada",
			password: "correct horse battery",
		};
		const created = await auth.api.signUpEmail({ body: ada, asResponse: true });
		const adaId = (await internalAdapter.findUserByEmail(ada.email))?.user
			.id as string;
		let adaHeaders = convertSetCookieToCookie(created.headers);
		/** Ada turns two-factor on by sent codes, then starts an app setup. */
		const onWithAnAppWaiting = async () => {
			const turnedOn = await auth.api.enableTwoFactor({
				body: { password: ada.password, method: "otp" },
				headers: adaHeaders,
				asResponse: true,
			});
			adaHeaders = convertSetCookieToCookie(turnedOn.headers);
			const started = await auth.api.enableTwoFactor({
				body: { password: ada.password },
				headers: adaHeaders,
			});
			if (started.method !== "totp") throw new Error("expected totp");
			return started;
		};
		const update = (data: Record<string, unknown>) =>
			auth.api.adminUpdateUser({
				body: { userId: adaId, data },
				headers: signedIn.headers,
				asResponse: true,
			});
		const rows = () =>
			adapter.count({
				model: "twoFactor",
				where: [{ field: "userId", value: adaId }],
			});
		const isOn = async () =>
			!!(
				(await internalAdapter.findUserById(adaId)) as {
					twoFactorEnabled?: boolean;
				}
			).twoFactorEnabled;
		return {
			auth,
			signedIn,
			adapter,
			internalAdapter,
			adaId,
			headersOfAda: () => adaHeaders,
			onWithAnAppWaiting,
			update,
			rows,
			isOn,
		};
	}

	it("turns it off, row and all", async () => {
		const { onWithAnAppWaiting, update, rows, isOn } = await setup();
		await onWithAnAppWaiting();

		expect((await update({ twoFactorEnabled: false })).status).toBe(200);

		expect(await isOn()).toBe(false);
		expect(await rows()).toBe(0);
	});

	it("waits its turn while the account is being changed", async () => {
		const { adapter, adaId, onWithAnAppWaiting, update, isOn } = await setup();
		await onWithAnAppWaiting();
		await adapter.update({
			model: "user",
			where: [{ field: "id", value: adaId }],
			update: { twoFactorClaim: `${Date.now() + 30_000}:another request` },
		});

		const refused = await update({ twoFactorEnabled: false });

		expect(refused.status).toBe(409);
		expect(await refused.json()).toMatchObject({
			code: "SECOND_FACTOR_CHANGE_IN_PROGRESS",
		});
		expect(await isOn()).toBe(true);
	});

	it("keeps a setup from being finished while it turns two-factor off", async () => {
		const {
			auth,
			internalAdapter,
			headersOfAda,
			onWithAnAppWaiting,
			update,
			rows,
			isOn,
		} = await setup();
		const started = await onWithAnAppWaiting();
		const write = internalAdapter.updateUser.bind(internalAdapter);
		let other: Response | undefined;
		vi.spyOn(internalAdapter, "updateUser").mockImplementationOnce(
			async (...args) => {
				// Ada sends the first code from her app at this moment.
				other = await auth.api.verifyTOTP({
					body: { code: await codeFor(started.totpURI) },
					headers: headersOfAda(),
					asResponse: true,
				});
				return write(...args);
			},
		);

		expect((await update({ twoFactorEnabled: false })).status).toBe(200);

		expect(other?.status).toBe(409);
		expect(await isOn()).toBe(false);
		expect(await rows()).toBe(0);
	});

	it("cannot write the claim itself", async () => {
		const { adapter, adaId, update } = await setup();
		await adapter.update({
			model: "user",
			where: [{ field: "id", value: adaId }],
			update: { twoFactorClaim: `${Date.now() + 30_000}:another request` },
		});

		expect((await update({ twoFactorClaim: null })).status).toBe(400);

		const row = await adapter.findOne<{ twoFactorClaim?: string | null }>({
			model: "user",
			where: [{ field: "id", value: adaId }],
		});
		expect(row?.twoFactorClaim).toContain("another request");
	});

	it("cannot set the claim when it creates an account", async () => {
		const { auth, signedIn } = await setup();

		const created = await auth.api.createUser({
			body: {
				email: "grace@example.com",
				name: "Grace",
				password: "correct horse battery",
				data: { twoFactorClaim: "9999999999999:planted" },
			},
			headers: signedIn.headers,
			asResponse: true,
		});

		expect(created.status).toBe(400);
	});

	it("takes whether two-factor is on as true or false, and nothing that reads like one", async () => {
		const { onWithAnAppWaiting, update, rows, isOn } = await setup();
		await onWithAnAppWaiting();

		// A string is truthy: it must not pass for "on" and skip the row.
		expect((await update({ twoFactorEnabled: "false" })).status).toBe(400);

		expect(await isOn()).toBe(true);
		expect(await rows()).toBe(1);
	});

	it("does not turn it on for an account that has nothing to take the second step with", async () => {
		const { update, isOn } = await setup({ sentCodes: false });

		const refused = await update({ twoFactorEnabled: true });

		expect(refused.status).toBe(400);
		expect(await refused.json()).toMatchObject({
			code: "TWO_FACTOR_NEEDS_A_SECOND_STEP",
		});
		// The account would have been asked for a step nobody can take.
		expect(await isOn()).toBe(false);
	});

	it("turns it on where a sent code can take the step, without the setup the account left", async () => {
		const { auth, headersOfAda, update, rows, isOn } = await setup();
		// Ada started an app setup and left it: its backup codes must not
		// start working because somebody else turned two-factor on.
		await auth.api.enableTwoFactor({
			body: { password: "correct horse battery" },
			headers: headersOfAda(),
		});
		expect(await rows()).toBe(1);

		expect((await update({ twoFactorEnabled: true })).status).toBe(200);

		expect(await isOn()).toBe(true);
		expect(await rows()).toBe(0);
	});
});
