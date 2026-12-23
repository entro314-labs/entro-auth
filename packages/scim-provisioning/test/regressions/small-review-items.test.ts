// Small things found in review: an OAuth token kept being used after its client secret was
// rotated (the token cache didn't know the secret).
import { afterEach, expect, it } from "vitest";
import { forgetTokens } from "../../src/credentials";
import type { FetchLike } from "../../src/http";
import { scimClient } from "../../src/scim-client";

afterEach(() => forgetTokens());

it("a rotated client secret gets a new token, not the cached one", async () => {
	const tokenRequests: string[] = [];
	const fetch: FetchLike = async (input, init) => {
		if (String(input) === "https://login.example/token") {
			tokenRequests.push(
				new URLSearchParams(String(init?.body)).get("client_secret") ?? "",
			);
			return new Response(
				JSON.stringify({
					access_token: `t${tokenRequests.length}`,
					token_type: "Bearer",
					expires_in: 3600,
				}),
			);
		}
		return new Response(JSON.stringify({ id: "u1" }), { status: 201 });
	};
	const oauth = {
		type: "oauth2" as const,
		tokenUrl: "https://login.example/token",
		clientId: "client",
		scope: "scim",
	};
	const user = { schemas: [], userName: "a@example.com", active: true };
	await scimClient({
		url: "https://scim.example/v2",
		auth: { ...oauth, clientSecret: "old-secret" },
		fetch,
	}).create(user);
	await scimClient({
		url: "https://scim.example/v2",
		auth: { ...oauth, clientSecret: "new-secret" },
		fetch,
	}).create(user);
	expect(tokenRequests).toEqual(["old-secret", "new-secret"]);
});
