import { organizationClient } from "@entro314labs/entro-auth/client/plugins";
import { organization } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { cookieJar } from "./cookie-jar";
import { loadOrganizationMembers } from "./organization-members";
import type { OrganizationSwitcherClient } from "./organization-switcher";
import {
	loadOrganizations,
	organizationSwitcherHandlers,
} from "./organization-switcher";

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

/** Ada owns Analytical, alone, and Compilers, where Grace is a member too. */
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
	const analytical = await client.organization.create({
		name: "Analytical",
		slug: "analytical",
	});
	const compilers = await client.organization.create({
		name: "Compilers",
		slug: "compilers",
	});
	await auth.api.addMember({
		body: {
			userId: second.user.id,
			role: "member",
			organizationId: compilers.data!.id,
		},
	});
	return {
		client,
		analytical: analytical.data!.id,
		compilers: compilers.data!.id,
	};
}

describe("organization switcher", () => {
	it("lists the person's organizations and the one their session is in", async () => {
		const { client, analytical, compilers } = await setup();
		expect(await loadOrganizations(client)).toEqual({
			organizations: [
				{ id: analytical, name: "Analytical" },
				{ id: compilers, name: "Compilers" },
			],
			// The one created last became the active one.
			activeId: compilers,
		});
	});

	it("switches the organization the other calls act on", async () => {
		const { client, analytical, compilers } = await setup();
		const onChange = vi.fn();
		const { onSwitch } = organizationSwitcherHandlers(client, { onChange });
		const members = async () =>
			(await loadOrganizationMembers(client)).members.map(({ name }) => name);
		expect(await members()).toEqual([ada.name, grace.name]);

		await onSwitch(analytical);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect((await loadOrganizations(client)).activeId).toBe(analytical);
		expect(await members()).toEqual([ada.name]);

		await onSwitch(compilers);
		expect(await members()).toEqual([ada.name, grace.name]);
	});

	it("leaves every organization for the personal account", async () => {
		const { client } = await setup();
		await organizationSwitcherHandlers(client).onSwitch(null);
		expect((await loadOrganizations(client)).activeId).toBeNull();
	});

	it("throws the server's refusal, and reloads: the session was taken out of its organization", async () => {
		const { client } = await setup();
		const onChange = vi.fn();
		const { onSwitch } = organizationSwitcherHandlers(client, { onChange });
		await expect(onSwitch("no-such-organization")).rejects.toThrow(
			"not a member of the organization",
		);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect((await loadOrganizations(client)).activeId).toBeNull();
	});

	it("names the client plugin it is missing", async () => {
		const client = {} as OrganizationSwitcherClient;
		expect(() => organizationSwitcherHandlers(client)).toThrow(
			"Add organizationClient() to the auth client's plugins.",
		);
		await expect(loadOrganizations(client)).rejects.toThrow(
			"Add organizationClient() to the auth client's plugins.",
		);
	});
});
