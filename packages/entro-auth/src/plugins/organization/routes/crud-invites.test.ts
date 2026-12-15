import type { EntroAuthOptions, GenerateIdFn } from "@entro-auth/core";
import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../../test-utils/test-instance";
import { createAccessControl } from "../../access";
import { adminAc, defaultStatements, memberAc, ownerAc } from "../access";
import { organizationClient } from "../client";
import { organization } from "../organization";
import type { OrganizationOptions } from "../types";

describe("organization invitation session authority", () => {
	it("rejects a revoked cached inviter before creating an invitation", async () => {
		const { auth, client, signInWithTestUser, cookieSetter } =
			await getTestInstance(
				{
					session: { cookieCache: { enabled: true, maxAge: 60 } },
					plugins: [organization()],
				},
				{ clientOptions: { plugins: [organizationClient()] } },
			);
		const { headers } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Acme",
			slug: "acme-revoked-inviter",
			fetchOptions: { headers, onSuccess: cookieSetter(headers) },
		});
		const current = await client.getSession({
			fetchOptions: { headers, onSuccess: cookieSetter(headers) },
		});
		const ctx = await auth.$context;
		await ctx.internalAdapter.deleteSession(current.data!.session.token);

		const invite = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: "invitee@example.com",
			role: "member",
			fetchOptions: { headers },
		});
		expect(invite.error?.status).toBe(401);
	});
});

/**
 * @see https://github.com/better-auth/better-auth/security/advisories/GHSA-fmh4-wcc4-5jm3
 */
describe("organization invitation recipient ownership gates", async () => {
	const VICTIM_EMAIL = "victim@target.example";
	const ATTACKER_PASSWORD = "attacker-password-123";

	type SetupInviteOptions = {
		authOptions?: Partial<EntroAuthOptions>;
		organizationOptions?: OrganizationOptions;
	};

	type AuthOptionsWithAdvancedGenerateId = Partial<EntroAuthOptions> & {
		advanced: NonNullable<Partial<EntroAuthOptions>["advanced"]> & {
			generateId: GenerateIdFn;
		};
	};

	const databaseOwnedIdAuthOptions = {
		advanced: {
			database: {
				generateId: "serial",
			},
		},
	} satisfies Partial<EntroAuthOptions>;

	let customIdSequence = 0;
	const customAdvancedIdAuthOptions = {
		advanced: {
			cookies: {},
			generateId: ({ model }) => `${model}-custom-id-${customIdSequence++}`,
		},
	} satisfies AuthOptionsWithAdvancedGenerateId;

	async function setupInvite({
		authOptions,
		organizationOptions,
	}: SetupInviteOptions = {}) {
		const helpers = await getTestInstance(
			{
				...authOptions,
				plugins: [
					organization(organizationOptions),
					...(authOptions?.plugins ?? []),
				],
			},
			{ clientOptions: { plugins: [organizationClient()] } },
		);
		const { client, signInWithTestUser, cookieSetter } = helpers;
		const { headers: adminHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Acme",
			slug: "acme",
			fetchOptions: {
				headers: adminHeaders,
				onSuccess: cookieSetter(adminHeaders),
			},
		});
		const invite = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: VICTIM_EMAIL,
			role: "member",
			fetchOptions: { headers: adminHeaders },
		});
		return {
			...helpers,
			adminHeaders,
			orgId: org.data!.id,
			invitationId: String(invite.data!.id!),
		};
	}

	async function signUpUnverifiedRecipient(
		client: Awaited<ReturnType<typeof setupInvite>>["client"],
		signInWithUser: Awaited<ReturnType<typeof setupInvite>>["signInWithUser"],
	) {
		await client.signUp.email({
			email: VICTIM_EMAIL,
			password: ATTACKER_PASSWORD,
			name: "recipient",
		});
		const { headers, res } = await signInWithUser(
			VICTIM_EMAIL,
			ATTACKER_PASSWORD,
		);
		expect(res.user.email).toBe(VICTIM_EMAIL);
		expect(res.user.emailVerified).toBe(false);
		return headers;
	}

	it("accepts an invitation by ID from an unverified matching session by default", async () => {
		const { client, signInWithUser, invitationId, auth, adminHeaders } =
			await setupInvite();
		const recipientHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: recipientHeaders },
		});

		expect(accept.error).toBeNull();
		expect(accept.data?.invitation?.status).toBe("accepted");

		const orgAfter = await auth.api.getFullOrganization({
			headers: adminHeaders,
		});
		const memberEmails = (orgAfter?.members ?? []).map((m) => m.user.email);
		expect(memberEmails).toContain(VICTIM_EMAIL);
	});

	it("marks an invitation rejected by ID from an unverified matching session by default", async () => {
		const { client, signInWithUser, invitationId } = await setupInvite();
		const recipientHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const reject = await client.organization.rejectInvitation({
			invitationId,
			fetchOptions: { headers: recipientHeaders },
		});

		expect(reject.error).toBeNull();
	});

	it("gets an invitation by ID from an unverified matching session by default", async () => {
		const { client, signInWithUser, invitationId } = await setupInvite();
		const recipientHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const got = await client.organization.getInvitation({
			query: { id: invitationId },
			fetchOptions: { headers: recipientHeaders },
		});

		expect(got.error).toBeNull();
		expect(got.data?.email).toBe(VICTIM_EMAIL);
	});

	it("rejects listUserInvitations from an unverified session", async () => {
		const { client, signInWithUser } = await setupInvite();
		const attackerHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const list = await client.organization.listUserInvitations({
			fetchOptions: { headers: attackerHeaders },
		});

		expect(list.data).toBeNull();
		expect(list.error?.status).toBe(403);
	});

	/**
	 * @see https://github.com/better-auth/better-auth/security/advisories/GHSA-fmh4-wcc4-5jm3
	 */
	it("keeps listUserInvitations gated when invitation ID verification is disabled", async () => {
		const { client, signInWithUser } = await setupInvite({
			organizationOptions: {
				requireEmailVerificationOnInvitation: false,
			},
		});
		const attackerHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const list = await client.organization.listUserInvitations({
			fetchOptions: { headers: attackerHeaders },
		});

		expect(list.data).toBeNull();
		expect(list.error?.status).toBe(403);
	});

	it("requires verified email for invitation ID calls when explicitly enabled", async () => {
		const acceptSetup = await setupInvite({
			organizationOptions: {
				requireEmailVerificationOnInvitation: true,
			},
		});
		const acceptHeaders = await signUpUnverifiedRecipient(
			acceptSetup.client,
			acceptSetup.signInWithUser,
		);
		const accept = await acceptSetup.client.organization.acceptInvitation({
			invitationId: acceptSetup.invitationId,
			fetchOptions: { headers: acceptHeaders },
		});
		expect(accept.data).toBeNull();
		expect(accept.error?.status).toBe(403);

		const getSetup = await setupInvite({
			organizationOptions: {
				requireEmailVerificationOnInvitation: true,
			},
		});
		const getHeaders = await signUpUnverifiedRecipient(
			getSetup.client,
			getSetup.signInWithUser,
		);
		const got = await getSetup.client.organization.getInvitation({
			query: { id: getSetup.invitationId },
			fetchOptions: { headers: getHeaders },
		});
		expect(got.data).toBeNull();
		expect(got.error?.status).toBe(403);

		const rejectSetup = await setupInvite({
			organizationOptions: {
				requireEmailVerificationOnInvitation: true,
			},
		});
		const rejectHeaders = await signUpUnverifiedRecipient(
			rejectSetup.client,
			rejectSetup.signInWithUser,
		);
		const reject = await rejectSetup.client.organization.rejectInvitation({
			invitationId: rejectSetup.invitationId,
			fetchOptions: { headers: rejectHeaders },
		});
		expect(reject.data).toBeNull();
		expect(reject.error?.status).toBe(403);
	});

	it("requires verified email for invitation ID calls when the database owns IDs", async () => {
		const acceptSetup = await setupInvite({
			authOptions: databaseOwnedIdAuthOptions,
		});
		const acceptHeaders = await signUpUnverifiedRecipient(
			acceptSetup.client,
			acceptSetup.signInWithUser,
		);
		const accept = await acceptSetup.client.organization.acceptInvitation({
			invitationId: acceptSetup.invitationId,
			fetchOptions: { headers: acceptHeaders },
		});
		expect(accept.data).toBeNull();
		expect(accept.error?.status).toBe(403);

		const getSetup = await setupInvite({
			authOptions: databaseOwnedIdAuthOptions,
		});
		const getHeaders = await signUpUnverifiedRecipient(
			getSetup.client,
			getSetup.signInWithUser,
		);
		const got = await getSetup.client.organization.getInvitation({
			query: { id: getSetup.invitationId },
			fetchOptions: { headers: getHeaders },
		});
		expect(got.data).toBeNull();
		expect(got.error?.status).toBe(403);

		const rejectSetup = await setupInvite({
			authOptions: databaseOwnedIdAuthOptions,
		});
		const rejectHeaders = await signUpUnverifiedRecipient(
			rejectSetup.client,
			rejectSetup.signInWithUser,
		);
		const reject = await rejectSetup.client.organization.rejectInvitation({
			invitationId: rejectSetup.invitationId,
			fetchOptions: { headers: rejectHeaders },
		});
		expect(reject.data).toBeNull();
		expect(reject.error?.status).toBe(403);
	});

	it("requires verified email for invitation ID calls when advanced generateId is custom", async () => {
		const { client, signInWithUser, invitationId } = await setupInvite({
			authOptions: customAdvancedIdAuthOptions,
		});
		const recipientHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: recipientHeaders },
		});

		expect(accept.data).toBeNull();
		expect(accept.error?.status).toBe(403);
	});

	it("accepts an invitation by ID with database-owned IDs when verification is explicitly disabled", async () => {
		const { client, signInWithUser, invitationId, auth, adminHeaders } =
			await setupInvite({
				authOptions: databaseOwnedIdAuthOptions,
				organizationOptions: {
					requireEmailVerificationOnInvitation: false,
				},
			});
		const recipientHeaders = await signUpUnverifiedRecipient(
			client,
			signInWithUser,
		);

		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: recipientHeaders },
		});

		expect(accept.error).toBeNull();
		expect(accept.data?.invitation?.status).toBe("accepted");

		const orgAfter = await auth.api.getFullOrganization({
			headers: adminHeaders,
		});
		const memberEmails = (orgAfter?.members ?? []).map((m) => m.user.email);
		expect(memberEmails).toContain(VICTIM_EMAIL);
	});

	it("accepts the invitation once the recipient verifies their email when verification is required", async () => {
		const { client, signInWithUser, invitationId, auth, adminHeaders } =
			await setupInvite({
				organizationOptions: {
					requireEmailVerificationOnInvitation: true,
				},
			});
		await client.signUp.email({
			email: VICTIM_EMAIL,
			password: ATTACKER_PASSWORD,
			name: "victim",
		});
		const ctx = await auth.$context;
		const victim = await ctx.internalAdapter.findUserByEmail(VICTIM_EMAIL);
		await ctx.internalAdapter.updateUser(victim!.user.id, {
			emailVerified: true,
		});
		const { headers: victimHeaders } = await signInWithUser(
			VICTIM_EMAIL,
			ATTACKER_PASSWORD,
		);

		const list = await client.organization.listUserInvitations({
			fetchOptions: { headers: victimHeaders },
		});
		expect(list.error).toBeNull();
		expect(
			list.data?.some((invitation) => invitation.id === invitationId),
		).toBe(true);

		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: victimHeaders },
		});

		expect(accept.error).toBeNull();
		expect(accept.data?.invitation?.status).toBe("accepted");

		const orgAfter = await auth.api.getFullOrganization({
			headers: adminHeaders,
		});
		const memberEmails = (orgAfter?.members ?? []).map((m) => m.user.email);
		expect(memberEmails).toContain(VICTIM_EMAIL);
	});
});

