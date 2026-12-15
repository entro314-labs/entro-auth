import { createOTP } from "@entro-auth/core/utils/otp";

const lastSteps = new Map<string, number>();

/**
 * For tests: a right TOTP code for `secret` from a time step no earlier call
 * returned. Each step verifies only once, so a test that sends several right
 * codes needs a new step every time. The acceptance window holds the previous,
 * current and next steps, so three codes per secret are available at a time.
 */
export async function nextTotpCode(
	secret: string,
	options?: { period?: number; digits?: number },
): Promise<string> {
	const periodMs = (options?.period ?? 30) * 1000;
	const current = Math.floor(Date.now() / periodMs);
	const step = Math.max(
		current - 1,
		(lastSteps.get(secret) ?? Number.NEGATIVE_INFINITY) + 1,
	);
	if (step > current + 1) {
		throw new Error("No unused TOTP step is left in the acceptance window");
	}
	lastSteps.set(secret, step);
	return createOTP(secret, options).hotp(step);
}
