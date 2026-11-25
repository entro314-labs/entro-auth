import { exportPKCS8, generateKeyPair } from "jose";
import { describe, expect, it } from "vitest";
import { getTestInstance } from "./test-utils/test-instance";

/**
 * Apple configured with its signing key and no client secret: the
 * configuration has to be accepted as it is, and a sign-in has to start.
 */
describe("apple configured with a signing key", () => {
	it("starts a sign-in without a client secret in the configuration", async () => {
		const { privateKey } = await generateKeyPair("ES256", {
			extractable: true,
		});
		const { auth } = await getTestInstance({
			socialProviders: {
				apple: {
					clientId: "service.example.app",
					signingKey: {
						teamId: "TEAM123456",
						keyId: "KEY1234567",
						privateKey: await exportPKCS8(privateKey),
					},
				},
			},
		});
		const started = await auth.handler(
			new Request("http://localhost:3000/api/auth/sign-in/social", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
				},
				body: JSON.stringify({ provider: "apple", callbackURL: "/" }),
			}),
		);
		expect(started.status).toBe(200);
		const { url } = (await started.json()) as { url: string };
		expect(new URL(url).hostname).toBe("appleid.apple.com");
		expect(new URL(url).searchParams.get("client_id")).toBe(
			"service.example.app",
		);
	});
});
