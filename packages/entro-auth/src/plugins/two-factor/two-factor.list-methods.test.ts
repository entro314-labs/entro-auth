import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { describe, expect, it } from "vitest";
import { symmetricDecrypt } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import { DEFAULT_SECRET } from "../../utils/constants";
import { twoFactor } from ".";
import type { TwoFactorTable } from "./types";

/**
 * A signed-in client could not ask which second steps its account set up: only
 * a sign-in held to the second step was told. A screen that asks "is it you?"
 * had to offer every step the application offers.
 */
describe("the second steps of the signed-in account", () => {
	async function signedIn(sendOTP?: () => Promise<void>) {
		const instance = await getTestInstance({
			secret: DEFAULT_SECRET,
			plugins: [twoFactor(sendOTP ? { otpOptions: { sendOTP } } : {})],
		});
		const headers = new Headers();
		await instance.client.signIn.email(
			{
				email: instance.testUser.email,
				password: instance.testUser.password,
			},
			{ onSuccess: instance.cookieSetter(headers) },
		);
		const methods = async () =>
			instance.client.$fetch<{ methods: string[] }>(
				"/two-factor/list-methods",
				{ headers },
			);
		return { ...instance, headers, methods };
	}

	async function setUpApp(
		instance: Awaited<ReturnType<typeof signedIn>>,
	): Promise<void> {
		const { auth, client, testUser, headers, cookieSetter } = instance;
		const session = await client.getSession({ fetchOptions: { headers } });
		await client.$fetch("/two-factor/enable", {
			method: "POST",
			body: { password: testUser.password },
			headers,
		});
		const ctx = await auth.$context;
		const row = await ctx.adapter.findOne<TwoFactorTable>({
			model: "twoFactor",
			where: [{ field: "userId", value: session.data!.user.id }],
		});
		const secret = await symmetricDecrypt({
			key: DEFAULT_SECRET,
			data: row!.secret,
		});
		const finished = await client.$fetch("/two-factor/verify-totp", {
			method: "POST",
			body: { code: await createOTP(secret).totp() },
			headers,
			onSuccess: cookieSetter(headers),
		});
		expect(finished.error).toBeNull();
	}

	it("is empty while two-factor is off, and while a setup is unfinished", async () => {
		const instance = await signedIn(async () => {});
		expect((await instance.methods()).data).toEqual({ methods: [] });

		await instance.client.$fetch("/two-factor/enable", {
			method: "POST",
			body: { password: instance.testUser.password },
			headers: instance.headers,
		});
		expect((await instance.methods()).data).toEqual({ methods: [] });
	});

	it("names the authenticator app once its setup is finished", async () => {
		const instance = await signedIn();
		await setUpApp(instance);
		expect((await instance.methods()).data).toEqual({ methods: ["totp"] });
	});

	it("names sent codes where the server sends them", async () => {
		const instance = await signedIn(async () => {});
		await setUpApp(instance);
		expect((await instance.methods()).data).toEqual({
			methods: ["totp", "otp"],
		});
	});

	it("is not held to the limit of the paths that take a code", async () => {
		const instance = await getTestInstance({
			secret: DEFAULT_SECRET,
			plugins: [twoFactor()],
			rateLimit: { enabled: true },
		});
		const headers = new Headers();
		await instance.client.signIn.email(
			{
				email: instance.testUser.email,
				password: instance.testUser.password,
			},
			{ onSuccess: instance.cookieSetter(headers) },
		);
		// The plugin's own rule allows three requests in ten seconds.
		for (let request = 0; request < 6; request++) {
			const answer = await instance.client.$fetch("/two-factor/list-methods", {
				headers,
			});
			expect(answer.error).toBeNull();
		}
		const statuses: (number | undefined)[] = [];
		for (let request = 0; request < 5; request++) {
			const answer = await instance.client.$fetch("/two-factor/verify-totp", {
				method: "POST",
				body: { code: "000000" },
				headers,
			});
			statuses.push(answer.error?.status);
		}
		expect(statuses).toContain(429);
	});

	it("answers nobody who is not signed in", async () => {
		const { client } = await getTestInstance({ plugins: [twoFactor()] });
		const answer = await client.$fetch("/two-factor/list-methods");
		expect(answer.error?.status).toBe(401);
	});
});
