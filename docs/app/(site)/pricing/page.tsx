import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { StatusPill } from "@/components/iris/status-pill/status-pill";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { createMetadata } from "@/lib/metadata";
import { ComparePlans } from "./_components/compare-plans";
import type { Plan } from "./_components/plans";
import { plans } from "./_components/plans";

export const metadata: Metadata = createMetadata({
	title: "Pricing",
	description:
		"The Entro Auth framework is free and open source. Entro Auth Infrastructure, a hosted dashboard with audit logs and security detection, is in development; these are its planned plans.",
});

function SectionHead({
	id,
	title,
	aside,
}: {
	id?: string;
	title: string;
	aside?: ReactNode;
}) {
	return (
		<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 id={id} className="voice text-[20px] text-ink">
				{title}
			</h2>
			{aside}
		</div>
	);
}

const framework = [
	"MIT license",
	"Unlimited users",
	"Every auth feature and plugin",
	"Runs on your server and your database",
];

function PlanCard({ plan }: { plan: Plan }) {
	const featured = plan.name === "Pro";
	return (
		<article
			className={`flex flex-col rounded-surface p-6 ${featured ? "bg-surface shadow-raised" : "bg-canvas shadow-card"}`}
		>
			<header className="flex items-center justify-between gap-3">
				<h3 className="display text-[26px]">{plan.name}</h3>
				{featured ? (
					<span className="voice text-micro tracking-[0.1em] text-record uppercase">
						For production
					</span>
				) : null}
			</header>
			<p className="mt-2 min-h-[3em] text-sm leading-body text-ink-2">
				{plan.tagline}
			</p>
			<p className="mt-5 flex items-baseline gap-1.5 border-b border-line pb-5">
				<span className="display text-[44px] tabular-nums">{plan.price}</span>
				{plan.priceUnit ? (
					<span className="voice text-xs text-ink-2">{plan.priceUnit}</span>
				) : null}
			</p>
			<ul className="mt-5 grid flex-1 content-start gap-3">
				{plan.features.map((feature) => {
					const [main, note] =
						typeof feature === "string" ? [feature, null] : feature;
					return (
						<li
							key={main}
							className="grid grid-cols-[16px_1fr] gap-x-2.5 text-sm leading-body"
						>
							<span className="voice text-xs text-record" aria-hidden="true">
								+
							</span>
							<span className="text-ink">{main}</span>
							{note ? (
								<span className="col-start-2 text-xs leading-body text-ink-2">
									{note}
								</span>
							) : null}
						</li>
					);
				})}
			</ul>
			<div className="mt-6 flex min-h-control-md items-center">
				{plan.name === "Enterprise" ? (
					<Button href="/enterprise" variant="secondary" className="w-full">
						Contact sales
					</Button>
				) : (
					<StatusPill tone="orange">In development</StatusPill>
				)}
			</div>
		</article>
	);
}

/** Pricing: the free framework, then the planned Infrastructure plans and their full comparison. */
export default function PricingPage() {
	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] justify-items-start gap-6 px-8 pt-20 pb-16 max-[900px]:px-5 max-[900px]:pt-12">
					<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						Pricing
					</p>
					<h1 className="display max-w-[16ch] text-[64px] max-[900px]:text-[42px]">
						The framework is free. The dashboard is planned.
					</h1>
					<p className="max-w-[58ch] text-[17px] leading-[1.6] text-ink-2">
						Entro Auth is free and open source. The plans below are for Entro
						Auth Infrastructure, a hosted dashboard with audit logs, security
						detection and more for your self-hosted Entro Auth. It is in
						development: these prices are planned and you can’t sign up yet.
					</p>
				</div>
			</section>

			<section
				className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5"
				aria-labelledby="framework"
			>
				<SectionHead id="framework" title="Framework" />
				<div className="grid grid-cols-[1fr_auto] items-center gap-8 rounded-surface bg-surface p-7 shadow-card max-[900px]:grid-cols-1 max-[900px]:p-5">
					<div className="grid gap-4">
						<div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
							<h3 className="display text-[28px]">Entro Auth</h3>
							<p className="flex items-baseline gap-1.5">
								<span className="display text-[28px] tabular-nums">$0</span>
								<span className="voice text-xs text-ink-2">
									free and open source
								</span>
							</p>
						</div>
						<ul className="flex flex-wrap gap-x-6 gap-y-2">
							{framework.map((item) => (
								<li
									key={item}
									className="flex items-baseline gap-2 text-sm leading-body text-ink"
								>
									<span
										className="voice text-xs text-record"
										aria-hidden="true"
									>
										+
									</span>
									{item}
								</li>
							))}
						</ul>
					</div>
					<div className="flex flex-wrap gap-3">
						<Button href="/docs/installation" variant="primary">
							Get started
						</Button>
						<Button href="/products/framework" variant="secondary">
							Read about the framework
						</Button>
					</div>
				</div>
			</section>

			<section
				className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5"
				aria-labelledby="plans"
			>
				<SectionHead
					id="plans"
					title="Infrastructure plans"
					aside={
						<Badge tone="warning" variant="soft" size="sm">
							In development
						</Badge>
					}
				/>
				<div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
					{plans.map((plan) => (
						<PlanCard key={plan.name} plan={plan} />
					))}
				</div>
				<p className="mt-5 max-w-[72ch] text-sm leading-body text-ink-2">
					<span className="voice text-xs text-ink">What’s an audit log?</span>{" "}
					Any auth action the dashboard tracks, such as a sign-in, a password
					reset or an OTP check. Each action counts as one log.
				</p>
			</section>

			<section
				className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5"
				aria-labelledby="compare"
			>
				<SectionHead id="compare" title="Compare plans" />
				<ComparePlans />
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
				<SectionHead
					title="What the dashboard will show"
					aside={
						<Link
							href="/products/infrastructure"
							className="text-label text-accent-ink no-underline"
						>
							About Infrastructure
						</Link>
					}
				/>
				<p className="mb-6 max-w-[60ch] text-[15px] leading-body text-ink-2">
					A preview of the planned dashboard, built from the same components it
					will use. Every name and number in it is sample data.
				</p>
				<DashboardPreview />
			</section>

			<section className="border-t border-line">
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_auto] items-end gap-8 px-8 py-20 max-[900px]:grid-cols-1 max-[900px]:px-5">
					<div className="grid gap-4">
						<p className="voice text-micro tracking-[0.1em] text-record uppercase">
							Enterprise
						</p>
						<h2 className="display max-w-[20ch] text-[44px] max-[900px]:text-[34px]">
							Bespoke security or volume needs?
						</h2>
					</div>
					<div className="flex flex-wrap gap-3">
						<Button href="/enterprise" variant="secondary" size="lg">
							Contact sales
						</Button>
					</div>
				</div>
			</section>
		</>
	);
}
