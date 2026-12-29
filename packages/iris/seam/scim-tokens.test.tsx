import { scim } from "@entro-auth/scim";
import { getTestInstance } from "entro-auth/test";
import { act, useCallback, useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ScimTokens } from "@/registry/blocks/scim-tokens/scim-tokens";
import type { ScimTokensData, ScimTokensServer } from "../src";
import { loadScimTokens, scimTokensHandlers } from "../src";
import { cleanup, eventually, press, render, type } from "./dom";

/** The page an app writes, with the server calls behind its own route. */
function TokensPage({
	api,
	actorId,
}: {
	api: ScimTokensServer;
	actorId: string;
}) {
	const [data, setData] = useState<ScimTokensData | null>(null);
	const options = {
		provisioningDomainId: "org_analytical",
		baseURL: "http://localhost:3000/api/auth",
		actorId,
	};
	const reload = useCallback(() => {
		void loadScimTokens(api, options).then(setData);
		// oxlint-disable-next-line react/exhaustive-deps -- the options are the same on every render
	}, [api]);
	useEffect(reload, [reload]);
	return (
		<ScimTokens
			tokens={[]}
			loading={!data}
			{...data}
			{...scimTokensHandlers(api, { ...options, onChange: reload })}
		/>
	);
}

describe("Iris UI ScimTokens on the managed SCIM catalog", () => {
	afterEach(cleanup);

	it("shows a new token once, and never again once it is put away", async () => {
		const { auth } = await getTestInstance({
			plugins: [
				scim({
					connections: [],
					managedConnections: {
						credentialHashSecret: "iris-scim-tokens-seam-secret-32-characters",
					},
				}),
			],
		});
		const { user } = await auth.api.signUpEmail({
			body: {
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "correct horse battery",
			},
		});
		const container = await render(
			<TokensPage api={auth.api} actorId={user.id} />,
		);
		await eventually(() =>
			expect(container.textContent).toContain("No tokens yet"),
		);
		expect(container.textContent).toContain(
			"http://localhost:3000/api/auth/scim/v2",
		);

		await press(container, "Create a token");
		// The catalog keeps a name and wants an expiry: the form asks for the
		// name, and offers no token that never expires.
		const name = container.querySelector<HTMLInputElement>(
			'input[placeholder="Production directory"]',
		);
		if (!name) throw new Error("No name field");
		await type(name, "Okta production");
		await press(container, "Create token");
		const token = await eventually(() => {
			const shown = [...container.querySelectorAll("span")]
				.map((span) => span.textContent ?? "")
				.find((text) => /^ba_scim_credential_\S+\.\S+$/.test(text));
			if (!shown) throw new Error("No token on show");
			return shown;
		});
		expect(container.textContent).toContain("Copy this token now");
		const done = [...container.querySelectorAll("button")].find(
			(button) => button.textContent === "Done, hide the token",
		);
		expect(done?.disabled).toBe(true);

		const stored = container.querySelector<HTMLElement>('[role="checkbox"]');
		await act(async () => {
			stored?.click();
		});
		await eventually(() => expect(done?.disabled).toBe(false));
		await press(container, "Done, hide the token");
		await eventually(() =>
			expect(container.textContent).not.toContain("Copy this token now"),
		);
		// Gone from the page, and listed by its safe start only.
		expect(container.innerHTML).not.toContain(token);
		expect(container.textContent).toContain(token.split(".")[0]);
		expect(container.textContent).toContain("Okta production");
		expect(container.textContent).toContain("Active");
	});
});
