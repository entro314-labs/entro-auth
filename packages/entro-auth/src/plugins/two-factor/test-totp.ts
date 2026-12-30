import { createOTP } from "@entro-auth/core/utils/otp";
import { vi } from "vitest";

const usedSteps = new Map<string, Set<number>>();

/** How close to the end of a time step the previous step is no longer handed out. */
const TURN_MARGIN_MS = 2000;

/**
 * For tests: a right TOTP code for `secret` from a time step no earlier call
 * returned. Each step verifies only once, so a test that sends several right
 * codes needs a new step every time. The acceptance window holds the previous,
 * current and next steps, so three codes per secret are available at a time.
 *
 * The current and next steps go first: they still verify when the clock moves
 * into the next step between this call and the check. The previous step does
 * not, so it is handed out last, and not at all in the last moments of a step:
 * the call then waits for the step to turn, which opens a new next step. Under
 * fake timers the clock does not move by itself, and nothing is waited for.
 */
export async function nextTotpCode(
	secret: string,
	options?: { period?: number; digits?: number },
): Promise<string> {
	const periodMs = (options?.period ?? 30) * 1000;
	const used = usedSteps.get(secret) ?? new Set<number>();
	usedSteps.set(secret, used);
	const unused = () => {
		const current = Math.floor(Date.now() / periodMs);
		const step = [current, current + 1, current - 1].find(
			(candidate) => !used.has(candidate),
		);
		return { step, isPrevious: step === current - 1 };
	};
	let { step, isPrevious } = unused();
	const left = periodMs - (Date.now() % periodMs);
	if (isPrevious && left < TURN_MARGIN_MS && !vi.isFakeTimers()) {
		await new Promise((resolve) => setTimeout(resolve, left + 5));
		({ step } = unused());
	}
	if (step === undefined) {
		throw new Error("No unused TOTP step is left in the acceptance window");
	}
	used.add(step);
	return createOTP(secret, options).hotp(step);
}
