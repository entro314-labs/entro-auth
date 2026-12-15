import type { AuthContext } from "@entro-auth/core";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../../test-utils/test-instance";
import { organization } from "../organization";

type SeedAuth = {
	api: {
		createOrganization: (input: {
			body: { name: string; slug: string };
			headers: Headers;
		}) => Promise<{ id: string } | null>;
	};
	$context: Promise<AuthContext>;
};

/**
 * `getFullOrganization` documents `membersLimit` as defaulting to
 * `membershipLimit`, itself 100 by default. The member join used the adapter's
 * page size instead, and the user lookup after it could be smaller than the
 * member rows it loaded.
 */
describe("getFullOrganization member roster", () => {
	async function seedMembers(
		auth: SeedAuth,
		headers: Headers,
		slug: string,
		extraMembers: number,
	) {
		const org = await auth.api.createOrganization({
			body: { name: slug, slug },
			headers,
		});
		if (!org) throw new Error("organization not created");
		const ctx = await auth.$context;
		for (let i = 0; i < extraMembers; i++) {
			const user = await ctx.internalAdapter.createUser({
				email: `${slug}-${i}@example.com`,
				name: `${slug} ${i}`,
				emailVerified: true,
			});
			await ctx.adapter.create({
				model: "member",
				data: {
					organizationId: org.id,
					userId: user.id,
					role: "member",
					createdAt: new Date(),
				},
			});
		}
		return org;
	}

	it("returns every member up to membershipLimit when membersLimit is omitted", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [organization({ membershipLimit: 10 })],
		});
		const { headers } = await signInWithTestUser();
		const org = await seedMembers(auth, headers, "roster", 3);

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
		const org = await seedMembers(auth, headers, "default-limit", 3);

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
		const org = await seedMembers(auth, headers, "function-limit", 3);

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
		const org = await seedMembers(auth, headers, "empty-roster", 3);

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
		const org = await seedMembers(auth, headers, "wider-than-cap", 3);

		const full = await auth.api.getFullOrganization({
			query: { organizationId: org.id, membersLimit: 4 },
			headers,
		});

		expect(full?.members).toHaveLength(4);
		expect(full?.members.every((member) => member.user.id)).toBe(true);
	});
});
