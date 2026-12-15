import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { organization } from "./organization";

/**
 * Cloudflare D1 binds at most 100 parameters per query, so reading the users
 * of more than about 100 members has to be split.
 */
describe("users of many members", () => {
	it("are read in lookups of at most 90 ids", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [organization({ membershipLimit: 300 })],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "Large", slug: "large" },
			headers,
		});
		const ctx = await auth.$context;
		for (let i = 0; i < 150; i++) {
			const user = await ctx.internalAdapter.createUser(
				{ email: `member-${i}@example.com`, name: `Member ${i}` },
				{ method: "admin" },
			);
			await ctx.adapter.create({
				model: "member",
				data: {
					organizationId: org!.id,
					userId: user.id,
					role: "member",
					createdAt: new Date(),
				},
			});
		}
		const findMany = vi.spyOn(ctx.adapter, "findMany");

		const listed = await auth.api.listMembers({
			query: { organizationId: org!.id, limit: 200 },
			headers,
		});
		const full = await auth.api.getFullOrganization({
			query: { organizationId: org!.id, membersLimit: 200 },
			headers,
		});

		expect(listed.members).toHaveLength(151);
		expect(full?.members).toHaveLength(151);
		const lookups = findMany.mock.calls
			.map(([query]) => query)
			.filter((query) => query.model === "user");
		expect(lookups.length).toBeGreaterThanOrEqual(4);
		for (const query of lookups) {
			const ids = query.where?.find((w) => w.field === "id")?.value;
			expect(Array.isArray(ids) && ids.length).toBeLessThanOrEqual(90);
		}
		findMany.mockRestore();
	});
});
