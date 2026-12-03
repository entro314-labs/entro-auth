import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { plans } from "../../../pricing/_components/plans";
import { DashboardTour } from "./dashboard-tour";

const capabilities = [
	{
		title: "Dashboard",
		swatch: "bg-ink",
		details: [
			"User and session management",
			"Organization overview",
			"Real-time analytics",
			"Team seats and RBAC",
		],
	},
	{
		title: "Audit logs",
		swatch: "bg-mark-amber",
		details: [
			"Automatic event capture",
			"Filterable log explorer",
			"Configurable retention",
			"Log drain to your SIEM",
		],
	},
	{
		title: "Security detection",
		swatch: "bg-mark-deep",
		details: [
			"Bot and abuse detection",
			"IP reputation scoring",
			"Email validation",
			"Behavioral analysis",
		],
	},
	{
		title: "Enterprise",
		swatch: "bg-mark-blue",
		details: [
			"Self-service SSO",
			"SCIM provisioning",
			"Directory sync",
			"Role-based access",
		],
	},
];

const steps = [
	{
		label: "Install the framework",
		text: "Self-hosted, runs on your database.",
	},
	{
		label: "Connect to the dashboard",
		text: "One config change to link your instance.",
	},
	{ label: "Monitor and manage", text: "Logs, alerts, users and team access." },
];

function SectionHead({ title, aside }: { title: string; aside?: ReactNode }) {
	return (
		<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 className="voice text-[20px] text-ink">{title}</h2>
			{aside}
		</div>
	);
}

/** The Infrastructure tab: the planned hosted dashboard, shown with sample data and marked in development. */
export function InfrastructureContent() {
	return (
		<>
			<section className="mx-auto grid max-w-[1120px] justify-items-start gap-7 px-8 pt-14 pb-14 max-[900px]:px-5 max-[900px]:pt-10">
				<p className="flex items-center gap-3">
					<span className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						Infrastructure
					</span>
					<Badge tone="warning" variant="soft" size="sm">
						In development
					</Badge>
				</p>
				<h1 className="display max-w-[18ch] text-[64px] max-[900px]:text-[42px]">
					Dashboard, security and audit logs for your auth.
				</h1>
				<p className="max-w-[60ch] text-[17px] leading-[1.6] text-ink-2">
					Managed infrastructure on top of the open-source framework: a
					dashboard, audit logs, security detection and more, without building
					them yourself. It is in development, so nothing here can be used yet,
					and the preview below uses sample data.
				</p>
				<div className="flex flex-wrap gap-3">
					<Button href="/pricing" variant="primary" size="lg">
						See planned pricing
					</Button>
					<Button href="/enterprise" variant="secondary" size="lg">
						Contact sales
					</Button>
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead
					title="Preview"
					aside={<span className="voice text-xs text-ink-2">sample data</span>}
				/>
				<DashboardTour />
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead title="What it covers" />
				<div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
					{capabilities.map((capability, index) => (
						<article
							key={capability.title}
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
									{capability.title}
								</h3>
							</header>
							<ul className="grid gap-2">
								{capability.details.map((detail) => (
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
					title="How it will work"
					aside={<span className="voice text-xs text-ink-2">planned</span>}
				/>
				<ol className="grid grid-cols-3 gap-x-12 max-[900px]:grid-cols-1">
					{steps.map((step, index) => (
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
					title="Plans"
					aside={
						<Link
							href="/pricing"
							className="text-label text-accent-ink no-underline"
						>
							Compare plans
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
