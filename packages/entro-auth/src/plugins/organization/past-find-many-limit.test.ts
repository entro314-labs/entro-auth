import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { organization } from "./organization";
import type { OrganizationOptions } from "./types";

/**
 * `findMany` without a limit returns `advanced.database.defaultFindManyLimit`
 * rows, 100 by default. A check that counts rows, or looks for one among them,
 * has to see every row. The limit is 2 here, so a handful of rows is already
 * "past the limit".
 */
describe("organization checks past the default findMany limit", () => {
	async function setup(options: OrganizationOptions) {
		const { auth, signInWithTestUser } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [organization(options)],
		});
		const { headers, user } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "Large", slug: "large" },
			headers,
		});
		const ctx = await auth.$context;
		const addMember = async (name: string, role: string) => {
			const created = await ctx.internalAdapter.createUser(
				{ email: `${name}@example.com`, name },
				{ method: "admin" },
			);
			const member = await ctx.adapter.create<{ id: string }>({
				model: "member",
				data: {
					organizationId: org!.id,
					userId: created.id,
					role,
					createdAt: new Date(),
				},
			});
			return { user: created, member };
		};
		// The options are typed loosely here, so the team endpoint, which exists
		// only with `teams.enabled`, is not on the inferred API.
		const createTeam = (name: string) =>
			(
				auth.api as unknown as {
					createTeam: (input: {
						body: { name: string; organizationId: string };
						headers: Headers;
					}) => Promise<{ id: string }>;
				}
			).createTeam({ body: { name, organizationId: org!.id }, headers });
		return { auth, headers, user, org: org!, ctx, addMember, createTeam };
	}

	it("holds invitationLimit when it is above the query limit", async () => {
		const { auth, headers, org } = await setup({ invitationLimit: 3 });
		const invite = (n: number) =>
			auth.api.createInvitation({
				body: {
					email: `invited-${n}@example.com`,
					role: "member",
					organizationId: org.id,
				},
				headers,
			});

		for (let n = 0; n < 3; n++) await invite(n);

		await expect(invite(3)).rejects.toMatchObject({
			body: { code: "INVITATION_LIMIT_REACHED" },
		});
	});

	it("holds maximumTeams when it is above the query limit", async () => {
		const { org, ctx, createTeam } = await setup({
			teams: { enabled: true, maximumTeams: 4 },
		});
		const create = (n: number) => createTeam(`Team ${n}`);

		let refused: unknown;
		for (let n = 0; n < 8 && !refused; n++) {
			await create(n).catch((error: unknown) => {
				refused = error;
			});
		}

		expect(refused).toMatchObject({
			body: { code: "YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS" },
		});
		const teams = await ctx.adapter.findMany({
			model: "team",
			where: [{ field: "organizationId", value: org.id }],
			limit: 50,
		});
		expect(teams).toHaveLength(4);
	});

	it("holds organizationLimit when it is above the query limit", async () => {
		const { auth, headers } = await setup({ organizationLimit: 3 });
		const create = (n: number) =>
			auth.api.createOrganization({
				body: { name: `Org ${n}`, slug: `org-${n}` },
				headers,
			});

		await create(1);
		await create(2);

		await expect(create(3)).rejects.toMatchObject({
			body: {
				code: "YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS",
			},
		});
	});

	it("lets an owner leave when another owner's row lies past the query limit", async () => {
		const { auth, headers, org, user, ctx, addMember } = await setup({});
		await addMember("first", "member");
		await addMember("second", "member");
		await addMember("other-owner", "owner");

		await auth.api.leaveOrganization({
			body: { organizationId: org.id },
			headers,
		});

		const left = await ctx.adapter.findMany({
			model: "member",
			where: [
				{ field: "organizationId", value: org.id },
				{ field: "userId", value: user.id },
			],
		});
		expect(left).toHaveLength(0);
	});

	it("lists organizations, teams and invitations oldest first", async () => {
		const { auth, headers, org, ctx, createTeam } = await setup({
			teams: { enabled: true },
			invitationLimit: 50,
		});
		// Creation times a second apart, in an order unrelated to the ids.
		const at = (n: number) => new Date(Date.UTC(2030, 0, 1, 0, 0, n));
		const organizations = [org.id];
		const teams: string[] = [];
		const invitations: string[] = [];
		for (let n = 1; n <= 4; n++) {
			const created = await auth.api.createOrganization({
				body: { name: `Org ${n}`, slug: `org-${n}` },
				headers,
			});
			organizations.push(created!.id);
			teams.push((await createTeam(`Team ${n}`)).id);
			const invitation = await auth.api.createInvitation({
				body: {
					email: `ordered-${n}@example.com`,
					role: "member",
					organizationId: org.id,
				},
				headers,
			});
			invitations.push(invitation.id);
		}
		const stamp = async (model: string, field: string, ids: string[]) => {
			for (const [index, id] of ids.toReversed().entries()) {
				await ctx.adapter.update({
					model,
					where: [{ field, value: id }],
					update: { createdAt: at(index) },
				});
			}
			return ids.toReversed();
		};
		const organizationOrder = await stamp(
			"member",
			"organizationId",
			organizations,
		);
		const teamOrder = await stamp("team", "id", teams);
		const invitationOrder = await stamp("invitation", "id", invitations);

		const listedOrganizations = await auth.api.listOrganizations({ headers });
		const listedTeams = await (
			auth.api as unknown as {
				listOrganizationTeams: (input: {
					query: { organizationId: string };
					headers: Headers;
				}) => Promise<{ id: string }[]>;
			}
		).listOrganizationTeams({ query: { organizationId: org.id }, headers });
		const listedInvitations = await auth.api.listInvitations({
			query: { organizationId: org.id },
			headers,
		});

		expect(listedOrganizations.map((row) => row.id)).toEqual(organizationOrder);
		expect(
			listedTeams.map((row) => row.id).filter((id) => teams.includes(id)),
		).toEqual(teamOrder);
		expect(listedInvitations.map((row) => row.id)).toEqual(invitationOrder);
	});

	it("takes a removed member out of every team", async () => {
		const { auth, headers, org, ctx, addMember, createTeam } = await setup({
			teams: { enabled: true },
		});
		const { user: removed, member } = await addMember("in-teams", "member");
		for (let n = 0; n < 5; n++) {
			const team = await createTeam(`Team ${n}`);
			await ctx.adapter.create({
				model: "teamMember",
				data: { teamId: team.id, userId: removed.id, createdAt: new Date() },
			});
		}

		await auth.api.removeMember({
			body: { memberIdOrEmail: member.id, organizationId: org.id },
			headers,
		});

		const memberships = await ctx.adapter.findMany({
			model: "teamMember",
			where: [{ field: "userId", value: removed.id }],
			limit: 50,
		});
		expect(memberships).toHaveLength(0);
	});
});
