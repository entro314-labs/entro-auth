import type { EntroAuthPlugin } from "@entro-auth/core";
import {
	runWithRequestState,
	runWithTransaction,
} from "@entro-auth/core/context";
import { memoryAdapter } from "@entro-auth/memory-adapter";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";
import { getWithHooks } from "./with-hooks";

/** A plugin whose user update after hook throws for the named user. */
function failingFor(userId: () => string) {
	return {
		id: "failing-after-hook",
		init: () => ({
			options: {
				databaseHooks: {
					user: {
						update: {
							after: async (user: { id: string }) => {
								if (user.id === userId()) {
									throw new Error("the other plugin failed");
								}
							},
						},
					},
				},
			},
		}),
	} satisfies EntroAuthPlugin;
}

/** A plugin that notes each user update its after hook sees. */
function noting(
	id: string,
	seen: string[],
	independentAfter?: boolean | { onError: (error: unknown) => void },
	fail = false,
) {
	return {
		id,
		init: () => ({
			options: {
				databaseHooks: {
					user: {
						update: {
							after: async (user: { id: string }) => {
								seen.push(user.id);
								if (fail) throw new Error(`${id} failed`);
							},
							...(independentAfter === undefined ? {} : { independentAfter }),
						},
					},
				},
			},
		}),
	} satisfies EntroAuthPlugin;
}

async function twoUsers(plugins: EntroAuthPlugin[]) {
	let first = "";
	const instance = await getTestInstance(
		{ plugins: [failingFor(() => first), ...plugins] },
		{ disableTestUser: true },
	);
	const make = async (email: string) =>
		(
			await instance.auth.api.signUpEmail({
				body: { email, password: "a-password-123", name: "P" },
			})
		).user.id;
	first = await make("a@example.com");
	const second = await make("b@example.com");
	return {
		...instance,
		a: first,
		b: second,
		context: await instance.auth.$context,
	};
}

describe("independent after hooks", () => {
	it("outside a transaction, runs after an earlier hook failed, and the caller still gets that error", async () => {
		const plain: string[] = [];
		const independent: string[] = [];
		const { a, context } = await twoUsers([
			noting("plain", plain),
			noting("independent", independent, true),
		]);

		await expect(
			context.internalAdapter.updateUser(a, { name: "A" }),
		).rejects.toThrow("the other plugin failed");

		expect(plain).toEqual([]);
		expect(independent).toEqual([a]);
	});

	it("in a transaction, runs for every committed write after an earlier hook failed", async () => {
		const plain: string[] = [];
		const independent: string[] = [];
		const { a, b, context } = await twoUsers([
			noting("plain", plain),
			noting("independent", independent, true),
		]);

		await expect(
			runWithRequestState(new WeakMap(), () =>
				runWithTransaction(context.adapter, async () => {
					await context.internalAdapter.updateUser(a, { name: "A" });
					await context.internalAdapter.updateUser(b, { name: "B" });
				}),
			),
		).rejects.toThrow("the other plugin failed");

		// The rule for hooks that did not opt in is unchanged.
		expect(plain).toEqual([]);
		expect(independent).toEqual([a, b]);
	});

	it("does not run for a transaction that rolled back", async () => {
		const independent: string[] = [];
		const { b, context } = await twoUsers([
			noting("independent", independent, true),
		]);

		await expect(
			runWithTransaction(context.adapter, async () => {
				await context.internalAdapter.updateUser(b, { name: "B" });
				throw new Error("rolled back");
			}),
		).rejects.toThrow("rolled back");

		expect(independent).toEqual([]);
	});

	it("keeps its own failure from the caller, handing it to onError", async () => {
		const handled: unknown[] = [];
		const seen: string[] = [];
		const after: string[] = [];
		const { b, context } = await twoUsers([
			noting(
				"independent",
				seen,
				{ onError: (error) => handled.push(error) },
				true,
			),
			noting("plain-after", after),
		]);

		await expect(
			context.internalAdapter.updateUser(b, { name: "B" }),
		).resolves.toMatchObject({ name: "B" });

		expect(seen).toEqual([b]);
		expect(handled).toHaveLength(1);
		expect(String(handled[0])).toContain("independent failed");
		// A later hook that did not opt in still runs.
		expect(after).toEqual([b]);
	});

	it("leaves a hook that did not opt in as it was: skipped after an earlier failure", async () => {
		const plain: string[] = [];
		const { a, b, context } = await twoUsers([noting("plain", plain)]);

		await expect(
			context.internalAdapter.updateUser(a, { name: "A" }),
		).rejects.toThrow("the other plugin failed");
		await context.internalAdapter.updateUser(b, { name: "B" });

		expect(plain).toEqual([b]);
	});

	it("logs its own failure when it has no onError, and the caller never sees it", async () => {
		const logged: unknown[][] = [];
		const seen: string[] = [];
		const instance = await getTestInstance(
			{
				plugins: [noting("independent", seen, true, true)],
				logger: {
					level: "error",
					log: (level, message, ...args) => {
						if (level === "error") logged.push([message, ...args]);
					},
				},
			},
			{ disableTestUser: true },
		);
		const context = await instance.auth.$context;
		const { user } = await instance.auth.api.signUpEmail({
			body: {
				email: "logged@example.com",
				password: "a-password-123",
				name: "L",
			},
		});

		await expect(
			context.internalAdapter.updateUser(user.id, { name: "L2" }),
		).resolves.toMatchObject({ name: "L2" });

		expect(
			logged.some((entry) =>
				entry.map(String).join(" ").includes("independent failed"),
			),
		).toBe(true);
	});

	it("logs an onError that throws, and the caller never sees it", async () => {
		const logged: unknown[][] = [];
		const seen: string[] = [];
		const instance = await getTestInstance(
			{
				plugins: [
					noting(
						"independent",
						seen,
						{
							onError: () => {
								throw new Error("the handler failed too");
							},
						},
						true,
					),
				],
				logger: {
					level: "error",
					log: (level, message, ...args) => {
						if (level === "error") logged.push([message, ...args]);
					},
				},
			},
			{ disableTestUser: true },
		);
		const context = await instance.auth.$context;
		const { user } = await instance.auth.api.signUpEmail({
			body: {
				email: "handler@example.com",
				password: "a-password-123",
				name: "H",
			},
		});

		await expect(
			context.internalAdapter.updateUser(user.id, { name: "H2" }),
		).resolves.toMatchObject({ name: "H2" });

		expect(
			logged.some((entry) =>
				entry.map(String).join(" ").includes("the handler failed too"),
			),
		).toBe(true);
	});

	it("logs through the configured logger when the runner was made without one", async () => {
		const logged: unknown[][] = [];
		const options = {
			logger: {
				level: "error" as const,
				log: (_level: string, message: string, ...args: unknown[]) => {
					logged.push([message, ...args]);
				},
			},
		};
		const runner = getWithHooks(memoryAdapter({ user: [] })(options), {
			options,
			hooks: [
				{
					source: "plugin:independent",
					hooks: {
						user: {
							create: {
								after: async () => {
									throw new Error("independent failed without a logger");
								},
								independentAfter: true,
							},
						},
					},
				},
			],
		});

		await runner.createWithHooks(
			{
				id: "u1",
				email: "nolog@example.com",
				name: "N",
				emailVerified: false,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
			"user",
		);

		expect(
			logged.some((entry) =>
				entry
					.map(String)
					.join(" ")
					.includes("independent failed without a logger"),
			),
		).toBe(true);
	});
});
