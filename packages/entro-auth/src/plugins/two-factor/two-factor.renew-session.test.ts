import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { bearer } from "../bearer";
import { emailOTP } from "../email-otp";
import { TWO_FACTOR_ERROR_CODES, twoFactor } from ".";

/**
 * An account with two-factor on signs in with two steps, so a password or an
 * emailed code alone must not make its session fresh either: that would be a
 * way past the second step for whoever holds a stale session and one factor.
 * Such an account renews its session by checking a code.
 */
describe("two-factor: renewing a session by one factor alone", async () => {
	let emailed = "";
	const { auth, signInWithTestUser, testUser } = await getTestInstance({
		session: { freshAge: 600 },
		plugins: [
			twoFactor({ skipVerificationOnEnable: true }),
			emailOTP({
				async sendVerificationOTP({ otp }) {
					emailed = otp;
				},
			}),
			// After two-factor: its hook has not put the session in the cookie
			// yet when two-factor's own runs.
			bearer(),
		],
	});
	const { headers } = await signInWithTestUser();
	const enabled = await auth.api.enableTwoFactor({
		body: { password: testUser.password },
		headers,
		asResponse: true,
	});
	const cookie = enabled.headers
		.getSetCookie()
		.map((entry) => entry.split(";")[0] ?? "")
		.filter((entry) => entry.startsWith("entro-auth.session_token="))
		.join("; ");
	const post = (path: string, body: unknown) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie,
				},
				body: JSON.stringify(body),
			}),
		);
	const refusal = async (response: Response) => ({
		status: response.status,
		code: ((await response.json()) as { code?: string }).code,
		renewed: response.headers
			.getSetCookie()
			.some((entry) => entry.startsWith("entro-auth.session_token=")),
	});

	it("refuses the right password", async () => {
		expect(
			await refusal(
				await post("/renew-session", { password: testUser.password }),
			),
		).toEqual({
			status: 403,
			code: TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_REQUIRED.code,
			renewed: false,
		});
	});

	it("refuses it as well when the session comes as a bearer token", async () => {
		const token = decodeURIComponent(cookie.split("=")[1] ?? "");
		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/renew-session", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({ password: testUser.password }),
			}),
		);
		expect(response.status).toBe(403);
		expect(((await response.json()) as { code: string }).code).toBe(
			TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_REQUIRED.code,
		);
		// The session is still on its token: nothing was renewed.
		expect(
			(await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user
				.email,
		).toBe(testUser.email);
	});

	it("refuses the right emailed code", async () => {
		await post("/email-otp/send-verification-otp", {
			email: testUser.email,
			type: "sign-in",
		});
		expect(emailed).not.toBe("");
		expect(
			await refusal(await post("/email-otp/renew-session", { otp: emailed })),
		).toEqual({
			status: 403,
			code: TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_REQUIRED.code,
			renewed: false,
		});
	});
});

/**
 * The refusal for a bearer token comes from inside the renewal, after the
 * cached copy of the session was claimed. The session has to come out of it
 * as it went in: a refused call must not sign the account out.
 */
describe("two-factor: a refused renewal with sessions in secondary storage", () => {
	const setups = [
		{ name: "secondary storage alone", session: {} },
		{
			name: "secondary storage with the database behind it",
			session: { storeSessionInDatabase: true },
		},
	];
	it.each(setups)("leaves the session live: $name", async ({ session }) => {
		const store = new Map<string, string>();
		const { auth, signInWithTestUser, testUser } = await getTestInstance({
			session,
			secondaryStorage: {
				set(key, value) {
					store.set(key, value);
				},
				get(key) {
					return store.get(key) ?? null;
				},
				getAndDelete(key) {
					const value = store.get(key) ?? null;
					store.delete(key);
					return value;
				},
				increment(key) {
					const count = Number(store.get(key) ?? 0) + 1;
					store.set(key, String(count));
					return count;
				},
				delete(key) {
					store.delete(key);
				},
			},
			plugins: [twoFactor({ skipVerificationOnEnable: true }), bearer()],
		});
		const { headers } = await signInWithTestUser();
		const enabled = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
			asResponse: true,
		});
		const cookie = enabled.headers
			.getSetCookie()
			.map((entry) => entry.split(";")[0] ?? "")
			.filter((entry) => entry.startsWith("entro-auth.session_token="))
			.join("; ");
		const token = decodeURIComponent(cookie.split("=")[1] ?? "");
		const stored = [...store.entries()].sort();

		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/renew-session", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					authorization: `Bearer ${token}`,
				},
				body: JSON.stringify({ password: testUser.password }),
			}),
		);
		expect(response.status).toBe(403);
		expect(((await response.json()) as { code: string }).code).toBe(
			TWO_FACTOR_ERROR_CODES.SECOND_FACTOR_REQUIRED.code,
		);
		expect([...store.entries()].sort()).toEqual(stored);
		expect(
			(await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user
				.email,
		).toBe(testUser.email);
	});
});
