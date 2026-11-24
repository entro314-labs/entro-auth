import { connect } from "node:net";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { twoFactor } from ".";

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
	"two setups started at the same moment, on two connections",
	() => {
		it("never both stand", async () => {
			const { auth, testUser, signInWithTestUser } = await getTestInstance(
				{ plugins: [twoFactor()] },
				{ testWith: "postgres" },
			);
			const { user, headers } = await signInWithTestUser();
			const { adapter } = await auth.$context;
			const start = async () => {
				const response = await auth.api.enableTwoFactor({
					body: { password: testUser.password },
					headers,
					asResponse: true,
				});
				return { status: response.status, body: await response.json() };
			};

			// A race is a matter of timing: several rounds, each from no row.
			let lost = 0;
			for (let round = 0; round < 20; round++) {
				await adapter.deleteMany({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
				});

				const answers = await Promise.all([start(), start()]);

				const rows = await adapter.findMany({
					model: "twoFactor",
					where: [{ field: "userId", value: user.id }],
				});
				expect(rows.length).toBeLessThanOrEqual(1);
				const won = answers.filter((answer) => answer.status === 200);
				// The one that lost is told so, not answered with a server error:
				// by the claim on the account, which the other held.
				for (const answer of answers) {
					if (answer.status === 200) continue;
					lost++;
					expect(answer).toMatchObject({
						status: 409,
						body: { code: "SECOND_FACTOR_CHANGE_IN_PROGRESS" },
					});
				}
				// A row is always one whose codes somebody was shown.
				if (rows.length === 1) {
					const stored = await auth.api.viewBackupCodes({
						body: { userId: user.id },
					});
					expect(won.map((answer) => answer.body.backupCodes)).toContainEqual(
						stored.backupCodes,
					);
				} else {
					expect(won).toHaveLength(0);
				}
			}
			// The rounds did race: without that, nothing above was put to the test.
			expect(lost).toBeGreaterThan(0);
		});
	},
);
