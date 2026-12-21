import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import { submitOrigin } from "../api";
import type { ApiError, Listing } from "../api";
import { Alert } from "../components/iris/alert/alert";
import { Button } from "../components/iris/button/button";
import { Input } from "../components/iris/input/input";
import { SectionHeader } from "../components/iris/section-header/section-header";
import { Stepper } from "../components/iris/stepper/stepper";
import type { StepperStep } from "../components/iris/stepper/stepper";
import {
	absoluteTime,
	answeredFromRecentCheck,
	countOf,
	failedStep,
	VERIFICATION_STEPS,
} from "../format";
import type { OriginCheck } from "../origin-check";
import { routeHref } from "../routes";

type Outcome =
	| { kind: "idle" }
	| { kind: "checking"; origin: string }
	| { kind: "listed"; listing: Listing; created: boolean; recent: boolean }
	| { kind: "failed"; problem: ApiError };

const STEP_HINTS = [
	"GET /.well-known/agent-configuration on the origin, and nowhere else",
	"The issuer must be this origin; endpoints must be on its host",
	"Only when the document names a jwks_uri: public keys only",
	"Searchable as soon as it is listed",
];

/** What to do about a failure, by the step it stopped at. */
const FIXES = [
	"Serve the document at https://<your host>/.well-known/agent-configuration with status 200 and Content-Type application/json, without a redirect, within 10 seconds and under 256 KiB. The directory does not read any other path.",
	"Set the issuer to your server's base URL on this origin (for Entro Auth, its baseURL), keep every endpoint on the same host or a subdomain, name at least one algorithm and one mode, and give provider_name as a plain name: letters, digits, spaces and a little punctuation, no word mixing scripts, and nothing that reads as an address.",
	"Serve the JWK Set at jwks_uri with public keys only: no private members such as d, and no symmetric keys.",
	"",
];

function steps(outcome: Outcome): { steps: StepperStep[]; current: number } {
	const base: StepperStep[] = VERIFICATION_STEPS.map((step, index) => ({
		id: step.id,
		label: step.label,
		description: STEP_HINTS[index],
	}));
	switch (outcome.kind) {
		case "idle":
			return { steps: base, current: -1 };
		case "checking":
			return {
				steps: base.map((step, index) =>
					index === 0
						? { ...step, description: `Asking ${outcome.origin}…` }
						: step,
				),
				current: 0,
			};
		case "listed": {
			const noKeys = outcome.listing.jwk_thumbprints.length === 0;
			return {
				steps: base.map((step) =>
					step.id === "keys"
						? {
								...step,
								description: noKeys
									? "No jwks_uri in the document; nothing to check"
									: countOf(
											outcome.listing.jwk_thumbprints.length,
											"public key",
											"public keys",
										),
							}
						: step.id === "listed"
							? {
									...step,
									description: outcome.created
										? "New listing"
										: outcome.recent
											? "Already checked in the last ten minutes"
											: "Listing refreshed",
								}
							: step,
				),
				current: base.length,
			};
		}
		case "failed": {
			const at = failedStep(outcome.problem.error, outcome.problem.message);
			return {
				// The step shows the first sentence; the alert beside the form has the whole message.
				steps: base.map((step, index) =>
					index === at
						? {
								...step,
								error:
									outcome.problem.message.split(/(?<=\.) /)[0] ??
									outcome.problem.message,
							}
						: step,
				),
				current: at,
			};
		}
	}
}

