import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { describe, expect, it } from "vitest";
import { symmetricDecrypt } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import { DEFAULT_SECRET } from "../../utils/constants";
import { twoFactor } from ".";
import type { TwoFactorTable } from "./types";

/**
 * Finishing a setup turns two-factor on and gives the session a new token. The
 * answer has to describe what is true afterwards: a client that reads the user
 * from it would otherwise show two-factor as off, and one that keeps the token
 * would hold one that no longer works.
 */
describe("the answer of the verify-totp call that finishes a setup", () => {
	it("carries the user with two-factor on and the session's new token", async () => {
		const { auth, client, testUser, cookieSetter } = await getTestInstance({
			secret: DEFAULT_SECRET,
			plugins: [twoFactor()],
		});
		const headers = new Headers();
		await client.signIn.email(
			{ email: testUser.email, password: testUser.password },
			{ onSuccess: cookieSetter(headers) },
		);
		const before = await client.getSession({ fetchOptions: { headers } });
		await client.$fetch("/two-factor/enable", {
			method: "POST",
			body: { password: testUser.password },
			headers,
		});
		const ctx = await auth.$context;
		const row = await ctx.adapter.findOne<TwoFactorTable>({
			model: "twoFactor",
			where: [{ field: "userId", value: before.data!.user.id }],
		});
		const secret = await symmetricDecrypt({
			key: DEFAULT_SECRET,
			data: row!.secret,
		});

		const answer = await client.$fetch<{
			token: string;
			user: { id: string; twoFactorEnabled: boolean };
		}>("/two-factor/verify-totp", {
			method: "POST",
			body: { code: await createOTP(secret).totp() },
			headers,
		});

		expect(answer.error).toBeNull();
		expect(answer.data?.user.twoFactorEnabled).toBe(true);
		// The token the call was made with is dead; the answer names the new
		// one, and it is the same session.
		expect(
			await ctx.internalAdapter.findSession(before.data!.session.token),
		).toBeNull();
		const named = await ctx.internalAdapter.findSession(answer.data!.token);
		expect(named?.user.id).toBe(before.data!.user.id);
		expect(named?.session.id).toBe(before.data!.session.id);
	});
});