/**
 * An invitation's teamId must be scoped to the invitation's organization at
 * creation AND acceptance, and team read endpoints must verify organization
 * membership rather than relying on a teamMember row alone.
 */
describe("invitation teamId must belong to the invitation's organization", async () => {
	const OTHER_USER_EMAIL = "user-b@example.com";
	const INVITEE_EMAIL = "invitee@example.com";
	const PASSWORD = "test-password-123";

	function setup() {
		return getTestInstance(
			{
				databaseHooks: {
					user: {
						create: {
							before: async (user) => ({
								data: { ...user, emailVerified: true },
							}),
						},
					},
				},
				plugins: [
					organization({
						teams: { enabled: true },
						async sendInvitationEmail() {},
					}),
				],
			},
			{
				clientOptions: {
					plugins: [organizationClient({ teams: { enabled: true } })],
				},
			},
		);
	}

	it("rejects creating an invitation with a teamId from another organization", async () => {
		const { client, signInWithTestUser, signInWithUser, cookieSetter } =
			await setup();

		// First org owner (default test user) creates an org and a team.
		const { headers: ownerHeaders } = await signInWithTestUser();
		const firstOrg = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const firstTeam = await client.organization.createTeam({
			name: "Team A",
			organizationId: firstOrg.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const firstTeamId = firstTeam.data!.id;

		// A second user creates their own organization.
		await client.signUp.email({
			email: OTHER_USER_EMAIL,
			password: PASSWORD,
			name: "User B",
		});
		const { headers: secondUserHeaders } = await signInWithUser(
			OTHER_USER_EMAIL,
			PASSWORD,
		);
		const otherOrg = await client.organization.create({
			name: "Org B",
			slug: "org-b",
			fetchOptions: {
				headers: secondUserHeaders,
				onSuccess: cookieSetter(secondUserHeaders),
			},
		});

		// The second user invites into their own org with a teamId from the first org.
		const invite = await client.organization.inviteMember({
			organizationId: otherOrg.data!.id,
			email: INVITEE_EMAIL,
			role: "member",
			teamId: firstTeamId,
			fetchOptions: { headers: secondUserHeaders },
		});

		expect(invite.data).toBeNull();
		expect(invite.error?.code).toBe("TEAM_NOT_FOUND");
	});

	it("rejects accepting an invitation whose teamId points at another org", async () => {
		const { client, signInWithTestUser, signInWithUser, cookieSetter, db } =
			await setup();

		// First org + team.
		const { headers: ownerHeaders } = await signInWithTestUser();
		const firstOrg = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const firstTeam = await client.organization.createTeam({
			name: "Team A",
			organizationId: firstOrg.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const firstTeamId = firstTeam.data!.id;

		// Second org with its OWN team so the invitation passes the create-side check.
		await client.signUp.email({
			email: OTHER_USER_EMAIL,
			password: PASSWORD,
			name: "User B",
		});
		const { headers: secondUserHeaders } = await signInWithUser(
			OTHER_USER_EMAIL,
			PASSWORD,
		);
		const otherOrg = await client.organization.create({
			name: "Org B",
			slug: "org-b",
			fetchOptions: {
				headers: secondUserHeaders,
				onSuccess: cookieSetter(secondUserHeaders),
			},
		});
		const otherTeam = await client.organization.createTeam({
			name: "Team B",
			organizationId: otherOrg.data!.id,
			fetchOptions: { headers: secondUserHeaders },
		});

		const invite = await client.organization.inviteMember({
			organizationId: otherOrg.data!.id,
			email: INVITEE_EMAIL,
			role: "member",
			teamId: otherTeam.data!.id,
			fetchOptions: { headers: secondUserHeaders },
		});
		const invitationId = String(invite.data!.id);

		// Update the persisted invitation directly in the database to point at
		// the first org's team, standing in for a stale or moved team that the
		// create-side check did not cover.
		await db.update({
			model: "invitation",
			where: [{ field: "id", value: invitationId }],
			update: { teamId: firstTeamId },
		});

		// The invited recipient accepts.
		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: inviteeHeaders },
		});

		expect(accept.error?.code).toBe("TEAM_NOT_FOUND");

		// No teamMember row may exist against the first org's team.
		const firstTeamMembers = await db.findMany({
			model: "teamMember",
			where: [{ field: "teamId", value: firstTeamId }],
		});
		expect(firstTeamMembers.length).toBe(0);
	});

	it("uses the accepted invitation team ids if they change after the initial read", async () => {
		const PASSWORD = "test-password-123";
		const INVITEE_EMAIL = "accepted-row-invitee@example.com";
		let db: Awaited<ReturnType<typeof getTestInstance>>["db"];
		let replacementTeamId = "";

		const instance = await getTestInstance(
			{
				databaseHooks: {
					user: {
						create: {
							before: async (user) => ({
								data: { ...user, emailVerified: true },
							}),
						},
					},
				},
				plugins: [
					organization({
						teams: { enabled: true },
						async sendInvitationEmail() {},
						organizationHooks: {
							beforeAcceptInvitation: async ({ invitation }) => {
								await db.update({
									model: "invitation",
									where: [{ field: "id", value: invitation.id }],
									update: { teamId: replacementTeamId },
								});
							},
						},
					}),
				],
			},
			{
				clientOptions: {
					plugins: [organizationClient({ teams: { enabled: true } })],
				},
			},
		);
		db = instance.db;
		const { client, signInWithTestUser, signInWithUser, cookieSetter } =
			instance;

		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const staleTeam = await client.organization.createTeam({
			name: "Stale Team",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const currentTeam = await client.organization.createTeam({
			name: "Current Team",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		replacementTeamId = currentTeam.data!.id;

		const invite = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: INVITEE_EMAIL,
			role: "member",
			teamId: staleTeam.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const invitationId = String(invite.data!.id);

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders, res: inviteeRes } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);

		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: inviteeHeaders },
		});

		expect(accept.error).toBeNull();
		expect(accept.data?.invitation.teamId).toBe(currentTeam.data!.id);

		const teamMembers = await db.findMany<{ teamId: string }>({
			model: "teamMember",
			where: [{ field: "userId", value: inviteeRes.user.id }],
		});
		expect(teamMembers.map((m) => m.teamId)).toEqual([currentTeam.data!.id]);
	});

	it("keeps the invitation pending when a referenced team no longer exists", async () => {
		const { client, signInWithTestUser, signInWithUser, cookieSetter, db } =
			await setup();

		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const invitedTeam = await client.organization.createTeam({
			name: "Team A",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		await client.organization.createTeam({
			name: "Team B",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});

		const invite = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: INVITEE_EMAIL,
			role: "member",
			teamId: invitedTeam.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const invitationId = String(invite.data!.id);

		await db.delete({
			model: "team",
			where: [{ field: "id", value: invitedTeam.data!.id }],
		});

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: inviteeHeaders },
		});

		expect(accept.error?.code).toBe("TEAM_NOT_FOUND");

		const invitationAfter = await db.findOne<{ status: string }>({
			model: "invitation",
			where: [{ field: "id", value: invitationId }],
		});
		expect(invitationAfter?.status).toBe("pending");
	});

	it("clears the removed team from a pending invitation so it degrades to an organization-level invitation", async () => {
		const { client, signInWithTestUser, signInWithUser, cookieSetter, db } =
			await setup();

		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const invitedTeam = await client.organization.createTeam({
			name: "Team A",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		await client.organization.createTeam({
			name: "Team B",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});

		const invite = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: INVITEE_EMAIL,
			role: "member",
			teamId: invitedTeam.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const invitationId = String(invite.data!.id);

		const removed = await client.organization.removeTeam({
			teamId: invitedTeam.data!.id,
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		expect(removed.error).toBeNull();

		const invitationAfter = await db.findOne<{
			status: string;
			teamId: string | null;
		}>({
			model: "invitation",
			where: [{ field: "id", value: invitationId }],
		});
		expect(invitationAfter?.status).toBe("pending");
		expect(invitationAfter?.teamId ?? null).toBeNull();

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders, res: inviteeRes } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: inviteeHeaders },
		});

		expect(accept.error).toBeNull();
		expect(accept.data?.member).toBeDefined();

		const teamMembers = await db.findMany({
			model: "teamMember",
			where: [{ field: "userId", value: inviteeRes.user.id }],
		});
		expect(teamMembers.length).toBe(0);
	});

	it("keeps the remaining teams on a multi-team invitation when one team is removed", async () => {
		const { client, signInWithTestUser, signInWithUser, cookieSetter, db } =
			await setup();

		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const teamA = await client.organization.createTeam({
			name: "Team A",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const teamB = await client.organization.createTeam({
			name: "Team B",
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});

		const invite = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: INVITEE_EMAIL,
			role: "member",
			teamId: [teamA.data!.id, teamB.data!.id],
			fetchOptions: { headers: ownerHeaders },
		});
		const invitationId = String(invite.data!.id);

		const removed = await client.organization.removeTeam({
			teamId: teamA.data!.id,
			organizationId: org.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		expect(removed.error).toBeNull();

		const invitationAfter = await db.findOne<{
			status: string;
			teamId: string | null;
		}>({
			model: "invitation",
			where: [{ field: "id", value: invitationId }],
		});
		expect(invitationAfter?.status).toBe("pending");
		expect(invitationAfter?.teamId).toBe(teamB.data!.id);

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders, res: inviteeRes } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const accept = await client.organization.acceptInvitation({
			invitationId,
			fetchOptions: { headers: inviteeHeaders },
		});

		expect(accept.error).toBeNull();

		const teamMembers = await db.findMany<{ teamId: string }>({
			model: "teamMember",
			where: [{ field: "userId", value: inviteeRes.user.id }],
		});
		expect(teamMembers.map((m) => m.teamId)).toEqual([teamB.data!.id]);
	});

	it("does not list another organization's team members from a mismatched teamMember row", async () => {
		const { client, signInWithTestUser, signInWithUser, cookieSetter, db } =
			await setup();

		// First org + team.
		const { headers: ownerHeaders } = await signInWithTestUser();
		const firstOrg = await client.organization.create({
			name: "Org A",
			slug: "org-a",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const firstTeam = await client.organization.createTeam({
			name: "Team A",
			organizationId: firstOrg.data!.id,
			fetchOptions: { headers: ownerHeaders },
		});
		const firstTeamId = firstTeam.data!.id;

		// The second user is NOT a member of the first organization.
		await client.signUp.email({
			email: OTHER_USER_EMAIL,
			password: PASSWORD,
			name: "User B",
		});
		const { headers: secondUserHeaders, res: secondUserRes } =
			await signInWithUser(OTHER_USER_EMAIL, PASSWORD);

		// Insert a teamMember row directly in the database tying the second user
		// to the first org's team, standing in for a stale or mismatched row.
		await db.create({
			model: "teamMember",
			data: {
				teamId: firstTeamId,
				userId: secondUserRes.user.id,
				createdAt: new Date(),
			},
		});

		const list = await client.organization.listTeamMembers({
			query: { teamId: firstTeamId },
			fetchOptions: { headers: secondUserHeaders },
		});

		expect(list.data).toBeNull();
		expect(list.error?.code).toBe("USER_IS_NOT_A_MEMBER_OF_THE_TEAM");
	});
});

describe("invitation roles written with spaces after the comma", async () => {
	const INVITEE_EMAIL = "spaced-roles@example.com";
	const ADMIN_EMAIL = "org-admin@example.com";
	const PASSWORD = "test-password-123";

	async function setup() {
		const helpers = await getTestInstance(
			{
				databaseHooks: {
					user: {
						create: {
							before: async (user) => ({
								data: { ...user, emailVerified: true },
							}),
						},
					},
				},
				plugins: [organization({ async sendInvitationEmail() {} })],
			},
			{ clientOptions: { plugins: [organizationClient()] } },
		);
		const { client, signInWithTestUser, cookieSetter } = helpers;
		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Spaced",
			slug: "spaced",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		return { ...helpers, ownerHeaders, orgId: org.data!.id };
	}

	it("grants every role in the list once the invitation is accepted", async () => {
		const { client, auth, ownerHeaders, orgId, signInWithUser } = await setup();

		const invite = await auth.api.createInvitation({
			body: {
				organizationId: orgId,
				email: INVITEE_EMAIL,
				role: "member, admin" as "member",
			},
			headers: ownerHeaders,
		});
		expect(invite.role).toBe("member,admin");

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const accepted = await auth.api.acceptInvitation({
			body: { invitationId: invite.id },
			headers: inviteeHeaders,
		});
		expect(accepted?.member.role).toBe("member,admin");

		const canInvite = await auth.api.hasPermission({
			body: {
				organizationId: orgId,
				permissions: { invitation: ["create"] },
			},
			headers: inviteeHeaders,
		});
		expect(canInvite.success).toBe(true);
	});

	it("does not let a non-owner invite with the owner role", async () => {
		const { client, auth, ownerHeaders, orgId, signInWithUser } = await setup();

		await client.signUp.email({
			email: ADMIN_EMAIL,
			password: PASSWORD,
			name: "Org Admin",
		});
		const { headers: adminHeaders, res } = await signInWithUser(
			ADMIN_EMAIL,
			PASSWORD,
		);
		await auth.api.addMember({
			body: { organizationId: orgId, userId: res.user.id, role: "admin" },
			headers: ownerHeaders,
		});

		const invite = await client.organization.inviteMember({
			organizationId: orgId,
			email: INVITEE_EMAIL,
			role: "member, owner" as "member",
			fetchOptions: { headers: adminHeaders },
		});
		expect(invite.data).toBeNull();
		expect(invite.error?.code).toBe(
			"YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE",
		);
	});

	it("rejects a padded creator role from a non-creator", async () => {
		const { client, auth, ownerHeaders, orgId, signInWithUser } = await setup();

		await client.signUp.email({
			email: ADMIN_EMAIL,
			password: PASSWORD,
			name: "Org Admin",
		});
		const { headers: adminHeaders, res } = await signInWithUser(
			ADMIN_EMAIL,
			PASSWORD,
		);
		await auth.api.addMember({
			body: { organizationId: orgId, userId: res.user.id, role: "admin" },
			headers: ownerHeaders,
		});

		// Before the fix this passed the creator-role guard because the raw
		// string was split without trimming (" owner" !== "owner"), and the
		// invited member later matched the trimmed owner checks.
		await expect(
			auth.api.createInvitation({
				body: {
					organizationId: orgId,
					email: INVITEE_EMAIL,
					role: "admin, owner" as "admin",
				},
				headers: adminHeaders,
			}),
		).rejects.toMatchObject({
			body: { code: "YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE" },
		});
		await expect(
			auth.api.createInvitation({
				body: {
					organizationId: orgId,
					email: INVITEE_EMAIL,
					role: ["admin", " owner " as "owner"],
				},
				headers: adminHeaders,
			}),
		).rejects.toMatchObject({
			body: { code: "YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE" },
		});
	});

	it("rejects an invitation whose role list is empty after trimming", async () => {
		const { auth, ownerHeaders, orgId } = await setup();

		await expect(
			auth.api.createInvitation({
				body: {
					organizationId: orgId,
					email: INVITEE_EMAIL,
					role: " , " as "member",
				},
				headers: ownerHeaders,
			}),
		).rejects.toMatchObject({
			status: "BAD_REQUEST",
			body: { code: "ROLE_NOT_FOUND" },
		});
	});

	it("normalizes a padded role that was stored on an invitation before accepting it", async () => {
		const { client, auth, ownerHeaders, orgId, signInWithUser } = await setup();

		const invite = await auth.api.createInvitation({
			body: { organizationId: orgId, email: INVITEE_EMAIL, role: "member" },
			headers: ownerHeaders,
		});
		// Stand in for an invitation persisted before roles were trimmed on
		// create.
		const ctx = await auth.$context;
		await ctx.adapter.update({
			model: "invitation",
			where: [{ field: "id", value: invite.id }],
			update: { role: "member, admin" },
		});

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const accepted = await auth.api.acceptInvitation({
			body: { invitationId: invite.id },
			headers: inviteeHeaders,
		});
		expect(accepted?.member.role).toBe("member,admin");
	});

	it("evaluates a padded role already stored on a member consistently", async () => {
		const { client, auth, ownerHeaders, orgId, signInWithUser } = await setup();

		await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: memberHeaders, res } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const added = await auth.api.addMember({
			body: { organizationId: orgId, userId: res.user.id, role: "member" },
			headers: ownerHeaders,
		});
		// Stand in for a member row persisted with a padded role.
		const ctx = await auth.$context;
		await ctx.adapter.update({
			model: "member",
			where: [{ field: "id", value: added!.id }],
			update: { role: "member, admin" },
		});

		// Permission checks honor the trimmed role...
		const canInvite = await auth.api.hasPermission({
			body: {
				organizationId: orgId,
				permissions: { invitation: ["create"] },
			},
			headers: memberHeaders,
		});
		expect(canInvite.success).toBe(true);

		// ...and the creator-role guard does not treat a padded non-owner as
		// an owner, nor let them hand out the owner role.
		await expect(
			auth.api.createInvitation({
				body: {
					organizationId: orgId,
					email: "someone-else@example.com",
					role: "owner",
				},
				headers: memberHeaders,
			}),
		).rejects.toMatchObject({
			body: { code: "YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE" },
		});
	});
});

/**
 * Pending invitation ids act as invitation links, so they are only visible to
 * members allowed to manage invitations.
 */
describe("pending invitation visibility", async () => {
	const TARGET_EMAIL = "future-admin@target.example";

	async function setup() {
		const helpers = await getTestInstance(
			{ plugins: [organization()] },
			{ clientOptions: { plugins: [organizationClient()] } },
		);
		const { client, auth, signInWithTestUser, signInWithUser, cookieSetter } =
			helpers;
		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Acme",
			slug: "acme-visibility",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const orgId = org.data!.id;

		// A plain member of the organization.
		await client.signUp.email({
			email: "plain-member@acme.example",
			password: "member-password-123",
			name: "plain member",
		});
		const { headers: memberHeaders, res: memberRes } = await signInWithUser(
			"plain-member@acme.example",
			"member-password-123",
		);
		await auth.api.addMember({
			body: {
				userId: memberRes.user.id,
				organizationId: orgId,
				role: "member",
			},
			headers: ownerHeaders,
		});
		await client.organization.setActive({
			organizationId: orgId,
			fetchOptions: {
				headers: memberHeaders,
				onSuccess: cookieSetter(memberHeaders),
			},
		});

		// The owner invites someone who has no account yet as an admin.
		const invite = await client.organization.inviteMember({
			organizationId: orgId,
			email: TARGET_EMAIL,
			role: "admin",
			fetchOptions: { headers: ownerHeaders },
		});
		expect(invite.error).toBeNull();

		return {
			...helpers,
			orgId,
			ownerHeaders,
			memberHeaders,
			invitationId: String(invite.data!.id),
		};
	}

	it("does not expose pending invitations to a plain member through getFullOrganization", async () => {
		const { client, memberHeaders, orgId } = await setup();
		const full = await client.organization.getFullOrganization({
			query: { organizationId: orgId },
			fetchOptions: { headers: memberHeaders },
		});
		expect(full.error).toBeNull();
		expect(full.data?.invitations).toEqual([]);
	});

	it("does not list pending invitations for a plain member", async () => {
		const { client, memberHeaders, orgId } = await setup();
		const list = await client.organization.listInvitations({
			query: { organizationId: orgId },
			fetchOptions: { headers: memberHeaders },
		});
		expect(list.error?.status).toBe(403);
		expect(list.data).toBeNull();
	});

	it("still exposes pending invitations to members who can manage them", async () => {
		const { client, ownerHeaders, orgId, invitationId } = await setup();
		const full = await client.organization.getFullOrganization({
			query: { organizationId: orgId },
			fetchOptions: { headers: ownerHeaders },
		});
		expect(full.data?.invitations.map((i) => i.id)).toEqual([invitationId]);
		const list = await client.organization.listInvitations({
			query: { organizationId: orgId },
			fetchOptions: { headers: ownerHeaders },
		});
		expect(list.data?.map((i) => i.id)).toEqual([invitationId]);
	});

	it("hides pending invitations from a role that can cancel but not create them", async () => {
		const ac = createAccessControl(defaultStatements);
		const { auth, signInWithTestUser, signInWithUser } = await getTestInstance({
			plugins: [
				organization({
					ac,
					roles: {
						owner: ac.newRole(ownerAc.statements),
						admin: ac.newRole(adminAc.statements),
						member: ac.newRole(memberAc.statements),
						moderator: ac.newRole({
							...memberAc.statements,
							invitation: ["cancel"],
						}),
					},
				}),
			],
		});
		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: {
				name: "Acme",
				slug: "acme-moderator",
			},
			headers: ownerHeaders,
		});
		const { user } = await auth.api.signUpEmail({
			body: {
				email: "moderator@acme.example",
				password: "moderator-password-123",
				name: "moderator",
			},
		});
		await auth.api.addMember({
			body: {
				userId: user.id,
				organizationId: org!.id,
				role: "moderator",
			},
		});
		await auth.api.createInvitation({
			body: {
				organizationId: org!.id,
				email: TARGET_EMAIL,
				role: "admin",
			},
			headers: ownerHeaders,
		});
		const { headers } = await signInWithUser(
			"moderator@acme.example",
			"moderator-password-123",
		);

		await expect(
			auth.api.listInvitations({
				query: {
					organizationId: org!.id,
				},
				headers,
			}),
		).rejects.toMatchObject({
			statusCode: 403,
		});
		const full = await auth.api.getFullOrganization({
			query: {
				organizationId: org!.id,
			},
			headers,
		});
		expect(full?.invitations).toEqual([]);
	});
});

