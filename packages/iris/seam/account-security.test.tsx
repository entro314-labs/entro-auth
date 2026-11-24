import { getTestInstance } from "entro-auth/test";
import { useCallback, useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AccountSecurity } from "@/registry/blocks/account-security/account-security";
import type { AccountSecurityClient, AccountSecurityData } from "../src";
import { accountSecurityHandlers, loadAccountSecurity } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { eventually, field, press, render, submit, type } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};
const safariOnIphone =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";

/** The page an app writes: load, draw, load again after a change. */
function SecurityPage({ client }: { client: AccountSecurityClient }) {
	const [data, setData] = useState<AccountSecurityData>({});
	const reload = useCallback(() => {
		void loadAccountSecurity(client, {
			sections: ["password", "sessions"],
		}).then(setData);
	}, [client]);
	useEffect(reload, [reload]);
	return (
		<AccountSecurity
			{...data}
			{...accountSecurityHandlers(client, {
				sections: ["password", "sessions"],
				onChange: reload,
			})}
		/>
	);
}

describe("Iris UI AccountSecurity on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("signs another device out and changes the password", async () => {
		const { client, auth } = await getTestInstance(
			{},
			{ disableTestUser: true, clientOptions: { plugins: [cookieJar()] } },
		);
		const { internalAdapter } = await auth.$context;
		const created = await auth.api.signUpEmail({ body: ada });
		const signIn = (password: string, userAgent = "") =>
			client.signIn.email({
				email: ada.email,
				password,
				fetchOptions: { headers: { "user-agent": userAgent } },
			});
		await signIn(ada.password, safariOnIphone);
		await signIn(ada.password);
		const stored = () => internalAdapter.listSessions(created.user.id);
		expect(await stored()).toHaveLength(3);

		const container = await render(<SecurityPage client={client} />);
		await eventually(() =>
			expect(container.querySelectorAll("li")).toHaveLength(3),
		);
		expect(container.textContent).toContain("This device");

		await press(container, "Sign out of Safari on iPhone");
		await eventually(() =>
			expect(container.querySelectorAll("li")).toHaveLength(2),
		);
		expect(await stored()).toHaveLength(2);
		expect(container.textContent).not.toContain("Safari on iPhone");

		await press(container, "Change password");
		await type(
			await field(container, 'input[name="current-password"]'),
			ada.password,
		);
		const next = await field(container, 'input[name="new-password"]');
		await type(next, "A brand new password 9!");
		await submit(next);
		await eventually(() =>
			expect(container.textContent).toContain("Password changed."),
		);
		expect((await signIn(ada.password)).error?.message).toBe(
			"Invalid email or password",
		);
		expect((await signIn("A brand new password 9!")).data?.user.email).toBe(
			ada.email,
		);
	});
});
