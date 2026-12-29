import { scim } from "@entro-auth/scim";
import { organization } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { loadScimTokens, scimTokensHandlers } from "./scim-tokens";

const BASE = "http://localhost:3000/api/auth";

/** Ada owns Analytical; the organization's id is its provisioning domain. */
async function setup(maxActiveCredentials?: number) {
	const { auth } = await getTestInstance({
		plugins: [
			organization(),
			scim({
				connections: [],
				managedConnections: {
					credentialHashSecret: "iris-scim-tokens-test-secret-32-characters",
					...(maxActiveCredentials ? { maxActiveCredentials } : {}),
				},
			}),
		],
	});
	const { user } = await auth.api.signUpEmail({
		body: {
			name: "Ada Lovelace",
			email: "ada@analytical.example",
			password: "correct horse battery",
		},
	});
	const onChange = vi.fn();
	const options = {
		provisioningDomainId: "org_analytical",
		actorId: user.id,
		baseURL: BASE,
		onChange,
	};
	/** A directory's request with a token, as the SCIM endpoint gets it. */
	const listUsers = (token: string) =>
		auth.handler(
			new Request(`${BASE}/scim/v2/Users`, {
				headers: {
					accept: "application/scim+json",
					authorization: `Bearer ${token}`,
				},
			}),
		);
	return {
		auth,
		onChange,
		listUsers,
		handlers: scimTokensHandlers(auth.api, options),
		load: () => loadScimTokens(auth.api, options),
	};
}

describe("SCIM tokens", () => {
	it("starts with the base URL, no tokens, and what this server asks of a token", async () => {
		const { load } = await setup();
		expect(await load()).toEqual({
			baseUrl: `${BASE}/scim/v2`,
			tokens: [],
			names: true,
			neverExpires: false,
		});
	});

	it("answers a new token once, lists it without the secret, and records its use", async () => {
		const { handlers, load, listUsers, onChange } = await setup();
		const { token } = await handlers.onCreate({ expiresInDays: 30 });
		expect(onChange).toHaveBeenCalledTimes(1);

		const { tokens } = await load();
		expect(tokens).toHaveLength(1);
		const [listed] = tokens;
		expect(listed).toMatchObject({
			state: "active",
			lastUsedAt: null,
			hint: expect.stringMatching(/^ba_scim_credential_/),
		});
		// The token starts with its hint and is nowhere in what loads.
		expect(token.startsWith(`${listed?.hint}.`)).toBe(true);
		expect(JSON.stringify(tokens)).not.toContain(token);
		const days =
			(new Date(listed!.expiresAt!).getTime() - Date.now()) / 86_400_000;
		expect(Math.round(days)).toBe(30);

		// The directory uses it: the server records when.
		expect((await listUsers(token)).status).toBe(200);
		const used = (await load()).tokens[0];
		expect(used?.lastUsedAt).toBeInstanceOf(Date);

		// A second token joins the same connection.
		await handlers.onCreate({ expiresInDays: 365 });
		expect((await load()).tokens.map((each) => each.state)).toEqual([
			"active",
			"active",
		]);
	});

	it("keeps the name a token was made with, for the first and for a later one", async () => {
		const { handlers, load } = await setup();
		await handlers.onCreate({ name: "  Okta production ", expiresInDays: 30 });
		await handlers.onCreate({ name: "Entra ID", expiresInDays: 30 });
		await handlers.onCreate({ name: "   ", expiresInDays: 30 });
		expect(
			(await load()).tokens.map((token) => token.name ?? null).sort(),
		).toEqual(["Entra ID", "Okta production", null].sort());
		await expect(
			handlers.onCreate({ name: "a".repeat(101), expiresInDays: 30 }),
		).rejects.toMatchObject({ name: "FieldError", field: "name" });
		expect((await load()).tokens).toHaveLength(3);
	});

	it("revokes a token, which the directory can then no longer use", async () => {
		const { handlers, load, listUsers } = await setup();
		const { token } = await handlers.onCreate({ expiresInDays: 90 });
		const [listed] = (await load()).tokens;

		await handlers.onRevoke(listed!.id);
		expect((await load()).tokens[0]?.state).toBe("revoked");
		expect((await listUsers(token)).status).toBe(401);
	});

	it("neither lists nor revokes a token from another provisioning domain", async () => {
		const { auth, handlers, load, listUsers } = await setup();
		const { token } = await handlers.onCreate({ expiresInDays: 30 });
		const [listed] = (await load()).tokens;
		const other = {
			provisioningDomainId: "org_difference",
			actorId: "someone-else",
			baseURL: BASE,
		};

		expect((await loadScimTokens(auth.api, other)).tokens).toEqual([]);
		await expect(
			scimTokensHandlers(auth.api, other).onRevoke(listed!.id),
		).rejects.toThrow("Managed SCIM connection not found");
		expect((await load()).tokens[0]?.state).toBe("active");
		expect((await listUsers(token)).status).toBe(200);
	});

	it("puts a refusal in the server's words, and one about the expiry under it", async () => {
		const { handlers } = await setup(1);
		await handlers.onCreate({ expiresInDays: 30 });
		await expect(handlers.onCreate({ expiresInDays: 30 })).rejects.toThrow(
			"Managed SCIM connection has the maximum number of active credentials",
		);
		await expect(
			handlers.onCreate({ expiresInDays: null }),
		).rejects.toMatchObject({ name: "FieldError", field: "expiry" });
	});
});