describe("creator-role invitations are limited to the creator role", async () => {
	const OWNER_INVITEE = "next-owner@acme.example";
	const MEMBER_INVITEE = "next-member@acme.example";

	async function setup() {
		const helpers = await getTestInstance(
			{ plugins: [organization({ async sendInvitationEmail() {} })] },
			{ clientOptions: { plugins: [organizationClient()] } },
		);
		const { client, auth, signInWithTestUser, signInWithUser } = helpers;
		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Acme",
			slug: "acme-creator-invitations",
			fetchOptions: { headers: ownerHeaders },
		});
		const orgId = org.data!.id;

		await client.signUp.email({
			email: "org-admin@acme.example",
			password: "admin-password-123",
			name: "org admin",
		});
		const { headers: adminHeaders, res: adminRes } = await signInWithUser(
			"org-admin@acme.example",
			"admin-password-123",
		);
		await auth.api.addMember({
			body: {
				userId: adminRes.user.id,
				organizationId: orgId,
				role: "admin",
			},
		});

		const ownerInvite = await client.organization.inviteMember({
			organizationId: orgId,
			email: OWNER_INVITEE,
			role: ["admin", "owner"],
			fetchOptions: { headers: ownerHeaders },
		});
		const memberInvite = await client.organization.inviteMember({
			organizationId: orgId,
			email: MEMBER_INVITEE,
			role: "member",
			fetchOptions: { headers: ownerHeaders },
		});

		return {
			...helpers,
			orgId,
			ownerHeaders,
			adminHeaders,
			ownerInvitationId: ownerInvite.data!.id,
			memberInvitationId: memberInvite.data!.id,
		};
	}

	it("hides creator-role invitations from members without the creator role", async () => {
		const { client, orgId, adminHeaders, memberInvitationId } = await setup();
		const list = await client.organization.listInvitations({
			query: { organizationId: orgId },
			fetchOptions: { headers: adminHeaders },
		});
		expect(list.data?.map((i) => i.id)).toEqual([memberInvitationId]);

		const full = await client.organization.getFullOrganization({
			query: { organizationId: orgId },
			fetchOptions: { headers: adminHeaders },
		});
		expect(full.data?.invitations.map((i) => i.id)).toEqual([
			memberInvitationId,
		]);
	});

	it("shows creator-role invitations to the creator role", async () => {
		const {
			client,
			orgId,
			ownerHeaders,
			ownerInvitationId,
			memberInvitationId,
		} = await setup();
		const list = await client.organization.listInvitations({
			query: { organizationId: orgId },
			fetchOptions: { headers: ownerHeaders },
		});
		expect(list.data?.map((i) => i.id).sort()).toEqual(
			[ownerInvitationId, memberInvitationId].sort(),
		);

		const full = await client.organization.getFullOrganization({
			query: { organizationId: orgId },
			fetchOptions: { headers: ownerHeaders },
		});
		expect(full.data?.invitations.map((i) => i.id).sort()).toEqual(
			[ownerInvitationId, memberInvitationId].sort(),
		);
	});

	it("refuses to resend a creator-role invitation for a member without the creator role", async () => {
		const { client, orgId, adminHeaders } = await setup();
		const resend = await client.organization.inviteMember({
			organizationId: orgId,
			email: OWNER_INVITEE,
			role: "member",
			resend: true,
			fetchOptions: { headers: adminHeaders },
		});
		expect(resend.data).toBeNull();
		expect(resend.error?.code).toBe(
			"YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE",
		);
	});

	it("still resends other invitations and lets the creator role resend its own", async () => {
		const {
			client,
			orgId,
			ownerHeaders,
			adminHeaders,
			ownerInvitationId,
			memberInvitationId,
		} = await setup();
		const byAdmin = await client.organization.inviteMember({
			organizationId: orgId,
			email: MEMBER_INVITEE,
			role: "member",
			resend: true,
			fetchOptions: { headers: adminHeaders },
		});
		expect(byAdmin.data?.id).toBe(memberInvitationId);

		const byOwner = await client.organization.inviteMember({
			organizationId: orgId,
			email: OWNER_INVITEE,
			role: "owner",
			resend: true,
			fetchOptions: { headers: ownerHeaders },
		});
		expect(byOwner.data?.id).toBe(ownerInvitationId);
	});
});

