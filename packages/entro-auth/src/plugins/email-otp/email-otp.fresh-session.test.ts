import { BASE_ERROR_CODES } from "@entro314labs/entro-auth-core/error";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import type { Session } from "../../types";
import { emailOTP } from ".";

/**
 * A change of address by emailed code is proved from the new address alone
 * unless `changeEmail.verifyCurrentEmail` asks for a code from the current
 * one. Without that code, the session asking for the change is the only
 * proof there is, so it has to be a fresh one.
 */

const NOT_FRESH = BASE_ERROR_CODES.SESSION_NOT_FRESH.code;
const codeOf = async (response: Response) =>
	((await response.json()) as { code?: string }).code;

async function signedIn(options: { verifyCurrentEmail: boolean }) {
	const sent: { email: string; otp: string; type: string }[] = [];
	const { auth, db, signInWithTestUser, testUser } = await getTestInstance({
		session: { freshAge: 600 },
		plugins: [
			emailOTP({
				async sendVerificationOTP(message) {
					sent.push(message);
				},
				changeEmail: {
					enabled: true,
					verifyCurrentEmail: options.verifyCurrentEmail,
				},
			}),
		],
	});
	const { headers } = await signInWithTestUser();
	/** Makes every session look an hour old, past the ten minutes it stays fresh. */
	const age = async () => {
		for (const session of await db.findMany<Session>({ model: "session" })) {
			await db.update({
				model: "session",
				where: [{ field: "id", value: session.id }],
				update: { createdAt: new Date(Date.now() - 60 * 60 * 1000) },
			});
		}
	};
	const post = (path: string, body: unknown) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie: headers.get("cookie") ?? "",
				},
				body: JSON.stringify(body),
			}),
		);
	const toNewAddress = () =>
		sent.filter((message) => message.type === "change-email");
	return { age, post, sent, toNewAddress, testUser };
}

const NEW_ADDRESS = "elsewhere@example.com";

describe("email-otp change of address: a fresh session, unless the current address gives a code", () => {
	it("sends the code to the new address for a session that just signed in", async () => {
		const account = await signedIn({ verifyCurrentEmail: false });
		const asked = await account.post("/email-otp/request-email-change", {
			newEmail: NEW_ADDRESS,
		});
		expect(asked.status).toBe(200);
		expect(account.toNewAddress()).toHaveLength(1);
	});

	it("refuses a session that signed in too long ago, and sends nothing", async () => {
		const account = await signedIn({ verifyCurrentEmail: false });
		await account.age();
		const refused = await account.post("/email-otp/request-email-change", {
			newEmail: NEW_ADDRESS,
		});
		expect(refused.status).toBe(403);
		expect(await codeOf(refused)).toBe(NOT_FRESH);
		expect(account.toNewAddress()).toHaveLength(0);
	});

	it("takes any live session that brings a code from the current address", async () => {
		const account = await signedIn({ verifyCurrentEmail: true });
		await account.age();
		const sentToCurrent = await account.post(
			"/email-otp/send-verification-otp",
			{ email: account.testUser.email, type: "email-verification" },
		);
		expect(sentToCurrent.status).toBe(200);
		const current = account.sent.find(
			(message) => message.type === "email-verification",
		);
		const asked = await account.post("/email-otp/request-email-change", {
			newEmail: NEW_ADDRESS,
			otp: current?.otp,
		});
		expect(asked.status).toBe(200);
		expect(account.toNewAddress()).toHaveLength(1);
	});
});
