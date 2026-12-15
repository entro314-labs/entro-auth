import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../../test-utils/test-instance";
import { organization } from "../organization";

/** What the seeding helper needs from an auth context of any plugin set. */
type SeedContext = {
	internalAdapter: {
		createUser(
			user: { email: string; name: string; emailVerified: boolean },
			source: { method: "admin" },
		): Promise<{ id: string }>;
	};
	adapter: {
		create(input: {
			model: string;
			data: Record<string, unknown>;
		}): Promise<unknown>;
	};
};

/**
 * `getFullOrganization` documents `membersLimit` as defaulting to
 * `membershipLimit`, itself 100 by default. The member join used the adapter's
 * page size instead, and the user lookup after it could be smaller than the
 * member rows it loaded.
 */
describe("getFullOrganization member roster", () => {
	/** Adds `count` members to the organization besides its creator. */
	async function seedMembers(
		ctx: SeedContext,
		organizationId: string,
		slug: string,
		count: number,
	) {
		for (let i = 0; i < count; i++) {
			const user = await ctx.internalAdapter.createUser(
				{
					email: `${slug}-${i}@example.com`,
					name: `${slug} ${i}`,
					emailVerified: true,
				},
				{ method: "admin" },
			);
			await ctx.adapter.create({
				model: "member",
				data: {
					organizationId,
					userId: user.id,
					role: "member",
					createdAt: new Date(),
				},
			});
		}
	}

	it("returns every member up to membershipLimit when membersLimit is omitted", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [organization({ membershipLimit: 10 })],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "roster", slug: "roster" },
			headers,
		});
		if (!org) throw new Error("organization not created");
		await seedMembers(await auth.$context, org.id, "roster", 3);

		const full = await auth.api.getFullOrganization({
			query: { organizationId: org.id },
			headers,
		});

		expect(full?.members).toHaveLength(4);
		expect(full?.members.every((member) => member.user.email)).toBe(true);
	});

	it("reads 100 members when membershipLimit is omitted", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [organization()],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "default-limit", slug: "default-limit" },
			headers,
		});
		if (!org) throw new Error("organization not created");
		await seedMembers(await auth.$context, org.id, "default-limit", 3);

		const full = await auth.api.getFullOrganization({
			query: { organizationId: org.id },
			headers,
		});

		expect(full?.members).toHaveLength(4);
	});

	it("keeps the adapter page size when membershipLimit is a function", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [organization({ membershipLimit: () => 10 })],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "function-limit", slug: "function-limit" },
			headers,
		});
		if (!org) throw new Error("organization not created");
		await seedMembers(await auth.$context, org.id, "function-limit", 3);

		const full = await auth.api.getFullOrganization({
			query: { organizationId: org.id },
			headers,
		});

		expect(full?.members).toHaveLength(2);
	});

	it("returns no members when membersLimit is 0", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [organization({ membershipLimit: 10 })],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "empty-roster", slug: "empty-roster" },
			headers,
		});
		if (!org) throw new Error("organization not created");
		await seedMembers(await auth.$context, org.id, "empty-roster", 3);

		const full = await auth.api.getFullOrganization({
			query: { organizationId: org.id, membersLimit: 0 },
			headers,
		});

		expect(full?.id).toBe(org.id);
		expect(full?.members).toEqual([]);
	});

	it("loads a user for every member when membersLimit exceeds membershipLimit", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [organization({ membershipLimit: 2 })],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "wider-than-cap", slug: "wider-than-cap" },
			headers,
		});
		if (!org) throw new Error("organization not created");
		await seedMembers(await auth.$context, org.id, "wider-than-cap", 3);

		const full = await auth.api.getFullOrganization({
			query: { organizationId: org.id, membersLimit: 4 },
			headers,
		});

		expect(full?.members).toHaveLength(4);
		expect(full?.members.every((member) => member.user.id)).toBe(true);
	});
});
