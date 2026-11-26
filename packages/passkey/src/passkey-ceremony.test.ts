import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { createAuthenticator } from "../test/webauthn";
import { passkey } from ".";
import type { PasskeyCeremony } from "./client";
import {
	getPasskeyCeremonyEnd,
	passkeyCeremonyEnded,
	passkeyClient,
} from "./client";

const ORIGIN = "http://localhost:3000";

/**
 * A client whose passkey ceremonies run in a sheet of the app's own, as a
 * native app's do, and which keeps the cookies the server sets between its
 * requests, as the Expo client does. The sheet is a software authenticator, so
 * the server verifies real answers.
 */
async function setup(sheet: (held: PasskeyCeremony) => PasskeyCeremony) {
	const authenticator = await createAuthenticator("localhost");
	const held: PasskeyCeremony = {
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
	const jar = new Map<string, string>();
	const { client, testUser } = await getTestInstance(
		{ baseURL: ORIGIN, plugins: [passkey()] },
		{
			clientOptions: {
				plugins: [passkeyClient({ ceremony: sheet(held) })],
				fetchOptions: {
					onRequest(context) {
						context.headers.set("origin", ORIGIN);
						context.headers.set(
							"cookie",
							[...jar].map(([name, value]) => `${name}=${value}`).join("; "),
						);
					},
					onResponse(context) {
						for (const entry of context.response.headers.getSetCookie()) {
							const pair = entry.split(";")[0] ?? "";
							const at = pair.indexOf("=");
							if (at < 1) continue;
							const value = pair.slice(at + 1);
							if (value === "") jar.delete(pair.slice(0, at));
							else jar.set(pair.slice(0, at), value);
						}
					},
				},
			},
		},
	);
	const signIn = () =>
		client.signIn.email({
			email: testUser.email,
			password: testUser.password,
		});
	return { client, testUser, signIn, jar };
}

describe("passkey client with a ceremony of the app's own", () => {
	it("adds a passkey and signs in with it, without the browser's WebAuthn", async () => {
		const { client, testUser, signIn, jar } = await setup((held) => held);
		// Node has no navigator.credentials: only the app's sheet can have answered.
		expect("credentials" in globalThis.navigator).toBe(false);
		await signIn();

		const added = await client.passkey.addPasskey({ name: "My phone" });
		expect(added.error).toBeNull();
		expect(added.data).toMatchObject({ name: "My phone" });

		await client.signOut();
		jar.clear();
		expect((await client.getSession()).data).toBeNull();

		const signedIn = await client.signIn.passkey();
		expect(signedIn.error).toBeNull();
		expect((await client.getSession()).data?.user.email).toBe(testUser.email);
	});

	it("reports a sheet the app says was closed as cancelled, not as a failure", async () => {
		const { client, signIn } = await setup(() => ({
			create: () => Promise.reject(passkeyCeremonyEnded("cancelled")),
			get: () => Promise.reject(passkeyCeremonyEnded("cancelled")),
		}));
		await signIn();

		const added = await client.passkey.addPasskey();
		expect(added.data).toBeNull();
		expect(getPasskeyCeremonyEnd(added.error)).toBe("cancelled");
		// Under the code and status the browser's own closed sheet has.
		expect(added.error).toMatchObject({
			code: "ERROR_CEREMONY_ABORTED",
			status: 400,
		});
		const signedIn = await client.signIn.passkey();
		expect(getPasskeyCeremonyEnd(signedIn.error)).toBe("cancelled");
		expect((await client.passkey.listUserPasskeys()).data).toEqual([]);
	});

	it("reports a device that already holds one, and leaves any other throw a failure", async () => {
		const { client, signIn } = await setup(() => ({
			create: () => Promise.reject(passkeyCeremonyEnded("already-registered")),
			get: () => Promise.reject(new Error("The sheet could not open.")),
		}));
		await signIn();

		const added = await client.passkey.addPasskey();
		expect(getPasskeyCeremonyEnd(added.error)).toBe("already-registered");
		expect(added.error).toMatchObject({
			code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED",
			status: 400,
		});
		const signedIn = await client.signIn.passkey();
		expect(signedIn.data).toBeNull();
		expect(signedIn.error).toMatchObject({ code: "AUTH_CANCELLED" });
		expect(getPasskeyCeremonyEnd(signedIn.error)).toBeUndefined();
	});
});
