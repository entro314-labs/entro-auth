import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import {
	DEVICE_CODE_GRANT_TYPE,
	oauthDeviceAuthorization,
} from "./device-code";
import { oauthProvider } from "./oauth";
import {
	oauthTokenExchange,
	TOKEN_EXCHANGE_GRANT_TYPE,
} from "./token-exchange";

/**
 * A grant an extension adds is given to a client by an administrator, unless
 * the extension says a client may register for it by itself. Token exchange
 * lets a client act for someone else, which a client that anyone can register
 * must not be able to claim on its own.
 */
describe("extension grants in client registration", () => {
	const redirectUri = "https://rp.example.com/callback";

	async function boot() {
		const { auth, client, signInWithTestUser } = await getTestInstance({
			baseURL: "http://localhost:3000",
			plugins: [
				jwt(),
				oauthProvider({
					loginPage: "/login",
					consentPage: "/consent",
					allowDynamicClientRegistration: true,
					allowUnauthenticatedClientRegistration: true,
				}),
				oauthTokenExchange(),
				oauthDeviceAuthorization(),
			],
		});
		const { headers } = await signInWithTestUser();
		return { auth, client, headers };
	}

	it("refuses token exchange in dynamic client registration", async () => {
		const { client, headers } = await boot();

		const unauthenticated = await client.$fetch("/oauth2/register", {
			method: "POST",
			body: {
				grant_types: [TOKEN_EXCHANGE_GRANT_TYPE],
				redirect_uris: [redirectUri],
			},
		});
		expect(unauthenticated.error?.status).toBe(400);
		expect(unauthenticated.error).toMatchObject({
			error: "invalid_client_metadata",
		});

		const authenticated = await client.$fetch("/oauth2/register", {
			method: "POST",
			headers,
			body: {
				grant_types: ["authorization_code", TOKEN_EXCHANGE_GRANT_TYPE],
				redirect_uris: [redirectUri],
			},
		});
		expect(authenticated.error?.status).toBe(400);
		expect(authenticated.error).toMatchObject({
			error: "invalid_client_metadata",
		});

		const standard = await client.$fetch("/oauth2/register", {
			method: "POST",
			body: {
				grant_types: ["authorization_code", "refresh_token"],
				redirect_uris: [redirectUri],
			},
		});
		expect(standard.error).toBeNull();
	});

	it("refuses token exchange when an owner creates or updates a client", async () => {
		const { auth, client, headers } = await boot();

		const created = await client.$fetch("/oauth2/create-client", {
			method: "POST",
			headers,
			body: { grant_types: [TOKEN_EXCHANGE_GRANT_TYPE] },
		});
		expect(created.error?.status).toBe(400);
		expect(created.error).toMatchObject({ error: "invalid_client_metadata" });

		const own = await auth.api.createOAuthClient({
			headers,
			body: {
				grant_types: ["authorization_code"],
				redirect_uris: [redirectUri],
			},
		});
		const updated = await client.$fetch("/oauth2/update-client", {
			method: "POST",
			headers,
			body: {
				client_id: own.client_id,
				update: {
					grant_types: ["authorization_code", TOKEN_EXCHANGE_GRANT_TYPE],
				},
			},
		});
		expect(updated.error?.status).toBe(400);
		expect(updated.error).toMatchObject({ error: "invalid_client_metadata" });
	});

	it("lets an administrator give a client token exchange", async () => {
		const { auth, headers } = await boot();

		const created = await auth.api.adminCreateOAuthClient({
			headers,
			body: {
				grant_types: [TOKEN_EXCHANGE_GRANT_TYPE],
				token_endpoint_auth_method: "client_secret_post",
			},
		});

		expect(created.grant_types).toContain(TOKEN_EXCHANGE_GRANT_TYPE);
	});

	it("still lets a client register for the device code grant by itself", async () => {
		const { client } = await boot();

		const registered = await client.$fetch("/oauth2/register", {
			method: "POST",
			body: {
				grant_types: [DEVICE_CODE_GRANT_TYPE],
				token_endpoint_auth_method: "none",
			},
		});

		expect(registered.error).toBeNull();
	});
});
