import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import type { PasskeyOptions } from ".";
import { passkey } from ".";

const ORIGIN = "http://localhost:3000";

async function setup(options?: PasskeyOptions) {
	const { client, signInWithTestUser } = await getTestInstance({
		baseURL: ORIGIN,
		plugins: [passkey(options)],
	});
	const { headers } = await signInWithTestUser();
	headers.set("origin", ORIGIN);
	const registration = await client.$fetch<{
		challenge: string;
		hints?: string[];
	}>("/passkey/generate-register-options", { method: "GET", headers });
	const authentication = await client.$fetch<{
		challenge: string;
		hints?: string[];
	}>("/passkey/generate-authenticate-options", {
		method: "GET",
		headers: new Headers({ origin: ORIGIN }),
	});
	return {
		registration: registration.data,
		authentication: authentication.data,
	};
}

/**
 * @see https://www.w3.org/TR/webauthn-3/#enum-hints
 */
describe("passkey hints", () => {
	it("sends the configured hints with each kind of options, in the order given", async () => {
		const { registration, authentication } = await setup({
			registration: { hints: ["client-device", "security-key"] },
			authentication: { hints: ["client-device", "hybrid"] },
		});

		expect(registration?.challenge).toBeTypeOf("string");
		expect(registration?.hints).toEqual(["client-device", "security-key"]);
		expect(authentication?.challenge).toBeTypeOf("string");
		expect(authentication?.hints).toEqual(["client-device", "hybrid"]);
	});

	it("hints one ceremony without hinting the other", async () => {
		const { registration, authentication } = await setup({
			registration: { hints: ["client-device"] },
		});

		expect(registration?.hints).toEqual(["client-device"]);
		expect(authentication?.challenge).toBeTypeOf("string");
		expect(authentication).not.toHaveProperty("hints");
	});

	it("control: hints nothing unless asked to", async () => {
		const { registration, authentication } = await setup();

		expect(registration?.challenge).toBeTypeOf("string");
		// The options generator always writes the list for a registration.
		expect(registration?.hints).toEqual([]);
		expect(authentication?.challenge).toBeTypeOf("string");
		expect(authentication).not.toHaveProperty("hints");
	});
});
