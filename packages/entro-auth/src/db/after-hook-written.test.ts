import type { DatabaseHookWrite } from "@entro-auth/core";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";

describe("an update's after hook is told what was written", () => {
	it("hands the written fields, after every before hook, and the conditions", async () => {
		const told: DatabaseHookWrite<Record<string, unknown>>[] = [];
		const twoArguments: string[] = [];
		const { auth } = await getTestInstance(
			{
				databaseHooks: {
					user: {
						update: {
							before: async (data) =>
								data.name === "Asked"
									? { data: { name: "Rewritten" } }
									: undefined,
							after: async (user, _context, written) => {
								told.push(written);
							},
						},
					},
				},
				plugins: [
					{
						id: "second-hook",
						init: () => ({
							options: {
								databaseHooks: {
									user: {
										update: {
											after: async (user, _context, written) => {
												told.push(written);
												// It changes its own copy; the next hook's is whole.
												written.data.name = "changed by the first hook";
											},
										},
									},
								},
							},
						}),
					},
					{
						id: "two-argument-hook",
						init: () => ({
							options: {
								databaseHooks: {
									user: {
										update: {
											after: async (user: { name: string }) => {
												twoArguments.push(user.name);
											},
										},
									},
								},
							},
						}),
					},
				],
			},
			{ disableTestUser: true },
		);
		const context = await auth.$context;
		const { user } = await auth.api.signUpEmail({
			body: {
				email: "written@example.com",
				password: "a-password-123",
				name: "N",
			},
		});

		await context.internalAdapter.updateUser(user.id, { name: "Asked" });

		// The plugin's hook runs first, the user's last.
		expect(told).toHaveLength(2);
		for (const written of told) {
			expect(written.where).toEqual([{ field: "id", value: user.id }]);
		}
		expect(told.map((written) => written.data.name)).toEqual([
			"changed by the first hook",
			"Rewritten",
		]);
		expect(twoArguments).toEqual(["Rewritten"]);
	});

	it("hands an update of several rows the fields and the conditions that chose them", async () => {
		const told: {
			rows: unknown;
			written: DatabaseHookWrite<Record<string, unknown>>;
		}[] = [];
		const { auth, signInWithTestUser } = await getTestInstance({
			databaseHooks: {
				account: {
					update: {
						after: async (rows, _context, written) => {
							told.push({ rows, written });
						},
					},
				},
			},
		});
		const { headers } = await signInWithTestUser();
		const { user } = (await auth.api.getSession({ headers }))!;
		const context = await auth.$context;
		const hash = await context.password.hash("another-password-123");

		await context.internalAdapter.updatePassword(user.id, hash);

		expect(told).toHaveLength(1);
		expect(told[0]?.written.data).toEqual({ password: hash });
		expect(told[0]?.written.where).toContainEqual({
			field: "userId",
			value: user.id,
		});
	});
});
