import { APIError } from "@entro314labs/entro-auth-core/error";
import { describe, expect, it, vi } from "vitest";
import { twoFactor } from "../plugins/two-factor";
import { getTestInstance } from "../test-utils/test-instance";
import type { User } from "../types";

describe("db", async () => {
	it("should work with custom model names", async () => {
		const { client, db } = await getTestInstance({
			user: {
				modelName: "users",
			},
			session: {
				modelName: "sessions",
			},
			account: {
				modelName: "accounts",
			},
		});
		const res = await client.signUp.email({
			email: "test@email2.com",
			password: "password",
			name: "Test User",
		});
		const users = await db.findMany({
			model: "user",
		});
		const session = await db.findMany({
			model: "session",
		});
		const accounts = await db.findMany({
			model: "account",
		});
		expect(res.data).toBeDefined();
		//including the user that was created in the test instance
		expect(users).toHaveLength(2);
		expect(session).toHaveLength(2);
		expect(accounts).toHaveLength(2);
	});

	it("db hooks", async () => {
		let callback = false;
		const { client } = await getTestInstance({
			databaseHooks: {
				user: {
					create: {
						async before(user) {
							return {
								data: {
									...user,
									image: "test-image",
								},
							};
						},
						async after(user) {
							callback = true;
						},
					},
				},
			},
		});
		const res = await client.signUp.email({
			email: "test@email.com",
			name: "test",
			password: "password",
		});
		const session = await client.getSession({
			fetchOptions: {
				headers: {
					Authorization: `Bearer ${res.data?.token}`,
				},
				throw: true,
			},
		});
		expect(session?.user?.image).toBe("test-image");
		expect(callback).toBe(true);
	});

	it("db hooks should preserve a forced UUID on postgres when generateId is uuid", async () => {
		const existingId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";
		const email = `forced-id-${crypto.randomUUID()}@test.com`;
		const { auth, db } = await getTestInstance(
			{
				advanced: {
					database: {
						generateId: "uuid",
					},
				},
				databaseHooks: {
					user: {
						create: {
							async before(user) {
								return {
									data: {
										...user,
										id: existingId,
									},
								};
							},
						},
					},
				},
			},
			{
				testWith: "postgres",
				disableTestUser: true,
			},
		);

		const result = await auth.api.signUpEmail({
			body: {
				email,
				name: "forced-id-user",
				password: "password",
			},
		});

		expect(result.user.id).toBe(existingId);

		const createdUser = await db.findOne<User>({
			model: "user",
			where: [{ field: "id", value: existingId }],
		});

		expect(createdUser?.id).toBe(existingId);
		expect(createdUser?.email).toBe(email);
	});

	it("should work with custom field names", async () => {
		const { client } = await getTestInstance({
			user: {
				fields: {
					email: "email_address",
				},
			},
		});
		const res = await client.signUp.email({
			email: "test@email.com",
			password: "password",
			name: "Test User",
		});
		const session = await client.getSession({
			fetchOptions: {
				headers: {
					Authorization: `Bearer ${res.data?.token}`,
				},
				throw: true,
			},
		});
		expect(session?.user.email).toBe("test@email.com");
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/12122
	 */
	it("should keep plugin schema overrides local to each plugin instance", () => {
		const member = twoFactor({
			schema: {
				twoFactor: {
					modelName: "memberTwoFactor",
					fields: {
						secret: "memberSecret",
					},
				},
			},
		});
		twoFactor({
			schema: {
				twoFactor: {
					modelName: "staffTwoFactor",
					fields: {
						secret: "staffSecret",
					},
				},
			},
		});
		const plain = twoFactor();

		expect(member.schema.twoFactor).toMatchObject({
			modelName: "memberTwoFactor",
			fields: {
				secret: {
					fieldName: "memberSecret",
				},
			},
		});
		expect(plain.schema.twoFactor).not.toHaveProperty("modelName");
		expect(plain.schema.twoFactor.fields.secret).not.toHaveProperty(
			"fieldName",
		);
	});

	it("delete hooks", async () => {
		const hookUserDeleteBefore = vi.fn();
		const hookUserDeleteAfter = vi.fn();
		const hookSessionDeleteBefore = vi.fn();
		const hookSessionDeleteAfter = vi.fn();

		const { client } = await getTestInstance({
			session: {
				storeSessionInDatabase: true,
			},
			user: {
				deleteUser: {
					enabled: true,
				},
			},
			databaseHooks: {
				user: {
					delete: {
						async before(user, context) {
							hookUserDeleteBefore(user, context);
							return true;
						},
						async after(user, context) {
							hookUserDeleteAfter(user, context);
						},
					},
				},
				session: {
					delete: {
						async before(session, context) {
							hookSessionDeleteBefore(session, context);
							return true;
						},
						async after(session, context) {
							hookSessionDeleteAfter(session, context);
						},
					},
				},
			},
		});

		const res = await client.signUp.email({
			email: "delete-test@email.com",
			password: "password",
			name: "Delete Test User",
		});

		expect(res.data).toBeDefined();
		const userId = res.data?.user.id;

		await client.deleteUser({
			fetchOptions: {
				headers: {
					Authorization: `Bearer ${res.data?.token}`,
				},
				throw: true,
			},
		});

		expect(hookUserDeleteBefore).toHaveBeenCalledOnce();
		expect(hookUserDeleteAfter).toHaveBeenCalledOnce();
		expect(hookSessionDeleteBefore).toHaveBeenCalledOnce();
		expect(hookSessionDeleteAfter).toHaveBeenCalledOnce();

		expect(hookUserDeleteBefore).toHaveBeenCalledWith(
			expect.objectContaining({
				id: userId,
				email: "delete-test@email.com",
				name: "Delete Test User",
			}),
			expect.any(Object),
		);

		expect(hookUserDeleteAfter).toHaveBeenCalledWith(
			expect.objectContaining({
				id: userId,
				email: "delete-test@email.com",
				name: "Delete Test User",
			}),
			expect.any(Object),
		);
	});

	it("delete hooks abort", async () => {
		const hookUserDeleteBefore = vi.fn();
		const hookUserDeleteAfter = vi.fn();

		const { client } = await getTestInstance({
			user: {
				deleteUser: {
					enabled: true,
				},
			},
			databaseHooks: {
				user: {
					delete: {
						async before(user, context) {
							hookUserDeleteBefore(user, context);
							return false;
						},
						async after(user, context) {
							hookUserDeleteAfter(user, context);
						},
					},
				},
			},
		});

		const res = await client.signUp.email({
			email: "abort-delete-test@email.com",
			password: "password",
			name: "Abort Delete Test User",
		});

		expect(res.data).toBeDefined();
		const userId = res.data?.user.id;

		try {
			await client.deleteUser({
				fetchOptions: {
					headers: {
						Authorization: `Bearer ${res.data?.token}`,
					},
					throw: true,
				},
			});
		} catch {
			// Expected to fail due to hook returning false
		}

		expect(hookUserDeleteBefore).toHaveBeenCalledOnce();
		expect(hookUserDeleteAfter).not.toHaveBeenCalled();

		expect(hookUserDeleteBefore).toHaveBeenCalledWith(
			expect.objectContaining({
				id: userId,
				email: "abort-delete-test@email.com",
				name: "Abort Delete Test User",
			}),
			expect.any(Object),
		);
	});
});

describe("refusing a session from a database hook", async () => {
	let suspended = false;
	let veto = false;
	const { client, db, testUser } = await getTestInstance({
		databaseHooks: {
			session: {
				create: {
					before: async () => {
						if (veto) return false;
						if (!suspended) return;
						throw new APIError("FORBIDDEN", {
							code: "ACCOUNT_SUSPENDED",
							message: "This account is suspended",
						});
					},
				},
			},
		},
	});

	it("answers the sign-in with the hook's error and makes no session", async () => {
		const before = await db.findMany({ model: "session" });
		suspended = true;
		const { data, error } = await client.signIn.email({
			email: testUser.email,
			password: testUser.password,
		});
		expect(data).toBeNull();
		expect(error).toMatchObject({
			status: 403,
			code: "ACCOUNT_SUSPENDED",
			message: "This account is suspended",
		});
		expect(await db.findMany({ model: "session" })).toEqual(before);
		suspended = false;
	});

	it("answers a bare veto with the library's own refusal", async () => {
		const before = await db.findMany({ model: "session" });
		veto = true;
		const { data, error } = await client.signIn.email({
			email: testUser.email,
			password: testUser.password,
		});
		veto = false;
		expect(data).toBeNull();
		expect(await db.findMany({ model: "session" })).toEqual(before);
		expect(error).toMatchObject({
			status: 401,
			code: "FAILED_TO_CREATE_SESSION",
		});
	});
});

describe("a field declared as a list of literals", async () => {
	const { auth, client, db, signInWithTestUser } = await getTestInstance({
		user: {
			additionalFields: {
				plan: { type: ["free", "paid"], required: false },
			},
		},
	});

	it("takes a value from the list and refuses any other", async () => {
		const { headers } = await signInWithTestUser();
		const stored = async () =>
			(await db.findMany<{ plan?: string | null }>({ model: "user" }))[0]?.plan;

		await auth.api.updateUser({ body: { plan: "paid" }, headers });
		expect(await stored()).toBe("paid");

		const refused = await client.updateUser({
			...({ plan: "anything" } as object),
			fetchOptions: { headers },
		});
		expect(refused.error).toMatchObject({
			status: 400,
			code: "VALIDATION_ERROR",
			message: "plan must be one of: free, paid",
		});
		expect(await stored()).toBe("paid");

		// Taking the value away is not a value outside the list.
		await auth.api.updateUser({
			body: { plan: null } as never,
			headers,
		});
		expect(await stored()).toBeNull();
	});
});
