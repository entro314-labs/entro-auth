import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { apiKey } from ".";

describe("api key sessions", () => {
	it("omits user fields marked returned: false from get-session", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			user: {
				additionalFields: {
					internalScore: {
						type: "number",
						required: false,
						input: false,
						returned: false,
					},
				},
			},
			plugins: [
				apiKey({
					enableSessionForAPIKeys: true,
				}),
			],
		});
		const { headers, user } = await signInWithTestUser();
		const context = await auth.$context;
		await context.adapter.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { internalScore: 7 },
		});
		const created = await auth.api.createApiKey({
			body: {
				name: "automation",
			},
			headers,
		});

		const session = await auth.api.getSession({
			headers: new Headers({
				"x-api-key": created.key,
			}),
		});

		const stored = await context.adapter.findOne<Record<string, unknown>>({
			model: "user",
			where: [{ field: "id", value: user.id }],
		});
		expect(stored?.internalScore).toBe(7);
		expect(session?.session.id).toBe(created.id);
		expect(session?.user.id).toBe(user.id);
		expect(session?.user).not.toHaveProperty("internalScore");
	});
});
