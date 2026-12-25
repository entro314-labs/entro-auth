import type { Server } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { sso } from "@entro-auth/sso";
import { ssoClient } from "@entro-auth/sso/client";
import { organizationClient } from "entro-auth/client/plugins";
import { organization } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { useCallback, useEffect, useState } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { SsoConnections } from "@/registry/blocks/sso-connections/sso-connections";
import type { SsoConnectionsClient, SsoConnectionsData } from "../src";
import { loadSsoConnections, ssoConnectionsHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { cleanup, eventually, field, press, render, submit, type } from "./dom";

/** A stand-in OpenID Connect issuer on this machine: its discovery document only. */
let issuer = "";
let server: Server;
beforeAll(async () => {
	server = createServer((request, response) => {
		if (request.url !== "/.well-known/openid-configuration") {
			response.writeHead(404).end();
			return;
		}
		response.writeHead(200, { "content-type": "application/json" }).end(
			JSON.stringify({
				issuer,
				authorization_endpoint: `${issuer}/authorize`,
				token_endpoint: `${issuer}/token`,
				jwks_uri: `${issuer}/jwks`,
				response_types_supported: ["code"],
				subject_types_supported: ["public"],
				id_token_signing_alg_values_supported: ["RS256"],
			}),
		);
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	issuer = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
	await new Promise((resolve) => server.close(resolve));
});

/** The page an app writes: load, draw, load again after a change. */
function SsoPage({
	client,
	organizationId,
}: {
	client: SsoConnectionsClient;
	organizationId: string;
}) {
	const [data, setData] = useState<SsoConnectionsData | null>(null);
	const options = {
		organizationId,
		baseURL: "http://localhost:3000/api/auth",
		domainVerification: true,
	};
	const reload = useCallback(() => {
		void loadSsoConnections(client, options).then(setData);
		// oxlint-disable-next-line react/exhaustive-deps -- the options are the same on every render
	}, [client]);
	useEffect(reload, [reload]);
	return (
		<SsoConnections
			connections={[]}
			loading={!data}
			{...data}
			{...ssoConnectionsHandlers(client, { ...options, onChange: reload })}
		/>
	);
}

describe("Iris UI SsoConnections on an Entro Auth client", () => {
	afterEach(cleanup);

	it("shows the server's refusal under the issuer, then connects and opens the DNS record", async () => {
		const { client } = await getTestInstance(
			{
				trustedOrigins: [issuer],
				plugins: [
					organization(),
					sso({
						allowedPrivateOrigins: [issuer],
						domainVerification: { enabled: true },
					}),
				],
			},
			{
				disableTestUser: true,
				clientOptions: {
					plugins: [
						organizationClient(),
						ssoClient({ domainVerification: { enabled: true } }),
						cookieJar(),
					],
				},
			},
		);
		await client.signUp.email({
			name: "Ada Lovelace",
			email: "ada@analytical.example",
			password: "correct horse battery",
		});
		const created = await client.organization.create({
			name: "Analytical",
			slug: "analytical",
		});
		const container = await render(
			<SsoPage client={client} organizationId={created.data!.id} />,
		);
		await eventually(() =>
			expect(container.textContent).toContain("No identity provider"),
		);

		await press(container, "Add a connection");
		// The app's own address for the provider, before the connection exists.
		expect(container.textContent).toContain(
			"http://localhost:3000/api/auth/sso/callback/sso-",
		);
		const domain = await field(container, 'input[name="domain"]');
		await type(domain, "analytical.example");
		const issuerField = await field(container, 'input[name="issuer"]');
		await type(issuerField, "https://login.untrusted.example");
		await type(await field(container, 'input[name="clientId"]'), "client-4f2a");
		await type(
			await field(container, 'input[name="clientSecret"]'),
			"never-shown-again",
		);
		await submit(domain);
		await eventually(() =>
			expect(issuerField.getAttribute("aria-invalid")).toBe("true"),
		);
		expect(container.textContent).toContain("not trusted");

		await type(issuerField, issuer);
		await submit(domain);
		await eventually(() =>
			expect(container.textContent).toContain("Connected analytical.example."),
		);
		await eventually(() =>
			expect(container.textContent).toContain("Domain not verified"),
		);
		// The record opens at once, from what adding answered.
		expect(container.textContent).toContain("_entro-auth-token-sso-");
		expect(container.innerHTML).not.toContain("never-shown-again");
	});
});
