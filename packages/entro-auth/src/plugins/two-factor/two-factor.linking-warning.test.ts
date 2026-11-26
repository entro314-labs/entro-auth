import { describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import type { TwoFactorOptions } from ".";
import { twoFactor } from ".";

const google = { google: { clientId: "id", clientSecret: "secret" } };

async function warningsOf(config: {
	socialProviders?: typeof google;
	disabledPaths?: string[];
	twoFactor?: TwoFactorOptions;
}) {
	const log = vi.fn<(level: string, message: string) => void>();
	const { auth } = await getTestInstance({
		socialProviders: config.socialProviders,
		disabledPaths: config.disabledPaths,
		logger: { log, level: "warn" },
		plugins: [twoFactor(config.twoFactor)],
	});
	// The warning is given as the instance starts, which a first use forces.
	await auth.$context;
	return log.mock.calls
		.filter(([level]) => level === "warn")
		.map(([, message]) => message)
		.filter((message) => message.includes("/link-social"));
}

describe("two-factor with providers and linking closed", () => {
	it("warns that an account with two-factor on can never add a provider", async () => {
		const warnings = await warningsOf({
			socialProviders: google,
			disabledPaths: ["/link-social"],
		});

		expect(warnings).toHaveLength(1);
		expect(warnings[0]).toContain("PROVIDER_NOT_LINKED");
	});

	it("says nothing where linking is open", async () => {
		expect(await warningsOf({ socialProviders: google })).toEqual([]);
		expect(
			await warningsOf({
				socialProviders: google,
				disabledPaths: ["/unlink-account"],
			}),
		).toEqual([]);
	});

	it("says nothing where no provider is configured, or provider sign-ins are not held", async () => {
		expect(await warningsOf({ disabledPaths: ["/link-social"] })).toEqual([]);
		expect(
			await warningsOf({
				socialProviders: google,
				disabledPaths: ["/link-social"],
				twoFactor: { enforceOn: "credentials" },
			}),
		).toEqual([]);
	});
});