describe("invitation ids", () => {
	async function createInvitation(authOptions: Partial<EntroAuthOptions>) {
		const { auth, signInWithTestUser } = await getTestInstance({
			...authOptions,
			plugins: [organization()],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: {
				name: "Acme",
				slug: "acme",
			},
			headers,
		});
		const context = await auth.$context;
		const create = vi.spyOn(context.adapter, "create");
		const invitation = await auth.api.createInvitation({
			body: {
				organizationId: org!.id,
				email: "invitee@example.com",
				role: "member",
			},
			headers,
		});
		const insert = create.mock.calls.find(
			([args]) => args.model === "invitation",
		);
		create.mockRestore();
		return {
			invitation,
			insert: insert?.[0],
		};
	}

	it("generates a random 32-character id when database id generation is not configured", async () => {
		const { invitation, insert } = await createInvitation({});

		expect(insert?.data.id).toMatch(/^[A-Za-z0-9]{32}$/);
		expect(insert?.forceAllowId).toBe(true);
		expect(invitation.id).toBe(insert?.data.id);
	});

	it("leaves the id to the database when database id generation is configured", async () => {
		const { invitation, insert } = await createInvitation({
			advanced: {
				database: {
					generateId: "uuid",
				},
			},
		});

		expect(insert?.data).not.toHaveProperty("id");
		expect(invitation.id).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
		);
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/10509
 */
describe("get invitation", async () => {
	const { client, signInWithTestUser } = await getTestInstance(
		{ plugins: [organization()] },
		{ clientOptions: { plugins: [organizationClient()] } },
	);

	it("returns the INVITATION_NOT_FOUND code for a missing invitation", async () => {
		const { headers } = await signInWithTestUser();

		const result = await client.organization.getInvitation({
			query: { id: "missing-invitation-id" },
			fetchOptions: { headers },
		});

		expect(result.error).toMatchObject({
			status: 400,
			code: "INVITATION_NOT_FOUND",
		});
	});
});

describe("an invitation that ran out", async () => {
	const { auth, client, signInWithTestUser } = await getTestInstance(
		{ plugins: [organization()] },
		{ clientOptions: { plugins: [organizationClient()] } },
	);

	it("reads as expired in the organization's list, leaves the invited person's, and stays pending where it is stored", async () => {
		const { headers } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Late",
			slug: "late-invitations",
			fetchOptions: { headers },
		});
		const organizationId = org.data!.id;
		for (const email of ["late@example.com", "soon@example.com"]) {
			const invited = await client.organization.inviteMember({
				organizationId,
				email,
				role: "member",
				fetchOptions: { headers },
			});
			expect(invited.error).toBeNull();
		}
		const { adapter } = await auth.$context;
		const late = [{ field: "email", value: "late@example.com" }];
		await adapter.update({
			model: "invitation",
			where: late,
			update: { expiresAt: new Date(Date.now() - 1000) },
		});

		const list = await client.organization.listInvitations({
			query: { organizationId },
			fetchOptions: { headers },
		});
		expect(
			Object.fromEntries(list.data!.map((inv) => [inv.email, inv.status])),
		).toEqual({
			"late@example.com": "expired",
			"soon@example.com": "pending",
		});

		// The same word wherever the organization's invitations are read.
		expect(list.data!.filter((inv) => inv.status === "expired")).toHaveLength(
			1,
		);
		const full = await client.organization.getFullOrganization({
			query: { organizationId },
			fetchOptions: { headers },
		});
		expect(
			full.data!.invitations.filter((inv) => inv.status === "expired"),
		).toHaveLength(1);

		expect(
			await auth.api.listUserInvitations({
				query: { email: "late@example.com" },
			}),
		).toEqual([]);
		expect(
			await auth.api.listUserInvitations({
				query: { email: "soon@example.com" },
			}),
		).toMatchObject([{ email: "soon@example.com", status: "pending" }]);

		// Nothing was swept: the row is as it was.
		expect(
			await adapter.findOne({ model: "invitation", where: late }),
		).toMatchObject({ status: "pending" });
	});
});

/**
 * With no background handler the send is awaited, so the request knows it
 * failed. It used to log the error and answer as if the email had left.
 */
describe("an invitation whose email cannot be sent", async () => {
	let mailIsDown = false;
	const afterCreateInvitation = vi.fn();
	const { auth, client, signInWithTestUser } = await getTestInstance(
		{
			plugins: [
				organization({
					cancelPendingInvitationsOnReInvite: true,
					async sendInvitationEmail() {
						if (mailIsDown) throw new Error("the mail provider is down");
					},
					organizationHooks: { afterCreateInvitation },
				}),
			],
		},
		{ clientOptions: { plugins: [organizationClient()] } },
	);
	const { headers } = await signInWithTestUser();
	const org = await client.organization.create({
		name: "Unsent",
		slug: "unsent",
		fetchOptions: { headers },
	});
	const organizationId = org.data!.id;
	const stored = async (email: string) =>
		(await auth.$context).adapter.findMany<{
			id: string;
			status: string;
			expiresAt: Date;
		}>({ model: "invitation", where: [{ field: "email", value: email }] });
	const invite = (email: string, resend?: boolean) =>
		client.organization.inviteMember({
			organizationId,
			email,
			role: "member",
			resend,
			fetchOptions: { headers },
		});

	it("fails the request and stores nothing", async () => {
		mailIsDown = true;
		const { data, error } = await invite("unsent@example.com");
		mailIsDown = false;

		expect(data).toBeNull();
		expect(error).toMatchObject({
			status: 500,
			code: "INVITATION_EMAIL_NOT_SENT",
		});
		expect(await stored("unsent@example.com")).toEqual([]);
		expect(afterCreateInvitation).not.toHaveBeenCalled();
	});

	it("leaves an invitation that was there before as it was, on a resend and on a re-invite", async () => {
		const first = await invite("standing@example.com");
		expect(first.error).toBeNull();
		const [before] = await stored("standing@example.com");

		mailIsDown = true;
		const resent = await invite("standing@example.com", true);
		const reinvited = await invite("standing@example.com");
		mailIsDown = false;

		expect(resent.error?.code).toBe("INVITATION_EMAIL_NOT_SENT");
		expect(reinvited.error?.code).toBe("INVITATION_EMAIL_NOT_SENT");
		const after = await stored("standing@example.com");
		expect(after).toHaveLength(1);
		expect(after[0]).toMatchObject({ id: before!.id, status: "pending" });
		expect(new Date(after[0]!.expiresAt).getTime()).toBe(
			new Date(before!.expiresAt).getTime(),
		);
	});
});

describe("an invitation sent in the background", async () => {
	const failures: unknown[] = [];
	const { auth, client, signInWithTestUser } = await getTestInstance(
		{
			advanced: {
				backgroundTasks: {
					handler: (task) => {
						void task.catch((error: unknown) => failures.push(error));
					},
				},
			},
			plugins: [
				organization({
					async sendInvitationEmail() {
						throw new Error("the mail provider is down");
					},
				}),
			],
		},
		{ clientOptions: { plugins: [organizationClient()] } },
	);

	it("is answered before the send ends, so it is stored whatever the send does", async () => {
		const { headers } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Background",
			slug: "background",
			fetchOptions: { headers },
		});
		const { error } = await client.organization.inviteMember({
			organizationId: org.data!.id,
			email: "later@example.com",
			role: "member",
			fetchOptions: { headers },
		});
		expect(error).toBeNull();
		expect(
			await (
				await auth.$context
			).adapter.count({
				model: "invitation",
				where: [{ field: "email", value: "later@example.com" }],
			}),
		).toBe(1);
	});
});

