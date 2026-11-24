import { organizationClient } from "@entro314labs/entro-auth/client/plugins";
import { organization } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { cookieJar } from "./cookie-jar";
import type {
	OrganizationMembersClient,
	OrganizationMembersOptions,
} from "./organization-members";
import {
	loadOrganizationMembers,
	organizationMembersHandlers,
} from "./organization-members";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};
const grace = {
	name: "Grace Hopper",
	email: "grace@example.com",
	password: "correct horse battery",
};

/** Ada owns Analytical, signed in; Grace is a member of it. */
async function setup() {
	const { client, auth } = await getTestInstance(
		{ plugins: [organization()] },
		{
			disableTestUser: true,
			clientOptions: { plugins: [organizationClient(), cookieJar()] },
		},
	);
	await auth.api.signUpEmail({ body: ada });
	const second = await auth.api.signUpEmail({ body: grace });
	await client.signIn.email({ email: ada.email, password: ada.password });
	const created = await client.organization.create({
		name: "Analytical",
		slug: "analytical",
	});
	await auth.api.addMember({
		body: {
			userId: second.user.id,
			role: "member",
			organizationId: created.data!.id,
		},
	});
	const onChange = vi.fn();
	const options: OrganizationMembersOptions = {
		invitations: true,
		onChange,
		formatExpiry: () => "Expires soon",
	};
	return {
		client,
		onChange,
		handlers: organizationMembersHandlers(client, options),
		load: () => loadOrganizationMembers(client, options),
	};
}

describe("organization members", () => {
	it("lists the members of the active organization and marks the viewer", async () => {
		const { load } = await setup();
		const { members, invitations } = await load();
		expect(members.map(({ id: _, ...member }) => member)).toEqual([
			{ name: ada.name, email: ada.email, role: "owner", you: true },
			{ name: grace.name, email: grace.email, role: "member" },
		]);
		expect(invitations).toEqual([]);
	});

	it("invites an address, lists the invitation and cancels it", async () => {
		const { handlers, load, onChange } = await setup();
		await handlers.onInvite("charles@example.com", "admin");
		expect(onChange).toHaveBeenCalledTimes(1);
		const { invitations = [] } = await load();
		expect(invitations.map(({ id: _, ...invitation }) => invitation)).toEqual([
			{ email: "charles@example.com", role: "admin", detail: "Expires soon" },
		]);

		// Someone who is in already is refused, in the server's words.
		await expect(handlers.onInvite(grace.email, "member")).rejects.toThrow(
			"User is already a member of this organization",
		);

		await handlers.onCancelInvitation(invitations[0]!.id);
		expect((await load()).invitations).toEqual([]);
	});

	it("changes a member's role and removes a member", async () => {
		const { handlers, load } = await setup();
		const member = (await load()).members[1]!;

		await handlers.onChangeRole(member.id, "admin");
		expect((await load()).members[1]?.role).toBe("admin");

		await handlers.onRemove(member.id);
		expect((await load()).members.map(({ email }) => email)).toEqual([
			ada.email,
		]);
	});

	it("names the client plugin it is missing", async () => {
		const client = {} as OrganizationMembersClient;
		expect(() => organizationMembersHandlers(client)).toThrow(
			"Add organizationClient() to the auth client's plugins.",
		);
		await expect(loadOrganizationMembers(client)).rejects.toThrow(
			"Add organizationClient() to the auth client's plugins.",
		);
	});
});
