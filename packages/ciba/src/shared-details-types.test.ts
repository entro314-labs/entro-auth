import type { OAuthAuthorizationDetail } from "@entro-auth/oauth-provider";
import {
	oauthIdentityAssertionGrant,
	oauthProvider,
} from "@entro-auth/oauth-provider";
import { jwt } from "entro-auth/plugins/jwt";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { CIBA_GRANT_TYPE, ciba } from "./index";

/**
 * Two grants that issue authorization details, each with types of its own.
 *
 * @see https://www.rfc-editor.org/rfc/rfc9396.html#section-10
 */
describe("ciba beside another grant with authorization details", async () => {
	const { auth, signInWithTestUser, customFetchImpl, testUser } =
		await getTestInstance({
			plugins: [
				jwt(),
				oauthProvider({ loginPage: "/login", consentPage: "/consent" }),
				ciba({
					resultPage: "/ciba",
					sendNotification: () => {},
					authorizationDetailsTypes: {
						payment: { validate: (detail) => detail },
					},
				}),
				oauthIdentityAssertionGrant({
					trustedIssuers: [
						{ issuer: "https://idp.example.com", providerId: "idp" },
					],
					authorizationDetailsTypes: {
						chat_read: { validate: (detail) => detail },
					},
				}),
			],
		});
	const { headers } = await signInWithTestUser();
	const createClient = (types: string[]) =>
		auth.api.adminCreateOAuthClient({
			headers,
			body: {
				grant_types: [CIBA_GRANT_TYPE],
				metadata: {
					backchannel_token_delivery_mode: "poll",
					authorization_details_types: types,
				},
			},
		});

	it("lists the types of both in discovery, without a conflict", async () => {
		const warn = vi.spyOn((await auth.$context).logger, "warn");
		expect(await auth.api.getOAuthServerConfig()).toMatchObject({
			authorization_details_types_supported: ["payment", "chat_read"],
		});
		expect(warn).not.toHaveBeenCalled();
	});

	it("lets a client register the types of either, and no others", async () => {
		await expect(createClient(["payment", "chat_read"])).resolves.toMatchObject(
			{ client_id: expect.any(String) },
		);
		await expect(createClient(["other"])).rejects.toMatchObject({
			body: { error: "invalid_client_metadata" },
		});
	});

	it("keeps each type to the grant that declares it", async () => {
		const client = await createClient(["payment", "chat_read"]);
		const start = (details: OAuthAuthorizationDetail[]) =>
			customFetchImpl("http://localhost:3000/api/auth/oauth2/bc-authorize", {
				method: "POST",
				headers: {
					"content-type": "application/x-www-form-urlencoded",
					authorization: `Basic ${btoa(`${client.client_id}:${client.client_secret}`)}`,
				},
				body: new URLSearchParams({
					scope: "openid",
					login_hint: testUser.email,
					authorization_details: JSON.stringify(details),
				}).toString(),
			});
		expect((await start([{ type: "payment" }])).status).toBe(200);
		const refused = await start([{ type: "chat_read" }]);
		expect(refused.status).toBe(400);
		expect(await refused.json()).toMatchObject({
			error: "invalid_authorization_details",
		});
	});
});
