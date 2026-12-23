import { createOTP } from "@entro-auth/core/utils/otp";

const usedSteps = new Map<string, Set<number>>();

/**
 * For tests: a right TOTP code for `secret` from a time step no earlier call
 * returned. Each step verifies only once, so a test that sends several right
 * codes needs a new step every time. The acceptance window holds the previous,
 * current and next steps, so three codes per secret are available at a time.
 *
 * The current and next steps go first: they still verify when the clock moves
 * into the next step between this call and the check. The previous step does
 * not, so it is handed out last.
 */
export async function nextTotpCode(
	secret: string,
	options?: { period?: number; digits?: number },
): Promise<string> {
	const periodMs = (options?.period ?? 30) * 1000;
	const current = Math.floor(Date.now() / periodMs);
	const used = usedSteps.get(secret) ?? new Set<number>();
	const step = [current, current + 1, current - 1].find(
		(candidate) => !used.has(candidate),
	);
	if (step === undefined) {
		throw new Error("No unused TOTP step is left in the acceptance window");
	}
	used.add(step);
	usedSteps.set(secret, used);
	return createOTP(secret, options).hotp(step);
}
