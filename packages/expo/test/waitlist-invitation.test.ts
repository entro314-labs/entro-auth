import { waitlistClient } from "@entro314labs/entro-auth/client/plugins";
import { signJWT } from "@entro314labs/entro-auth/crypto";
import { waitlist } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expo } from "../src";
import { expoClient } from "../src/client";

vi.mock("expo-web-browser", async () => ({
	openAuthSessionAsync: vi.fn(async () => ({ type: "dismiss" })),
}));
vi.mock("react-native", async () => ({
	AppState: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
	Platform: { OS: "ios" },
}));
vi.mock("expo-constants", async () => ({
	default: { platform: { scheme: "myapp" } },
}));
vi.mock("expo-linking", async () => ({
	createURL: vi.fn((url) => `myapp://${url}`),
}));

/**
 * With sign-up closed, an invited person opens the invitation in the app and
 * continues with a provider. The app starts that sign-in; the provider
 * answers in the system browser, which has none of the app's cookies. The
 * invitation has to travel with the sign-in for the account to be made.
 */
const SECRET = "expo-waitlist-test-secret-0123456789";
const ORIGIN = "http://localhost:3000";
const email = "invited@example.com";

afterEach(() => vi.unstubAllGlobals());

describe("expo: an invited person signs up with a provider", () => {
	it("makes the account from a callback that carries none of the app's cookies", async () => {
		const invitations: { token: string }[] = [];
		const storage = new Map<string, string>();
		const { auth, client, db } = await getTestInstance(
			{
				secret: SECRET,
				socialProviders: { google: { clientId: "test", clientSecret: "test" } },
				plugins: [
					expo(),
					waitlist({
						async sendInvitation(invitation) {
							invitations.push(invitation);
						},
					}),
				],
				trustedOrigins: ["myapp://"],
			},
			{
				disableTestUser: true,
				clientOptions: {
					plugins: [
						waitlistClient(),
						expoClient({
							storage: {
								getItem: (key) => storage.get(key) || null,
								setItem: async (key, value) => storage.set(key, value),
								getItemAsync: async (key) => storage.get(key) || null,
								setItemAsync: async (key, value) => {
									storage.set(key, value);
								},
							},
						}),
					],
				},
			},
		);
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (!url.startsWith("https://oauth2.googleapis.com/token")) {
					return realFetch(input, init);
				}
				return Response.json({
					access_token: "test",
					refresh_token: "test",
					id_token: await signJWT(
						{
							email,
							email_verified: true,
							name: "Invited",
							sub: "invited-subject",
							aud: "test",
							iss: "https://accounts.google.com",
						},
						SECRET,
					),
				});
			},
		);
		/**
		 * What the system browser does: the provider's answer, with the state
		 * cookie the app's authorization proxy handed it and no other cookie
		 * of the app's, the opened invitation least of all.
		 */
		const callback = async (url: string) => {
			const state = new URL(url).searchParams.get("state") ?? "";
			const kept = JSON.parse(
				storage.get("entro-auth_cookie") ?? "{}",
			) as Record<string, { value: string }>;
			const cookie = Object.entries(kept)
				.filter(([name]) => name.includes("state"))
				.map(([name, { value }]) => `${name}=${value}`)
				.join("; ");
			expect(cookie).not.toBe("");
			expect(cookie).not.toContain("invitation");
			const returned = await auth.handler(
				new Request(
					`${ORIGIN}/api/auth/callback/google?code=test&state=${state}`,
					{ headers: { cookie } },
				),
			);
			return new URL(returned.headers.get("location") ?? "", ORIGIN);
		};
		const users = () => db.findMany<{ email: string }>({ model: "user" });

		// Without an invitation the app's sign-in comes back refused.
		const uninvited = await client.signIn.social({
			provider: "google",
			callbackURL: "/home",
		});
		const refused = await callback(uninvited.data?.url ?? "");
		expect(refused.searchParams.get("error")).toBe("INVITATION_REQUIRED");
		expect(await users()).toEqual([]);

		// The person opens the invitation in the app, which keeps its cookie.
		await auth.api.inviteToWaitlist({ body: { email } });
		const opened = await client.waitlist.acceptInvitation({
			token: invitations[0]?.token ?? "",
		});
		expect(opened.data).toEqual({ email });

		const started = await client.signIn.social({
			provider: "google",
			callbackURL: "/home",
		});
		const back = await callback(started.data?.url ?? "");
		expect(back.protocol).toBe("myapp:");
		expect(back.searchParams.get("error")).toBeNull();
		expect(back.searchParams.get("cookie") ?? "").toMatch(
			/entro-auth\.session_token=[^;]+/,
		);
		expect(await users()).toMatchObject([{ email }]);
	});
});
