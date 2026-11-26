import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { passkey } from "../../passkey/src";
import type { PasskeyCeremony } from "../../passkey/src/client";
import { passkeyClient } from "../../passkey/src/client";
import { createAuthenticator } from "../../passkey/test/webauthn";
import { expo } from "../src";
import { expoClient } from "../src/client";

vi.mock("expo-web-browser", async () => ({ openAuthSessionAsync: vi.fn() }));
vi.mock("react-native", async () => ({
	AppState: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
	Platform: { OS: "ios" },
}));
vi.mock("expo-constants", async () => ({
	default: { platform: { scheme: "entro-auth" } },
}));
vi.mock("expo-linking", async () => ({
	createURL: vi.fn((url) => `entro-auth://${url}`),
}));

const ORIGIN = "http://localhost:3000";

/**
 * Passkeys in a native app: the passkey client with a sheet of the app's own,
 * beside the Expo client, which is all that keeps the server's cookies there.
 * The challenge of a ceremony is one of them, set by the request for options
 * and checked by the request that carries the answer.
 */
describe("expo: passkeys through a sheet of the app's own", async () => {
	const storage = new Map<string, string>();
	const authenticator = await createAuthenticator("localhost");
	const ceremony: PasskeyCeremony = {
		create: async (options) =>
			authenticator.register(options.challenge, {
				origin: ORIGIN,
				userVerified: true,
			}),
		get: (options) =>
			authenticator.assert(options.challenge, {
				origin: ORIGIN,
				userVerified: true,
			}),
	};
	const { client, testUser } = await getTestInstance(
		{
			baseURL: ORIGIN,
			plugins: [expo(), passkey()],
			trustedOrigins: ["entro-auth://"],
		},
		{
			clientOptions: {
				plugins: [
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
					passkeyClient({ ceremony }),
				],
			},
		},
	);

	it("adds a passkey from a signed-in app, the challenge kept by the Expo client", async () => {
		await client.signIn.email({
			email: testUser.email,
			password: testUser.password,
		});

		const added = await client.passkey.addPasskey({ name: "This phone" });

		expect(added.error).toBeNull();
		expect(added.data).toMatchObject({ name: "This phone" });
		// The cookie the answer was checked against went through the store.
		expect(storage.get("entro-auth_cookie")).toContain("entro-auth-passkey");
	});

	it("signs in with it from a signed-out app", async () => {
		await client.signOut();
		expect((await client.getSession()).data).toBeNull();

		const signedIn = await client.signIn.passkey();

		expect(signedIn.error).toBeNull();
		expect((await client.getSession()).data?.user.email).toBe(testUser.email);
		expect(storage.get("entro-auth_cookie")).toContain(
			"entro-auth.session_token",
		);
	});
});
