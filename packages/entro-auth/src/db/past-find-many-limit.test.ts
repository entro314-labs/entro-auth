import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";

/**
 * `findMany` without a limit returns `advanced.database.defaultFindManyLimit`
 * rows, 100 by default. Code that has to see every row reads page after page.
 * The limit is 2 here, so a handful of rows is already "past the limit".
 */
describe("sessions past the default findMany limit", () => {
	async function setup(deleted?: string[]) {
		const instance = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			databaseHooks: {
				session: {
					delete: {
						async after(session) {
							deleted?.push(session.id);
						},
					},
				},
			},
		});
		const signIns = [];
		for (let i = 0; i < 5; i++) {
			signIns.push(await instance.signInWithTestUser());
		}
		const context = await instance.auth.$context;
		const userId = signIns[0]!.user.id;
		// Counted with an explicit limit, which is not subject to the default.
		const total = (
			await context.adapter.findMany({
				model: "session",
				where: [{ field: "userId", value: userId }],
				limit: 50,
			})
		).length;
		expect(total).toBeGreaterThan(4);
		return { ...instance, context, userId, signIns, total };
	}

	it("lists every session of the user", async () => {
		const { context, userId, total } = await setup();

		const sessions = await context.internalAdapter.listSessions(userId);

		expect(sessions).toHaveLength(total);
	});

	it("lists them oldest first, as an unpaged query returned them", async () => {
		const { auth, context, userId, signIns } = await setup();
		// Creation times a second apart, in an order unrelated to the ids.
		const order: string[] = [];
		for (const [index, signIn] of signIns.toReversed().entries()) {
			const current = await auth.api.getSession({ headers: signIn.headers });
			await context.adapter.update({
				model: "session",
				where: [{ field: "id", value: current!.session.id }],
				update: { createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, index)) },
			});
			order.push(current!.session.id);
		}

		const sessions = await context.internalAdapter.listSessions(userId);

		expect(
			sessions.map((session) => session.id).filter((id) => order.includes(id)),
		).toEqual(order);
	});

	it("revokes every other session", async () => {
		const { auth, context, userId, signIns } = await setup();

		const result = await auth.api.revokeOtherSessions({
			headers: signIns[0]!.headers,
		});

		expect(result.status).toBe(true);
		const left = await context.internalAdapter.listSessions(userId);
		expect(left).toHaveLength(1);
	});

	it("revokes a session named by an id that lies past the limit", async () => {
		const { auth, context, userId, signIns, total } = await setup();
		const all = await context.adapter.findMany<{ id: string; token: string }>({
			model: "session",
			where: [{ field: "userId", value: userId }],
			limit: 10,
		});
		const own = (await auth.api.getSession({ headers: signIns[0]!.headers }))
			?.session;
		expect(own).toBeTruthy();

		// The one the plain query returns last is the one a capped lookup misses.
		const target = all.findLast((session) => session.id !== own?.id)!;

		const result = await auth.api.revokeSession({
			body: { id: target.id },
			headers: signIns[0]!.headers,
		});

		expect(result.status).toBe(true);
		const left = await context.adapter.findMany<{ id: string }>({
			model: "session",
			where: [{ field: "userId", value: userId }],
			limit: 10,
		});
		expect(left.map((session) => session.id)).not.toContain(target.id);
		expect(left).toHaveLength(total - 1);
	});

	it("runs the delete hooks for every session deleted in bulk", async () => {
		const deleted: string[] = [];
		const { context, userId, total } = await setup(deleted);

		await context.internalAdapter.deleteUserSessions(userId);

		expect(deleted).toHaveLength(total);
	});
});

describe("linked accounts past the default findMany limit", () => {
	async function setup() {
		const instance = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
		});
		const { user, headers } = await instance.signInWithTestUser();
		const context = await instance.auth.$context;
		// The credential account is there already; four provider accounts follow,
		// their creation times unrelated to their ids.
		for (const [index, providerId] of ["d", "b", "a", "c"].entries()) {
			const account = await context.internalAdapter.createAccount({
				userId: user.id,
				providerId,
				accountId: `${providerId}-account`,
			});
			await context.adapter.update({
				model: "account",
				where: [{ field: "id", value: account.id }],
				update: { createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, index)) },
			});
		}
		return { ...instance, context, user, headers };
	}

	it("finds every account of the user, oldest first", async () => {
		const { context, user } = await setup();

		const accounts = await context.internalAdapter.findAccounts(user.id);

		expect(accounts.map((account) => account.providerId)).toEqual([
			"credential",
			"d",
			"b",
			"a",
			"c",
		]);
	});

	it("lists every account to the person", async () => {
		const { auth, headers } = await setup();

		const accounts = await auth.api.listUserAccounts({ headers });

		expect(accounts.map((account) => account.providerId).sort()).toEqual([
			"a",
			"b",
			"c",
			"credential",
			"d",
		]);
	});
});
