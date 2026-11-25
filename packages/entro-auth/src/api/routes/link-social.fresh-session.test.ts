import { BASE_ERROR_CODES } from "@entro314labs/entro-auth-core/error";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import type { Session } from "../../types";

/**
 * Linking a provider adds a way of signing in to the account, so a session
 * that was signed in long ago (one left open, or one taken) may not start it:
 * the person signs in again first, as they already must to unlink one.
 */
async function signedIn() {
	const { auth, signInWithTestUser, db } = await getTestInstance({
		session: { freshAge: 600 },
		socialProviders: {
			google: { clientId: "test", clientSecret: "test" },
		},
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
	const link = () =>
		auth.handler(
			new Request("http://localhost:3000/api/auth/link-social", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie: headers.get("cookie") ?? "",
				},
				body: JSON.stringify({ provider: "google", callbackURL: "/" }),
			}),
		);
	return { age, link };
}

describe("link-social: wants a fresh session", () => {
	it("starts the provider's flow for a session that just signed in", async () => {
		const account = await signedIn();
		const started = await account.link();
		expect(started.status).toBe(200);
		const { url } = (await started.json()) as { url: string };
		expect(url).toContain("accounts.google.com");
	});

	it("refuses a session that signed in too long ago", async () => {
		const account = await signedIn();
		await account.age();
		const refused = await account.link();
		expect(refused.status).toBe(403);
		expect(((await refused.json()) as { code: string }).code).toBe(
			BASE_ERROR_CODES.SESSION_NOT_FRESH.code,
		);
	});
});