/** Asks the directory to verify an origin and list it, and shows how the check went. */
export default function Submit({ initialOrigin }: { initialOrigin: string }) {
	const [value, setValue] = useState(initialOrigin);
	const [touched, setTouched] = useState(initialOrigin !== "");
	const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
	// The check is the Worker's own code, Public Suffix List included (about
	// 125 KB compressed), so it loads after the page instead of with it.
	const [checker, setChecker] = useState<
		((input: string) => OriginCheck) | null
	>(null);
	useEffect(() => {
		let live = true;
		void import("../origin-check").then((module) => {
			if (live) setChecker(() => module.checkOrigin);
		});
		return () => {
			live = false;
		};
	}, []);
	const checked: OriginCheck = checker
		? checker(value)
		: { ok: false, message: "Checking the address…" };
	const fieldError =
		touched && checker && !checked.ok ? checked.message : undefined;
	const progress = steps(outcome);

	async function submit() {
		setTouched(true);
		if (outcome.kind === "checking") return;
		// Submitted before the check finished loading: wait for it rather than
		// ignore the press.
		const check = checker ?? (await import("../origin-check")).checkOrigin;
		const verdict = check(value);
		if (!verdict.ok) return;
		setOutcome({ kind: "checking", origin: verdict.origin });
		const requestedAt = Date.now();
		const result = await submitOrigin(verdict.origin);
		setOutcome(
			result.ok
				? {
						kind: "listed",
						listing: result.value,
						created: result.status === 201,
						recent: answeredFromRecentCheck(
							result.value.checked_at,
							requestedAt,
						),
					}
				: { kind: "failed", problem: result.problem },
		);
	}

	const failure = outcome.kind === "failed" ? outcome.problem : null;
	const failureStep = failure ? failedStep(failure.error, failure.message) : -1;

	return (
		<div className="mx-auto grid w-full max-w-5xl gap-10 px-5 pt-12 sm:px-8 sm:pt-16">
			<SectionHeader
				level="page"
				eyebrow="List a service"
				title="Ask the directory to check an origin"
				description="The directory fetches the origin's own discovery document and lists it when it verifies. Nothing you type here is stored except the origin; every listed field comes from the document."
			/>
			<div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
				<form
					className="grid content-start gap-5"
					noValidate
					onSubmit={(event) => {
						event.preventDefault();
						void submit();
					}}
				>
					<Input
						label="Origin"
						description="The https origin that serves the document, such as https://service.example."
						value={value}
						onChange={(event) => {
							setValue(event.target.value);
							if (outcome.kind !== "checking") setOutcome({ kind: "idle" });
						}}
						onBlur={() => setTouched(value.trim() !== "")}
						error={fieldError}
						placeholder="https://service.example"
						inputMode="url"
						autoComplete="url"
						spellCheck={false}
						autoCapitalize="off"
						className="voice"
					/>
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="submit"
							variant="primary"
							loading={outcome.kind === "checking"}
							disabled={outcome.kind === "checking"}
						>
							Check and list
						</Button>
						{checked.ok && value.trim() !== checked.origin && (
							<p className="voice text-micro text-ink-3">
								Will check {checked.origin}
							</p>
						)}
					</div>

					{outcome.kind === "listed" && (
						<Alert
							tone="success"
							title={
								outcome.created
									? "Listed"
									: outcome.recent
										? "Checked recently"
										: "Listing refreshed"
							}
						>
							<p>
								{outcome.recent
									? `${outcome.listing.provider.provider_name} at ${outcome.listing.host} was verified at ${absoluteTime(outcome.listing.checked_at)}. A listing is checked at most once every ten minutes, so this is that result.`
									: `${outcome.listing.provider.provider_name} at ${outcome.listing.host} verified and is in search now.`}
							</p>
							<Button
								variant="secondary"
								size="sm"
								className="mt-3"
								href={routeHref({
									name: "listing",
									host: outcome.listing.host,
								})}
							>
								Open the listing <ArrowRight size={14} aria-hidden="true" />
							</Button>
						</Alert>
					)}
					{failure && (
						<Alert
							tone={
								failure.status === 429 || failure.status === 503
									? "warning"
									: "danger"
							}
							title={
								failure.error === "opted_out"
									? "The origin opted out"
									: failure.status === 429
										? "Too many requests"
										: failure.status === 409
											? "This domain has enough listings"
											: failure.status === 503
												? "New listings are paused"
												: "The check did not pass"
							}
						>
							<p className="break-words">{failure.message}</p>
							{failure.retryAfter && (
								<p className="mt-1">
									Try again in{" "}
									{failure.retryAfter < 120
										? `${failure.retryAfter} seconds`
										: `${Math.ceil(failure.retryAfter / 60)} minutes`}
									.
								</p>
							)}
							{failure.status === 422 &&
								failure.error !== "opted_out" &&
								FIXES[failureStep] && (
									<p className="mt-2 text-ink-2">{FIXES[failureStep]}</p>
								)}
						</Alert>
					)}
				</form>

				<div className="grid content-start gap-4 rounded-card border border-line bg-surface p-6">
					<h2 className="voice text-micro tracking-[0.08em] text-ink-2 uppercase">
						Verification
					</h2>
					<Stepper
						steps={progress.steps}
						current={progress.current}
						orientation="vertical"
						label="Verification steps"
						completeLabel="Verified and listed"
					/>
				</div>
			</div>
		</div>
	);
}
