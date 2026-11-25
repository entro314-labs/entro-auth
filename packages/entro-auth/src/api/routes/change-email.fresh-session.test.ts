import { BASE_ERROR_CODES } from "@entro314labs/entro-auth-core/error";
import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import type { Session } from "../../types";

/**
 * Moving an account to another address hands it to whoever reads that
 * address: a password reset follows. When the change is confirmed from the
 * current address (`sendChangeEmailConfirmation`), the mailbox is the proof.
 * When it is not, the only proof is the session, so it has to be a fresh one.
 */

const NOT_FRESH = BASE_ERROR_CODES.SESSION_NOT_FRESH.code;
const codeOf = async (response: Response) =>
	((await response.json()) as { code?: string }).code;

async function signedIn(options: { confirmFromCurrentAddress: boolean }) {
	const sendVerificationEmail = vi.fn(async () => {});
	const sendChangeEmailConfirmation = vi.fn(async () => {});
	const { auth, db, signInWithTestUser, testUser } = await getTestInstance({
		session: { freshAge: 600 },
		emailVerification: { sendVerificationEmail },
		user: {
			changeEmail: {
				enabled: true,
				...(options.confirmFromCurrentAddress
					? { sendChangeEmailConfirmation }
					: {}),
			},
		},
	});
	await db.update({
		model: "user",
		where: [{ field: "email", value: testUser.email }],
		update: { emailVerified: true },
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
	const change = () =>
		auth.handler(
			new Request("http://localhost:3000/api/auth/change-email", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie: headers.get("cookie") ?? "",
				},
				body: JSON.stringify({ newEmail: "elsewhere@example.com" }),
			}),
		);
	return { age, change, sendVerificationEmail, sendChangeEmailConfirmation };
}

describe("change-email: a fresh session, unless the current address confirms", () => {
	it("writes to the new address for a session that just signed in", async () => {
		const account = await signedIn({ confirmFromCurrentAddress: false });
		const changed = await account.change();
		expect(changed.status).toBe(200);
		expect(account.sendVerificationEmail).toHaveBeenCalledOnce();
	});

	it("refuses a session that signed in too long ago, and writes to no one", async () => {
		const account = await signedIn({ confirmFromCurrentAddress: false });
		await account.age();
		const refused = await account.change();
		expect(refused.status).toBe(403);
		expect(await codeOf(refused)).toBe(NOT_FRESH);
		expect(account.sendVerificationEmail).not.toHaveBeenCalled();
	});

	it("takes any live session when the current address has to confirm", async () => {
		const account = await signedIn({ confirmFromCurrentAddress: true });
		await account.age();
		const changed = await account.change();
		expect(changed.status).toBe(200);
		expect(account.sendChangeEmailConfirmation).toHaveBeenCalledOnce();
	});
});
