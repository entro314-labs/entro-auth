import { organizationClient } from "@entro314labs/entro-auth/client/plugins";
import { organization } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { useCallback, useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { OrganizationSwitcher } from "@/registry/components/organization-switcher/organization-switcher";
import type {
	OrganizationSwitcherClient,
	OrganizationSwitcherData,
} from "../src";
import { loadOrganizations, organizationSwitcherHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { eventually, render } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

/** The top bar an app writes: load, draw, load again after a switch. */
function TopBar({ client }: { client: OrganizationSwitcherClient }) {
	const [data, setData] = useState<OrganizationSwitcherData | null>(null);
	const reload = useCallback(() => {
		void loadOrganizations(client).then(setData);
	}, [client]);
	useEffect(reload, [reload]);
	if (!data) return null;
	return (
		<OrganizationSwitcher
			{...data}
			{...organizationSwitcherHandlers(client, { onChange: reload })}
			personal
		/>
	);
}

describe("Iris UI OrganizationSwitcher on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("names the active organization and follows the session to another", async () => {
		const { client, auth } = await getTestInstance(
			{ plugins: [organization()] },
			{
				disableTestUser: true,
				clientOptions: { plugins: [organizationClient(), cookieJar()] },
			},
		);
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });
		const analytical = await client.organization.create({
			name: "Analytical",
			slug: "analytical",
		});
		await client.organization.create({ name: "Compilers", slug: "compilers" });

		const container = await render(<TopBar client={client} />);
		const trigger = () => container.querySelector("button")?.textContent;
		await eventually(() => expect(trigger()).toContain("Compilers"));

		// The menu itself is DropdownMenu's; what is checked here is that the
		// switcher shows where the session is after the session moves.
		await client.organization.setActive({
			organizationId: analytical.data!.id,
		});
		const { onSwitch } = organizationSwitcherHandlers(client);
		await onSwitch(null);
		await render(<TopBar client={client} />);
		await eventually(() =>
			expect(document.body.textContent).toContain("Personal account"),
		);
	});
});
