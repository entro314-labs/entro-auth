import { describe, expect, it } from "vitest";
import { waitlist } from "../../plugins/waitlist";
import { getTestInstance } from "../../test-utils/test-instance";

const BASE = "http://localhost:3000/api/auth";

/**
 * Reading and making accounts from an application's own server code: an
 * admin list, a "who do I mail" lookup, a webhook that provisions a buyer.
 * These had to go through `$context.internalAdapter`.
 */
describe("the user directory, from server code only", async () => {
	const { auth, testUser } = await getTestInstance({
		user: {
			additionalFields: {
				plan: { type: "string", required: false },
				internalNote: { type: "string", required: false, returned: false },
			},
		},
	});

	it("finds one account by id or by address, and answers null for none", async () => {
		const byEmail = await auth.api.findUserByEmail({
			body: { email: testUser.email.toUpperCase() },
		});
		expect(byEmail).toMatchObject({ email: testUser.email });
		const byId = await auth.api.findUserById({
			body: { userId: byEmail!.id },
		});
		expect(byId).toEqual(byEmail);

		expect(
			await auth.api.findUserByEmail({ body: { email: "nobody@example.com" } }),
		).toBeNull();
		expect(
			await auth.api.findUserById({ body: { userId: "no-such-id" } }),
		).toBeNull();
	});

	it("lists and counts with the same where", async () => {
		for (const n of [1, 2, 3]) {
			await auth.api.findOrCreateUser({
				body: { email: `listed-${n}@example.com`, data: { plan: "team" } },
			});
		}
		const where = [{ field: "plan", value: "team" }];
		expect(await auth.api.countUsers({ body: { where } })).toEqual({
			total: 3,
		});
		const page = await auth.api.findUsers({
			body: {
				where,
				limit: 2,
				offset: 1,
				sortBy: { field: "email", direction: "asc" },
			},
		});
		expect(page.map((user) => user.email)).toEqual([
			"listed-2@example.com",
			"listed-3@example.com",
		]);
		expect(await auth.api.countUsers({ body: {} })).toEqual({ total: 4 });
	});

	it("is not reachable over HTTP", async () => {
		for (const path of [
			"find-users",
			"count-users",
			"find-user-by-id",
			"find-user-by-email",
			"find-or-create-user",
		]) {
			const response = await auth.handler(
				new Request(`${BASE}/${path}`, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ email: "over-http@example.com" }),
				}),
			);
			expect(response.status, path).toBe(404);
		}
		expect(
			await auth.api.findUserByEmail({
				body: { email: "over-http@example.com" },
			}),
		).toBeNull();
	});

	it("makes an account for a new address, unverified, and finds it the next time", async () => {
		const first = await auth.api.findOrCreateUser({
			body: {
				email: "Buyer@Example.com",
				name: "A Buyer",
				data: { plan: "solo", internalNote: "from the shop" },
				// Not in the type on purpose: an address is never proven by saying so.
				...({ emailVerified: true } as object),
			},
		});
		expect(first.created).toBe(true);
		expect(first.user).toMatchObject({
			email: "buyer@example.com",
			name: "A Buyer",
			emailVerified: false,
			plan: "solo",
		});
		expect(first.user).not.toHaveProperty("internalNote");

		const again = await auth.api.findOrCreateUser({
			body: { email: "buyer@example.com", name: "Another Name" },
		});
		expect(again.created).toBe(false);
		expect(again.user).toEqual(first.user);
	});
});

describe("find or create, when the insert is lost", async () => {
	let winnerArrives = false;
	const { auth, db } = await getTestInstance({
		databaseHooks: {
			user: {
				create: {
					// Another delivery of the same webhook gets its row in between
					// this call's look and its insert.
					before: async (user) => {
						if (!winnerArrives) return;
						winnerArrives = false;
						await db.create({
							model: "user",
							data: {
								email: user.email,
								name: "The Winner",
								emailVerified: false,
								createdAt: new Date(),
								updatedAt: new Date(),
							},
						});
					},
				},
			},
		},
	});

	it("hands back the row that won", async () => {
		winnerArrives = true;
		const result = await auth.api.findOrCreateUser({
			body: { email: "twice@example.com", name: "The Loser" },
		});
		expect(result.created).toBe(false);
		expect(result.user).toMatchObject({
			email: "twice@example.com",
			name: "The Winner",
		});
		expect(
			await db.count({
				model: "user",
				where: [{ field: "email", value: "twice@example.com" }],
			}),
		).toBe(1);
	});
});

describe("find or create, where sign-up is by invitation only", async () => {
	const { auth, db } = await getTestInstance(
		{ plugins: [waitlist({ async sendInvitation() {} })] },
		{ disableTestUser: true },
	);

	it("makes the account: the call is the application's own, as an administrator's is", async () => {
		const { user, created } = await auth.api.findOrCreateUser({
			body: { email: "provisioned@example.com" },
		});
		expect(created).toBe(true);
		// No invitation came back from that address, so nothing proved it.
		expect(user.emailVerified).toBe(false);
	});

	it("still holds a sign-up made from server code to the invitation", async () => {
		await expect(
			auth.api.signUpEmail({
				body: {
					email: "uninvited@example.com",
					password: "a-long-enough-password",
					name: "Uninvited",
				},
			}),
		).rejects.toMatchObject({ body: { code: "INVITATION_REQUIRED" } });
		expect(
			await db.findOne({
				model: "user",
				where: [{ field: "email", value: "uninvited@example.com" }],
			}),
		).toBeNull();
	});
});

describe("find or create, under the application's own gate", async () => {
	const seen: unknown[] = [];
	const { auth, db } = await getTestInstance({
		user: {
			validateUserInfo: ({ user, source }) => {
				seen.push([user.email, source.method, source.action]);
				if (
					typeof user.email === "string" &&
					user.email.endsWith("@blocked.example")
				) {
					return { error: "blocked_domain" };
				}
			},
		},
	});

	it("is asked as a server provisioning, and its yes makes the account", async () => {
		const { created } = await auth.api.findOrCreateUser({
			body: { email: "welcome@example.com" },
		});
		expect(created).toBe(true);
		expect(seen).toContainEqual([
			"welcome@example.com",
			"server",
			"create-user",
		]);
	});

	it("hands its no back as it is", async () => {
		await expect(
			auth.api.findOrCreateUser({ body: { email: "someone@blocked.example" } }),
		).rejects.toMatchObject({ statusCode: 403 });
		expect(
			await db.findOne({
				model: "user",
				where: [{ field: "email", value: "someone@blocked.example" }],
			}),
		).toBeNull();
	});
});