describe("membership limits on invitation acceptance", async () => {
	const INVITEE_EMAIL = "limit-invitee@example.com";
	const OTHER_EMAIL = "limit-other@example.com";
	const PASSWORD = "test-password-123";

	async function setup(
		orgOptions: Omit<OrganizationOptions, "sendInvitationEmail"> = {},
	) {
		const hooks: { beforeAccept?: () => Promise<void> } = {};
		const helpers = await getTestInstance(
			{
				databaseHooks: {
					user: {
						create: {
							before: async (user) => ({
								data: { ...user, emailVerified: true },
							}),
						},
					},
				},
				plugins: [
					organization({
						...orgOptions,
						async sendInvitationEmail() {},
						organizationHooks: {
							beforeAcceptInvitation: async () => {
								await hooks.beforeAccept?.();
							},
						},
					}),
				],
			},
			{
				clientOptions: {
					plugins: [
						organizationClient({
							teams: { enabled: orgOptions.teams?.enabled === true },
						}),
					],
				},
			},
		);
		const { client, auth, signInWithTestUser, signInWithUser, cookieSetter } =
			helpers;
		const { headers: ownerHeaders } = await signInWithTestUser();
		const org = await client.organization.create({
			name: "Limited",
			slug: "limited",
			fetchOptions: {
				headers: ownerHeaders,
				onSuccess: cookieSetter(ownerHeaders),
			},
		});
		const orgId = org.data!.id;
		const invite = await auth.api.createInvitation({
			body: { organizationId: orgId, email: INVITEE_EMAIL, role: "member" },
			headers: ownerHeaders,
		});
		const invitee = await client.signUp.email({
			email: INVITEE_EMAIL,
			password: PASSWORD,
			name: "Invitee",
		});
		const { headers: inviteeHeaders } = await signInWithUser(
			INVITEE_EMAIL,
			PASSWORD,
		);
		const ctx = await auth.$context;
		const findInvitation = () =>
			ctx.adapter.findOne<{ status: string }>({
				model: "invitation",
				where: [{ field: "id", value: invite.id }],
			});
		const membershipsOf = (userId: string) =>
			ctx.adapter.findMany<{ id: string }>({
				model: "member",
				where: [
					{ field: "userId", value: userId },
					{ field: "organizationId", value: orgId },
				],
			});
		return {
			...helpers,
			ctx,
			hooks,
			ownerHeaders,
			orgId,
			invite,
			inviteeId: invitee.data!.user.id,
			inviteeHeaders,
			findInvitation,
			membershipsOf,
		};
	}

	it("refuses an acceptance when the membership limit is zero", async () => {
		const {
			auth,
			invite,
			inviteeId,
			inviteeHeaders,
			findInvitation,
			membershipsOf,
		} = await setup({ membershipLimit: 0 });

		const accept = auth.api.acceptInvitation({
			body: { invitationId: invite.id },
			headers: inviteeHeaders,
		});
		await expect(accept).rejects.toMatchObject({
			body: { code: "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED" },
		});
		expect((await findInvitation())?.status).toBe("pending");
		expect(await membershipsOf(inviteeId)).toHaveLength(0);
	});

	it("refuses addMember when the membership limit is zero", async () => {
		const { auth, orgId, inviteeId, membershipsOf } = await setup({
			membershipLimit: 0,
		});

		const add = auth.api.addMember({
			body: { userId: inviteeId, organizationId: orgId, role: "member" },
		});
		await expect(add).rejects.toMatchObject({
			body: { code: "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED" },
		});
		expect(await membershipsOf(inviteeId)).toHaveLength(0);
	});

	it("refuses an acceptance when another member took the last place meanwhile", async () => {
		const {
			auth,
			client,
			hooks,
			orgId,
			invite,
			inviteeId,
			inviteeHeaders,
			findInvitation,
			membershipsOf,
		} = await setup({ membershipLimit: 2 });
		const other = await client.signUp.email({
			email: OTHER_EMAIL,
			password: PASSWORD,
			name: "Other",
		});
		const otherId = other.data!.user.id;
		// The owner and one free place: the other user takes it after the
		// acceptance has counted the members.
		hooks.beforeAccept = async () => {
			await auth.api.addMember({
				body: { userId: otherId, organizationId: orgId, role: "member" },
			});
		};

		const accept = auth.api.acceptInvitation({
			body: { invitationId: invite.id },
			headers: inviteeHeaders,
		});
		await expect(accept).rejects.toMatchObject({
			body: { code: "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED" },
		});
		expect((await findInvitation())?.status).toBe("pending");
		expect(await membershipsOf(inviteeId)).toHaveLength(0);
		expect(await membershipsOf(otherId)).toHaveLength(1);
	});

	it("refuses an acceptance from someone who is already a member", async () => {
		const {
			auth,
			orgId,
			invite,
			inviteeId,
			inviteeHeaders,
			findInvitation,
			membershipsOf,
		} = await setup();
		await auth.api.addMember({
			body: { userId: inviteeId, organizationId: orgId, role: "member" },
		});

		const accept = auth.api.acceptInvitation({
			body: { invitationId: invite.id },
			headers: inviteeHeaders,
		});
		await expect(accept).rejects.toMatchObject({
			body: { code: "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION" },
		});
		expect((await findInvitation())?.status).toBe("pending");
		expect(await membershipsOf(inviteeId)).toHaveLength(1);
	});

	it("keeps team rows it did not add when a failed acceptance is undone", async () => {
		const {
			auth,
			client,
			ctx,
			hooks,
			orgId,
			invite,
			inviteeId,
			inviteeHeaders,
			findInvitation,
			membershipsOf,
		} = await setup({ membershipLimit: 2, teams: { enabled: true } });
		const createTeam = (name: string) =>
			ctx.adapter.create<
				{ name: string; organizationId: string; createdAt: Date },
				{ id: string }
			>({
				model: "team",
				data: { name, organizationId: orgId, createdAt: new Date() },
			});
		const earlierTeam = await createTeam("Earlier team");
		const invitedTeam = await createTeam("Invited team");
		// A team row the invitee had before this acceptance.
		await ctx.adapter.create({
			model: "teamMember",
			data: {
				teamId: earlierTeam.id,
				userId: inviteeId,
				createdAt: new Date(),
			},
		});
		await ctx.adapter.update({
			model: "invitation",
			where: [{ field: "id", value: invite.id }],
			update: { teamId: `${earlierTeam.id},${invitedTeam.id}` },
		});
		const other = await client.signUp.email({
			email: OTHER_EMAIL,
			password: PASSWORD,
			name: "Other",
		});
		const otherId = other.data!.user.id;
		// The other user takes the last place after the acceptance has counted,
		// so it fails after the member and team rows were written.
		hooks.beforeAccept = async () => {
			await auth.api.addMember({
				body: { userId: otherId, organizationId: orgId, role: "member" },
			});
		};

		await expect(
			auth.api.acceptInvitation({
				body: { invitationId: invite.id },
				headers: inviteeHeaders,
			}),
		).rejects.toMatchObject({
			body: { code: "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED" },
		});

		const teamRows = await ctx.adapter.findMany<{ teamId: string }>({
			model: "teamMember",
			where: [{ field: "userId", value: inviteeId }],
		});
		expect(teamRows.map((row) => row.teamId)).toEqual([earlierTeam.id]);
		expect(await membershipsOf(inviteeId)).toHaveLength(0);
		expect((await findInvitation())?.status).toBe("pending");
	});

	it("selects the team of an invitation that repeats one team ID", async () => {
		const { auth, ctx, orgId, invite, inviteeHeaders } = await setup({
			teams: { enabled: true },
		});
		const team = await ctx.adapter.create<
			{ name: string; organizationId: string; createdAt: Date },
			{ id: string }
		>({
			model: "team",
			data: { name: "Only team", organizationId: orgId, createdAt: new Date() },
		});
		await ctx.adapter.update({
			model: "invitation",
			where: [{ field: "id", value: invite.id }],
			update: { teamId: `${team.id},${team.id}` },
		});

		await auth.api.acceptInvitation({
			body: { invitationId: invite.id },
			headers: inviteeHeaders,
		});
		const session = await auth.api.getSession({ headers: inviteeHeaders });
		expect(
			(session?.session as { activeTeamId?: string | null }).activeTeamId,
		).toBe(team.id);
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/13370
 */
describe("concurrent invitations for one address", () => {
	it("keeps one pending invitation and sends one email", async () => {
		const sendInvitationEmail = vi.fn(async () => {});
		let arrived = 0;
		let release!: () => void;
		const bothChecked = new Promise<void>((resolve) => {
			release = resolve;
		});
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				organization({
					sendInvitationEmail,
					organizationHooks: {
						// Runs after the duplicate check: both requests pass it
						// before either inserts.
						beforeCreateInvitation: async () => {
							arrived++;
							if (arrived === 2) release();
							await bothChecked;
						},
					},
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const org = await auth.api.createOrganization({
			body: { name: "Race", slug: "invite-race" },
			headers,
		});
		const invite = () =>
			auth.api.createInvitation({
				body: {
					organizationId: org!.id,
					email: "twice@example.com",
					role: "member",
				},
				headers,
			});

		const results = await Promise.allSettled([invite(), invite()]);

		expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
		const rejected = results.find((r) => r.status === "rejected");
		expect(rejected?.status === "rejected" && rejected.reason).toMatchObject({
			body: { code: "USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION" },
		});
		const ctx = await auth.$context;
		const pending = await ctx.adapter.findMany({
			model: "invitation",
			where: [
				{ field: "email", value: "twice@example.com" },
				{ field: "status", value: "pending" },
			],
		});
		expect(pending).toHaveLength(1);
		expect(sendInvitationEmail).toHaveBeenCalledOnce();
	});
});
