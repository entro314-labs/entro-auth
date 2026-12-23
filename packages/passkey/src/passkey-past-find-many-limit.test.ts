import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { passkey } from ".";
import type { Passkey } from "./types";

/**
 * `findMany` without a limit returns `advanced.database.defaultFindManyLimit`
 * rows, 100 by default. The limit is 2 here, so four passkeys are already
 * "past the limit".
 */
describe("passkeys past the default findMany limit", () => {
	async function setup() {
		const instance = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
			plugins: [passkey()],
		});
		const { user, headers } = await instance.signInWithTestUser();
		const context = await instance.auth.$context;
		// Creation times unrelated to the ids.
		for (const [index, name] of ["d", "b", "a", "c"].entries()) {
			await context.adapter.create<Omit<Passkey, "id">, Passkey>({
				model: "passkey",
				data: {
					userId: user.id,
					publicKey: "mockPublicKey",
					name,
					counter: 0,
					deviceType: "singleDevice",
					credentialID: `credential-${name}`,
					createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, index)),
					backedUp: false,
					transports: "internal",
					aaguid: "mockAAGUID",
				},
			});
		}
		return { ...instance, headers };
	}

	it("lists every passkey to the person, oldest first", async () => {
		const { auth, headers } = await setup();

		const passkeys = await auth.api.listPasskeys({ headers });

		expect(passkeys.map((entry) => entry.name)).toEqual(["d", "b", "a", "c"]);
	});

	it("offers every passkey when the signed-in person signs in again with one", async () => {
		const { auth, headers } = await setup();

		const options = await auth.api.generatePasskeyAuthenticationOptions({
			headers,
		});

		expect(
			options.allowCredentials?.map((credential) => credential.id).sort(),
		).toEqual(["credential-a", "credential-b", "credential-c", "credential-d"]);
	});

	it("keeps every passkey out of a new registration", async () => {
		const { auth, headers } = await setup();

		const options = await auth.api.generatePasskeyRegistrationOptions({
			headers,
		});

		expect(
			options.excludeCredentials?.map((credential) => credential.id).sort(),
		).toEqual(["credential-a", "credential-b", "credential-c", "credential-d"]);
	});
});
