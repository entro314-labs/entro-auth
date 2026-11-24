import { organizationClient } from "@entro314labs/entro-auth/client/plugins";
import { organization } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { useCallback, useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { OrganizationMembers } from "@/registry/blocks/organization-members/organization-members";
import type {
	OrganizationMembersClient,
	OrganizationMembersData,
} from "../src";
import { loadOrganizationMembers, organizationMembersHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { alert, eventually, field, press, render, submit, type } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

/** The page an app writes: load, draw, load again after a change. */
function MembersPage({ client }: { client: OrganizationMembersClient }) {
	const [data, setData] = useState<OrganizationMembersData>({ members: [] });
	const reload = useCallback(() => {
		void loadOrganizationMembers(client, { invitations: true }).then(setData);
	}, [client]);
	useEffect(reload, [reload]);
	return (
		<OrganizationMembers
			{...data}
			{...organizationMembersHandlers(client, { onChange: reload })}
		/>
	);
}

describe("Iris UI OrganizationMembers on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("invites someone and cancels the invitation", async () => {
		const { client, auth } = await getTestInstance(
			{ plugins: [organization()] },
			{
				disableTestUser: true,
				clientOptions: { plugins: [organizationClient(), cookieJar()] },
			},
		);
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });
		await client.organization.create({
			name: "Analytical",
			slug: "analytical",
		});
		const pending = async () =>
			(await client.organization.listInvitations({ query: {} })).data?.filter(
				(invitation) => invitation.status === "pending",
			);

		const container = await render(<MembersPage client={client} />);
		await eventually(() => expect(container.textContent).toContain(ada.name));
		expect(container.textContent).toContain("You");

		const email = await field(container, 'input[name="email"]');
		await type(email, ada.email);
		await submit(email);
		// The owner is in already: the server's refusal is what the block shows.
		await eventually(() =>
			expect(alert(container)).toContain("already a member"),
		);
		expect(await pending()).toHaveLength(0);

		await type(email, "grace@example.com");
		await submit(email);
		await eventually(() =>
			expect(container.textContent).toContain("Pending invitations"),
		);
		expect((await pending())?.[0]?.email).toBe("grace@example.com");

		await press(container, "Cancel the invitation to grace@example.com");
		await eventually(() =>
			expect(container.textContent).not.toContain("Pending invitations"),
		);
		expect(await pending()).toHaveLength(0);
	});
});
