import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";

/**
 * `updateUser` can be made conditional on the row still holding what its
 * caller decided on. The condition is part of the write itself, so a write
 * that lands late, after the row has moved on, changes nothing.
 */
describe("updateUser with a guard", () => {
	async function setup() {
		const after = vi.fn();
		const { auth, signInWithTestUser } = await getTestInstance({
			databaseHooks: {
				user: { update: { after: async (user) => after(user) } },
			},
		});
		const { user } = await signInWithTestUser();
		const { internalAdapter } = await auth.$context;
		const missed = () => new Error("the row moved on");
		return { internalAdapter, user, after, missed };
	}

	it("writes when the row holds what the guard says", async () => {
		const { internalAdapter, user, after, missed } = await setup();

		const updated = await internalAdapter.updateUser(
			user.id,
			{ name: "Ada" },
			{ where: [{ field: "name", value: user.name }], missed },
		);

		expect(updated.name).toBe("Ada");
		expect((await internalAdapter.findUserById(user.id))?.name).toBe("Ada");
		expect(after).toHaveBeenCalledTimes(1);
	});

	it("writes nothing, and runs no hook after, when it does not", async () => {
		const { internalAdapter, user, after, missed } = await setup();

		await expect(
			internalAdapter.updateUser(
				user.id,
				{ name: "Ada" },
				{ where: [{ field: "name", value: "somebody else" }], missed },
			),
		).rejects.toThrow("the row moved on");

		expect((await internalAdapter.findUserById(user.id))?.name).toBe(user.name);
		expect(after).not.toHaveBeenCalled();
	});
});
