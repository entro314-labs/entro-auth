import type { ReactNode } from "react";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { Link } from "@/components/locale-link";
import type { Dictionary } from "@/lib/dictionaries";
import type { Plan } from "@/lib/plans";
import { DashboardTour } from "./dashboard-tour";

type InfrastructureWords = Dictionary["products"]["infrastructure"];

const capabilities = [
	{ key: "dashboard", swatch: "bg-ink" },
	{ key: "auditLogs", swatch: "bg-mark-amber" },
	{ key: "security", swatch: "bg-mark-deep" },
	{ key: "enterprise", swatch: "bg-mark-blue" },
] as const;

function SectionHead({ title, aside }: { title: string; aside?: ReactNode }) {
	return (
		<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 className="voice text-[20px] text-ink">{title}</h2>
			{aside}
		</div>
	);
}

/** The Infrastructure tab: the planned hosted dashboard, shown with sample data and marked in development. */
export function InfrastructureContent({
	t,
	plans,
}: {
	t: InfrastructureWords;
	plans: readonly Plan[];
}) {
	return (
		<>
			<section className="mx-auto grid max-w-[1120px] justify-items-start gap-7 px-8 pt-14 pb-14 max-[900px]:px-5 max-[900px]:pt-10">
				<p className="flex items-center gap-3">
					<span className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						{t.eyebrow}
					</span>
					<Badge tone="warning" variant="soft" size="sm">
						{t.inDevelopment}
					</Badge>
				</p>
				<h1 className="display max-w-[18ch] text-[64px] max-[900px]:text-[42px]">
					{t.title}
				</h1>
				<p className="max-w-[60ch] text-[17px] leading-[1.6] text-ink-2">
					{t.lead}
				</p>
				<div className="flex flex-wrap gap-3">
					<Button href="/pricing" variant="primary" size="lg">
						{t.pricing}
					</Button>
					<Button href="/enterprise" variant="secondary" size="lg">
						{t.contactSales}
					</Button>
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead
					title={t.preview}
					aside={
						<span className="voice text-xs text-ink-2">{t.sampleData}</span>
					}
				/>
				<DashboardTour />
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead title={t.coversTitle} />
				<div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
					{capabilities.map((capability, index) => (
						<article
							key={capability.key}
							className="grid content-start gap-4 rounded-surface bg-surface p-5 shadow-card"
						>
							<header className="flex items-center gap-3 border-b border-line pb-3">
								<span className="voice text-xs text-record">
									{String(index + 1).padStart(2, "0")}
								</span>
								<span
									className={`size-3 rounded-[3px] ${capability.swatch}`}
									aria-hidden="true"
								/>
								<h3 className="text-label font-semibold text-ink">
									{t.capabilities[capability.key].title}
								</h3>
							</header>
							<ul className="grid gap-2">
								{t.capabilities[capability.key].details.map((detail) => (
									<li key={detail} className="text-sm leading-body text-ink-2">
										{detail}
									</li>
								))}
							</ul>
						</article>
					))}
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead
					title={t.howTitle}
					aside={<span className="voice text-xs text-ink-2">{t.planned}</span>}
				/>
				<ol className="grid grid-cols-3 gap-x-12 max-[900px]:grid-cols-1">
					{t.steps.map((step, index) => (
						<li
							key={step.label}
							className="grid grid-cols-[40px_1fr] items-baseline gap-x-3 gap-y-1 border-b border-line py-4"
						>
							<span className="voice text-xs text-record">
								{String(index + 1).padStart(2, "0")}
							</span>
							<span className="text-[15px] font-medium text-ink">
								{step.label}
							</span>
							<span className="col-start-2 text-sm leading-body text-ink-2">
								{step.text}
							</span>
						</li>
					))}
				</ol>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
				<SectionHead
					title={t.plansTitle}
					aside={
						<Link
							href="/pricing"
							className="text-label text-accent-ink no-underline"
						>
							{t.comparePlans}
						</Link>
					}
				/>
				<ul className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
					{plans.map((plan) => (
						<li
							key={plan.name}
							className="grid gap-2 rounded-surface bg-canvas p-5 shadow-card"
						>
							<span className="text-label font-semibold text-ink">
								{plan.name}
							</span>
							<span className="flex items-baseline gap-1.5">
								<span className="display text-[32px] tabular-nums">
									{plan.price}
								</span>
								{plan.priceUnit ? (
									<span className="voice text-xs text-ink-2">
										{plan.priceUnit}
									</span>
								) : null}
							</span>
							<span className="text-sm leading-body text-ink-2">
								{plan.tagline}
							</span>
						</li>
					))}
				</ul>
			</section>
		</>
	);
}
