import { recentProviders } from "../api";
import { Button } from "../components/iris/button/button";
import { EmptyState } from "../components/iris/empty-state/empty-state";
import { SectionHeader } from "../components/iris/section-header/section-header";
import { useApi, useNow } from "../hooks";
import { routeHref } from "../routes";
import { LiveSearch } from "../ui/live-search";
import { ResultList, ResultSkeletons } from "../ui/result-list";

const STEPS = [
	{
		title: "A service publishes its document",
		body: "It serves its Agent Auth discovery document at /.well-known/agent-configuration on its own origin.",
	},
	{
		title: "The directory fetches and checks it",
		body: "The issuer must be that origin and the endpoints its own. Listings are checked again every few hours.",
	},
	{
		title: "Agents find it by intent",
		body: "An agent asks for what it needs done, or for a host, and gets the verified document back.",
	},
];

export default function Home() {
	const now = useNow();
	const [recent] = useApi("recent", (signal) => recentProviders(6, signal));

	return (
		<>
			<section
				className="relative isolate overflow-hidden"
				aria-labelledby="hero-title"
			>
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid w-full max-w-3xl gap-8 px-5 pt-16 pb-14 sm:px-8 sm:pt-24 sm:pb-20">
					<div className="grid gap-5">
						<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
							<span className="text-record" aria-hidden="true">
								●{" "}
							</span>
							Agent Auth directory
						</p>
						<h1
							id="hero-title"
							className="display text-[40px] text-ink sm:text-[56px]"
						>
							Find a service your agent can connect to
						</h1>
						<p className="max-w-[56ch] text-base leading-body text-ink-2 sm:text-lg">
							Every listing serves its own Agent Auth discovery document, and
							the directory checks it before listing it. Search by what you need
							done, or by host.
						</p>
					</div>
					<LiveSearch autoFocus />
				</div>
			</section>

			<section
				className="border-y border-line bg-surface/70 backdrop-blur-xs"
				aria-labelledby="how-title"
			>
				<div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
					<h2 id="how-title" className="sr-only">
						How it works
					</h2>
					<ol className="grid gap-8 sm:grid-cols-3 sm:gap-10">
						{STEPS.map((step, index) => (
							<li key={step.title} className="grid content-start gap-2">
								<span
									className="voice text-sm text-record tabular-nums"
									aria-hidden="true"
								>
									{String(index + 1).padStart(2, "0")}
								</span>
								<h3 className="text-heading font-semibold text-ink">
									{step.title}
								</h3>
								<p className="text-sm leading-body text-ink-2">{step.body}</p>
							</li>
						))}
					</ol>
				</div>
			</section>

			<section
				className="mx-auto grid w-full max-w-6xl gap-8 px-5 pt-14 sm:px-8 sm:pt-20"
				aria-labelledby="recent-title"
			>
				<SectionHeader
					id="recent-title"
					eyebrow="Recently verified"
					title="Listings checked most recently"
					description="Each passed its last check: the directory fetched its document and it still verified."
				/>
				{recent.status === "loading" && <ResultSkeletons count={3} />}
				{recent.status === "error" && (
					<EmptyState
						title="The listings did not load"
						description={recent.problem.message}
						action={
							<Button
								variant="secondary"
								size="sm"
								href={routeHref({ name: "home" })}
							>
								Reload
							</Button>
						}
					/>
				)}
				{recent.status === "done" && recent.value.length === 0 && (
					<EmptyState
						title="Nothing is listed yet"
						description="The first service to publish its discovery document and ask for a check will appear here."
						action={
							<Button
								variant="primary"
								size="sm"
								href={routeHref({ name: "submit", origin: "" })}
							>
								List a service
							</Button>
						}
					/>
				)}
				{recent.status === "done" && recent.value.length > 0 && (
					<ResultList
						providers={recent.value}
						now={now}
						label="Recently verified listings"
						columns
					/>
				)}
			</section>
		</>
	);
}
