import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions, Session } from "../../types";
import { emailOTP } from ".";
import { emailOTPClient } from "./client";

/**
 * An account that signs in by emailed code has no password to prove itself
 * with. `/email-otp/renew-session` takes a code sent to the address of the
 * account that is signed in, and renews that session.
 */
const cookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((entry) => entry.split(";")[0] ?? "")
		.filter(
			(entry) =>
				entry.startsWith("entro-auth.session_token=") && !entry.endsWith("="),
		)
		.join("; ");

async function signedIn(options: Partial<EntroAuthOptions> = {}) {
	const sent: { email: string; otp: string; type: string }[] = [];
	const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
		session: { freshAge: 600 },
		...options,
		plugins: [
			emailOTP({
				async sendVerificationOTP(message) {
					sent.push(message);
				},
			}),
		],
	});
	const cookie = (await signInWithTestUser()).headers.get("cookie") ?? "";
	const sessions = () => db.findMany<Session>({ model: "session" });
	const age = async () => {
		for (const session of await sessions()) {
			await db.update({
				model: "session",
				where: [{ field: "id", value: session.id }],
				update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
			});
		}
	};
	const post = (path: string, body: unknown, withCookie = cookie) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie: withCookie,
				},
				body: JSON.stringify(body),
			}),
		);
	const freshness = async (withCookie: string) =>
		(
			await auth.handler(
				new Request("http://localhost:3000/api/auth/list-sessions", {
					headers: { cookie: withCookie },
				}),
			)
		).status;
	/** Asks for a sign-in code to an address, and answers the code that was sent. */
	const codeFor = async (email: string) => {
		await post(
			"/email-otp/send-verification-otp",
			{ email, type: "sign-in" },
			"",
		);
		return sent.findLast((message) => message.email === email)?.otp ?? "";
	};
	return { cookie, age, post, freshness, sessions, codeFor, testUser };
}

describe("email-otp: renew-session", () => {
	it("renews the session for a code sent to the account's address", async () => {
		const account = await signedIn();
		await account.age();
		const before = (await account.sessions()).map(({ id }) => id).sort();
		expect(await account.freshness(account.cookie)).toBe(403);

		const renewed = await account.post("/email-otp/renew-session", {
			otp: await account.codeFor(account.testUser.email),
		});
		expect(renewed.status).toBe(200);
		const cookie = cookieOf(renewed);
		expect(cookie).not.toBe(account.cookie);
		expect(await account.freshness(cookie)).toBe(200);
		expect(await account.freshness(account.cookie)).toBe(401);
		expect((await account.sessions()).map(({ id }) => id).sort()).toEqual(
			before,
		);
	});

	it("refuses a wrong code, and a code that was sent to another address", async () => {
		const account = await signedIn();
		await account.age();
		await account.codeFor(account.testUser.email);
		const wrong = await account.post("/email-otp/renew-session", {
			otp: "000000",
		});
		expect(wrong.status).toBe(400);
		expect(((await wrong.json()) as { code: string }).code).toBe("INVALID_OTP");

		const elsewhere = await account.post("/email-otp/renew-session", {
			otp: await account.codeFor("someone-else@example.com"),
		});
		expect(elsewhere.status).toBe(400);
		expect(await account.freshness(account.cookie)).toBe(403);
	});

	it("is on the client as emailOtp.renewSession, which tells the session store", async () => {
		let emailed = "";
		const { client, signInWithTestUser, testUser } = await getTestInstance(
			{
				plugins: [
					emailOTP({
						async sendVerificationOTP({ otp }) {
							emailed = otp;
						},
					}),
				],
			},
			{ clientOptions: { plugins: [emailOTPClient()] } },
		);
		const { headers } = await signInWithTestUser();
		await client.emailOtp.sendVerificationOtp({
			email: testUser.email,
			type: "sign-in",
		});
		const renewed = await client.emailOtp.renewSession({
			otp: emailed,
			fetchOptions: { headers },
		});
		expect(renewed.error).toBeNull();
		expect(renewed.data?.token).toBeTruthy();
		expect(
			emailOTPClient().atomListeners[0]?.matcher("/email-otp/renew-session"),
		).toBe(true);
	});

	it("limits guesses at the code", async () => {
		const account = await signedIn({ rateLimit: { enabled: true } });
		await account.codeFor(account.testUser.email);
		const statuses: number[] = [];
		for (let attempt = 0; attempt < 4; attempt += 1) {
			statuses.push(
				(await account.post("/email-otp/renew-session", { otp: "000000" }))
					.status,
			);
		}
		expect(statuses).toEqual([400, 400, 400, 429]);
	});

	it("is refused without a session", async () => {
		const account = await signedIn();
		const refused = await account.post(
			"/email-otp/renew-session",
			{ otp: await account.codeFor(account.testUser.email) },
			"",
		);
		expect(refused.status).toBe(401);
	});
});
