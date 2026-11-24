import { connect } from "node:net";
import { twoFactor } from "@entro314labs/entro-auth/plugins/two-factor";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import type { Passkey } from ".";
import { passkey } from ".";

const ORIGIN = "http://localhost:3000";

const postgresIsUp = await new Promise<boolean>((resolve) => {
	const socket = connect({ host: "localhost", port: 5432 });
	const answer = (up: boolean) => {
		socket.destroy();
		resolve(up);
	};
	socket.setTimeout(1000, () => answer(false));
	socket.once("connect", () => answer(true));
	socket.once("error", () => answer(false));
});

/**
 * Needs two database connections to mean anything, so it runs on Postgres:
 * `docker compose up -d postgres`. Skipped when nothing answers there, except
 * in CI, where the database is part of the job.
 */
describe.runIf(postgresIsUp || Boolean(process.env.CI))(
	"removing the last two passkeys at the same time",
	() => {
		it("never removes both", async () => {
			const { auth, customFetchImpl, cookieSetter, testUser } =
				await getTestInstance(
					{ plugins: [twoFactor(), passkey({ secondFactor: true })] },
					{ testWith: "postgres" },
				);
			const ctx = await auth.$context;
			const found = await ctx.internalAdapter.findUserByEmail(testUser.email);
			const userId = found!.user.id;
			const headers = new Headers({
				origin: ORIGIN,
				"content-type": "application/json",
			});
			const signIn = await customFetchImpl(`${ORIGIN}/api/auth/sign-in/email`, {
				method: "POST",
				headers,
				body: JSON.stringify({
					email: testUser.email,
					password: testUser.password,
				}),
			});
			cookieSetter(headers)({ response: signIn });
			await ctx.internalAdapter.updateUser(userId, { twoFactorEnabled: true });
			const add = (credentialID: string) =>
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
			const remove = async (id: string) =>
				(
					await customFetchImpl(`${ORIGIN}/api/auth/passkey/delete-passkey`, {
						method: "POST",
						headers,
						body: JSON.stringify({ id }),
					})
				).status;
			const left = () =>
				ctx.adapter.count({
					model: "passkey",
					where: [{ field: "userId", value: userId }],
				});

			// A race is a matter of timing: several rounds, each from two passkeys.
			let claimed = 0;
			for (let round = 0; round < 30; round++) {
				// Exactly two, whatever an earlier round or run left in the database.
				await ctx.adapter.deleteMany({
					model: "passkey",
					where: [{ field: "userId", value: userId }],
				});
				const first = await add(`first-${round}`);
				const second = await add(`second-${round}`);

				const statuses = await Promise.all([
					remove(first.id),
					remove(second.id),
				]);

				// One request wins. The other finds the account claimed (409), or
				// gets its turn afterwards and is refused the last passkey (400).
				// Both winning is what locks the account out.
				expect(statuses.filter((status) => status === 200)).toHaveLength(1);
				const lost = statuses.find((status) => status !== 200);
				expect([400, 409]).toContain(lost);
				if (lost === 409) claimed++;
				expect(await left()).toBe(1);
			}
			// The rounds did race: without that, nothing above was put to the test.
			expect(claimed).toBeGreaterThan(0);
		});
	},
);
