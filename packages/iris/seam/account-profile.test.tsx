import { getTestInstance } from "@entro314labs/entro-auth/test";
import { useCallback, useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AccountProfile } from "@/registry/blocks/account-profile/account-profile";
import type { AccountProfileClient, AccountProfileData } from "../src";
import { accountProfileHandlers, loadAccountProfile } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { eventually, field, render, submit, type } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

/** The page an app writes: load, draw, load again after a change. */
function ProfilePage({ client }: { client: AccountProfileClient }) {
	const [data, setData] = useState<AccountProfileData | null>(null);
	const reload = useCallback(() => {
		void loadAccountProfile(client).then(setData);
	}, [client]);
	useEffect(reload, [reload]);
	if (!data) return null;
	return (
		<AccountProfile
			{...data}
			{...accountProfileHandlers(client, { onChange: reload })}
		/>
	);
}

describe("Iris UI AccountProfile on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("shows the account and stores a new name", async () => {
		const { client, auth } = await getTestInstance(
			{},
			{ disableTestUser: true, clientOptions: { plugins: [cookieJar()] } },
		);
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });
		const { internalAdapter } = await auth.$context;

		const container = await render(<ProfilePage client={client} />);
		const name = await field(container, 'input[name="name"]');
		expect(name.value).toBe(ada.name);
		expect(container.textContent).toContain(ada.email);
		expect(container.textContent).toContain("Not verified");
		// No way to change the address was asked for, so none is offered.
		expect(container.textContent).not.toContain("Change email");

		await type(name, "Ada King");
		await submit(name);
		await eventually(() => expect(container.textContent).toContain("Saved."));
		const stored = await internalAdapter.findUserByEmail(ada.email);
		expect(stored?.user.name).toBe("Ada King");
		expect((await field(container, 'input[name="name"]')).value).toBe(
			"Ada King",
		);
	});
});
