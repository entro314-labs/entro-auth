import { describe, expect, it } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { twoFactor } from ".";

describe("two-factor: the issuer in the authenticator address", () => {
	it("names the configured issuer at enrollment and when the address is read again", async () => {
		const { auth, signInWithTestUser, testUser } = await getTestInstance({
			appName: "App name",
			plugins: [twoFactor({ issuer: "Configured issuer" })],
		});
		const { headers } = await signInWithTestUser();

		const enrollment = await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		if (enrollment.method !== "totp") {
			throw new Error("expected totp enrollment");
		}
		const again = await auth.api.getTOTPURI({
			body: { password: testUser.password },
			headers,
		});

		const issuerOf = (uri: string) => new URL(uri).searchParams.get("issuer");
		expect(issuerOf(enrollment.totpURI)).toBe("Configured issuer");
		expect(issuerOf(again.totpURI)).toBe("Configured issuer");
		expect(decodeURIComponent(new URL(again.totpURI).pathname)).toContain(
			"Configured issuer:",
		);
	});
});
