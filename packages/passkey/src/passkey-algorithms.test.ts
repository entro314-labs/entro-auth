import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { createAuthenticator } from "../test/webauthn";
import { passkey } from ".";
import { passkeyClient } from "./client";
import type { PasskeyOptions } from "./types";

const ORIGIN = "http://localhost:3000";

/**
 * A client whose ceremonies a software authenticator answers with a key of the
 * given algorithm, keeping the cookies the server sets between requests.
 */
async function setup(
	options: PasskeyOptions,
	algorithm: "ES256" | "ML-DSA-44",
) {
	const authenticator = await createAuthenticator("localhost", algorithm);
	const offered: number[][] = [];
	const jar = new Map<string, string>();
	const { client, testUser } = await getTestInstance(
		{ baseURL: ORIGIN, plugins: [passkey(options)] },
		{
			clientOptions: {
				plugins: [
					passkeyClient({
						ceremony: {
							create: async (creation) => {
								offered.push(creation.pubKeyCredParams.map((p) => p.alg));
								return authenticator.register(creation.challenge, {
									origin: ORIGIN,
									userVerified: true,
								});
							},
							get: (request) =>
								authenticator.assert(request.challenge, {
									origin: ORIGIN,
									userVerified: true,
								}),
						},
					}),
				],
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
	await client.signIn.email({
		email: testUser.email,
		password: testUser.password,
	});
	return { client, testUser, jar, offered };
}

/**
 * @see https://www.rfc-editor.org/rfc/rfc9964.html
 */
describe("passkey algorithms", () => {
	it("offers ML-DSA-44 first and signs in with an ML-DSA-44 passkey on a runtime that verifies it", async () => {
		const { client, testUser, jar, offered } = await setup({}, "ML-DSA-44");

		const added = await client.passkey.addPasskey();
		expect(added.error).toBeNull();
		expect(offered[0]?.[0]).toBe(-48);

		await client.signOut();
		jar.clear();
		const signedIn = await client.signIn.passkey();
		expect(signedIn.error).toBeNull();
		expect((await client.getSession()).data?.user.email).toBe(testUser.email);
	});

	it("offers only the pinned algorithms and refuses a passkey made with another", async () => {
		const pinned = { registration: { algorithms: [-8, -7, -257] } };
		const mlDsa = await setup(pinned, "ML-DSA-44");

		const refused = await mlDsa.client.passkey.addPasskey();
		expect(mlDsa.offered[0]).toEqual([-8, -7, -257]);
		expect(refused.data).toBeNull();
		expect(refused.error).not.toBeNull();
		expect((await mlDsa.client.passkey.listUserPasskeys()).data).toEqual([]);

		const es256 = await setup(pinned, "ES256");
		const added = await es256.client.passkey.addPasskey();
		expect(added.error).toBeNull();
	});
});

/**
 * @see https://github.com/better-auth/better-auth/pull/13123
 */
describe("passkey registration.algorithms validation", () => {
	it.for([
		{ name: "an empty list", algorithms: [], message: "must list one or more" },
		{
			name: "an unknown algorithm",
			algorithms: [-8, 12345],
			message: "unsupported: 12345",
		},
		{
			name: "a repeated algorithm",
			algorithms: [-8, -7, -8],
			message: "must not repeat",
		},
	])("refuses $name when the plugin is created", ({ algorithms, message }) => {
		expect(() => passkey({ registration: { algorithms } })).toThrow(message);
	});

	it("accepts ES384, which the verifier supports but the default list leaves out", () => {
		expect(() =>
			passkey({ registration: { algorithms: [-35, -7] } }),
		).not.toThrow();
	});
});
