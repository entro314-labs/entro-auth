import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { organizationClient } from "./client";
import { organization } from "./organization";

/**
 * Deleting an account removes its memberships. Where it held the creator role
 * alone, the organization is left with nobody who can manage it, and the
 * routes that would refuse that (leave, remove, demote) are not the one used.
 */
describe("deleting the account of an organization's only owner", async () => {
	const mailed = vi.fn();
	const { auth, client, db, signInWithUser, cookieSetter } =
		await getTestInstance(
			{
				user: { deleteUser: { enabled: true } },
				plugins: [organization({ confirmSoleOwnerDeletion: true })],
			},
			{ clientOptions: { plugins: [organizationClient()] } },
		);

	const person = async (email: string) => {
		const password = "a-long-enough-password";
		await auth.api.signUpEmail({ body: { email, password, name: email } });
		const { headers } = await signInWithUser(email, password);
		return { headers, password, email };
	};
	const newOrganization = async (headers: Headers, slug: string) => {
		const { data } = await client.organization.create({
			name: slug,
			slug,
			fetchOptions: { headers, onSuccess: cookieSetter(headers) },
		});
		return data!;
	};
	const exists = async (email: string) =>
		(await db.findOne({
			model: "user",
			where: [{ field: "email", value: email }],
		})) !== null;

	it("refuses, names the organizations, and goes through once they are acknowledged", async () => {
		const owner = await person("sole-owner@example.com");
		const first = await newOrganization(owner.headers, "sole-first");
		const second = await newOrganization(owner.headers, "sole-second");

		const refused = await client.deleteUser({
			password: owner.password,
			fetchOptions: { headers: owner.headers },
		});
		expect(refused.error).toMatchObject({
			status: 409,
			code: "YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION",
		});
		expect(
			(refused.error as { organizations?: unknown }).organizations,
		).toEqual(
			expect.arrayContaining([
				{ id: first.id, name: "sole-first", slug: "sole-first" },
				{ id: second.id, name: "sole-second", slug: "sole-second" },
			]),
		);
		expect(await exists(owner.email)).toBe(true);

		// Acknowledging one of two is not acknowledging both.
		await client.organization.acknowledgeSoleOwnerDeletion({
			organizationIds: [first.id],
			fetchOptions: { headers: owner.headers },
		});
		const stillRefused = await client.deleteUser({
			password: owner.password,
			fetchOptions: { headers: owner.headers },
		});
		expect(
			(stillRefused.error as { organizations?: { id: string }[] })
				.organizations,
		).toEqual([{ id: second.id, name: "sole-second", slug: "sole-second" }]);

		const acknowledged = await client.organization.acknowledgeSoleOwnerDeletion(
			{
				organizationIds: [first.id, second.id],
				fetchOptions: { headers: owner.headers },
			},
		);
		expect(acknowledged.data?.organizations).toHaveLength(2);
		const deleted = await client.deleteUser({
			password: owner.password,
			fetchOptions: { headers: owner.headers },
		});
		expect(deleted.error).toBeNull();
		expect(await exists(owner.email)).toBe(false);
	});

	it("takes the acknowledgement from a session too old to count as fresh, as a deletion by password does", async () => {
		const owner = await person("old-session@example.com");
		const org = await newOrganization(owner.headers, "old-session");
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		try {
			// Two days on: past the default freshAge, inside the session's life.
			vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
			const acknowledged =
				await client.organization.acknowledgeSoleOwnerDeletion({
					organizationIds: [org.id],
					fetchOptions: { headers: owner.headers },
				});
			expect(acknowledged.error).toBeNull();
			const deleted = await client.deleteUser({
				password: owner.password,
				fetchOptions: { headers: owner.headers },
			});
			expect(deleted.error).toBeNull();
		} finally {
			vi.useRealTimers();
		}
		expect(await exists(owner.email)).toBe(false);
	});

	it("does not ask when somebody else holds the creator role too", async () => {
		const owner = await person("co-owner-a@example.com");
		const other = await person("co-owner-b@example.com");
		const org = await newOrganization(owner.headers, "shared-owners");
		const otherUser = await db.findOne<{ id: string }>({
			model: "user",
			where: [{ field: "email", value: other.email }],
		});
		await auth.api.addMember({
			body: {
				userId: otherUser!.id,
				organizationId: org.id,
				role: ["admin", "owner"],
			},
		});

		const deleted = await client.deleteUser({
			password: owner.password,
			fetchOptions: { headers: owner.headers },
		});
		expect(deleted.error).toBeNull();
		expect(await exists(owner.email)).toBe(false);
	});

	it("only stores organizations the person is the only owner of", async () => {
		const owner = await person("only-mine@example.com");
		const stranger = await person("stranger@example.com");
		const mine = await newOrganization(owner.headers, "only-mine");
		const theirs = await newOrganization(stranger.headers, "not-mine");

		const { data } = await client.organization.acknowledgeSoleOwnerDeletion({
			organizationIds: [mine.id, theirs.id, "no-such-organization"],
			fetchOptions: { headers: owner.headers },
		});
		expect(data?.organizations).toEqual([
			{ id: mine.id, name: "only-mine", slug: "only-mine" },
		]);
	});

	it("asks before the confirmation mail is sent, and again at the link if things changed", async () => {
		const linked = await getTestInstance(
			{
				user: {
					deleteUser: {
						enabled: true,
						async sendDeleteAccountVerification({ token }) {
							mailed(token);
						},
					},
				},
				plugins: [organization({ confirmSoleOwnerDeletion: true })],
			},
			{ clientOptions: { plugins: [organizationClient()] } },
		);
		const { headers } = await linked.signInWithTestUser();
		const create = async (slug: string) =>
			(
				await linked.client.organization.create({
					name: slug,
					slug,
					fetchOptions: { headers },
				})
			).data!;
		const first = await create("mail-first");

		const refused = await linked.client.deleteUser({
			fetchOptions: { headers },
		});
		expect(refused.error?.code).toBe(
			"YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION",
		);
		expect(mailed).not.toHaveBeenCalled();

		await linked.client.organization.acknowledgeSoleOwnerDeletion({
			organizationIds: [first.id],
			fetchOptions: { headers },
		});
		const sent = await linked.client.deleteUser({ fetchOptions: { headers } });
		expect(sent.data?.message).toBe("Verification email sent");
		const token: string = mailed.mock.calls[0]![0];

		// A new organization since the acknowledgement: the link does not
		// delete, and it answers here instead of redirecting anywhere.
		const second = await create("mail-second");
		const link = (callbackURL?: string) =>
			linked.auth.handler(
				new Request(
					`http://localhost:3000/api/auth/delete-user/callback?token=${token}${
						callbackURL ? `&callbackURL=${encodeURIComponent(callbackURL)}` : ""
					}`,
					{ headers },
				),
			);
		const held = await link("https://elsewhere.example/gone");
		expect(held.status).toBe(409);
		expect(held.headers.get("location")).toBeNull();
		expect(await held.json()).toMatchObject({
			code: "YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION",
			organizations: [{ id: second.id }],
		});

		await linked.client.organization.acknowledgeSoleOwnerDeletion({
			organizationIds: [first.id, second.id],
			fetchOptions: { headers },
		});
		const done = await link();
		expect(done.status).toBe(200);
		expect(await linked.db.findMany({ model: "user" })).toEqual([]);
	});
});

describe("without the option", async () => {
	const { client, db, signInWithTestUser, testUser } = await getTestInstance(
		{
			user: { deleteUser: { enabled: true } },
			plugins: [organization()],
		},
		{ clientOptions: { plugins: [organizationClient()] } },
	);

	it("an only owner's account is deleted as before", async () => {
		const { headers } = await signInWithTestUser();
		await client.organization.create({
			name: "as-before",
			slug: "as-before",
			fetchOptions: { headers },
		});
		const deleted = await client.deleteUser({
			password: testUser.password,
			fetchOptions: { headers },
		});
		expect(deleted.error).toBeNull();
		expect(await db.findMany({ model: "user" })).toEqual([]);
	});
});
