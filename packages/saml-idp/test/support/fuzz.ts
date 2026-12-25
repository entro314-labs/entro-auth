import type * as fc from "fast-check";

/**
 * How far the property-based tests go. By default a fixed seed and a few cases, so every run
 * checks the same inputs. After touching a parser, the signature verifier or issuance, go
 * deeper and elsewhere: `FUZZ_RUNS=3000 FUZZ_SEED=7 pnpm exec vitest run test/fuzz`.
 */
const RUNS = Number(process.env.FUZZ_RUNS ?? 150);
const SEED = Number(process.env.FUZZ_SEED ?? 20261225);

/**
 * The parameters of one property.
 *
 * @param factor - For cheap properties: this many times the cases.
 */
export const fuzzRuns = (
	factor = 1,
): Pick<fc.Parameters, "numRuns" | "seed"> => ({
	numRuns: RUNS * factor,
	seed: SEED,
});

/** A test's time limit: the package's usual minute, and longer for a longer run. */
export const FUZZ_TIMEOUT = 60_000 * Math.max(1, RUNS / 150);
