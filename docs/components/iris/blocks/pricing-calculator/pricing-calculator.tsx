"use client";

import { Check } from "lucide-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import { cn } from "../../lib/utils";
import { Slider } from "../../slider/slider";

export interface PricingMetric {
	id: string;
	label: string;
	min: number;
	max: number;
	step?: number;
	defaultValue: number;
	/** Formats the amount, such as `(value) => \`${value} GiB\``. */
	format?: (value: number) => string;
}

export interface PricingPlan {
	id: string;
	name: string;
	/** Price per month. Leave out for a plan priced on request. */
	price?: number;
	/** What the plan includes, by metric id. A metric left out is unlimited. */
	limits: Record<string, number>;
	/** A plan priced on request shows this instead of a price, such as "Contact us". */
	priceLabel?: string;
}

export interface PricingCalculatorProps {
	title?: string;
	description?: string;
	metrics: PricingMetric[];
	/** Cheapest first. */
	plans: PricingPlan[];
	currency?: string;
	/** The call to action on the recommended plan, given the plan. */
	action?: (plan: PricingPlan) => ReactNode;
	locale?: string;
	className?: string;
}

/**
 * Usage sliders that pick a plan: each slider sets an expected amount, the cheapest plan whose
 * limits cover all of them is recommended with its monthly price, and every other plan says why it
 * fits or which limit it misses. Pairs with PlanComparison for the full feature table.
 */
export function PricingCalculator({
	title = "Find your plan",
	description,
	metrics,
	plans,
	currency = "USD",
	action,
	locale = "en-US",
	className,
}: PricingCalculatorProps) {
	const uid = useId();
	const [usage, setUsage] = useState<Record<string, number>>(() =>
		Object.fromEntries(
			metrics.map((metric) => [metric.id, metric.defaultValue]),
		),
	);
	const money = new Intl.NumberFormat(locale, { style: "currency", currency });
	const either = new Intl.ListFormat(locale, { type: "disjunction" });
	const formatOf = (metric: PricingMetric, value: number) =>
		metric.format?.(value) ?? String(value);
	const misses = (plan: PricingPlan) =>
		metrics.filter((metric) => {
			const limit = plan.limits[metric.id];
			return limit !== undefined && (usage[metric.id] ?? 0) > limit;
		});
	const recommended = plans.find((plan) => misses(plan).length === 0);

	return (
		<section
			aria-labelledby={`${uid}-title`}
			className={cn(
				"grid min-w-0 gap-8 px-6 py-12 font-body text-ink md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
				className,
			)}
		>
			<div className="grid content-start gap-6">
				<div className="grid gap-2">
					<h2
						id={`${uid}-title`}
						className="m-0 font-display text-3xl leading-display font-medium tracking-display"
					>
						{title}
					</h2>
					{description ? (
						<p className="m-0 text-base leading-body text-ink-2">
							{description}
						</p>
					) : null}
				</div>
				{metrics.map((metric) => (
					<Slider
						key={metric.id}
						label={metric.label}
						min={metric.min}
						max={metric.max}
						step={metric.step ?? 1}
						value={usage[metric.id] ?? metric.defaultValue}
						onValueChange={(value: number) =>
							setUsage((current) => ({ ...current, [metric.id]: value }))
						}
						format={(value) => formatOf(metric, value)}
						showValue
					/>
				))}
			</div>
			<div className="grid content-start gap-3" aria-live="polite">
				{recommended ? (
					<div className="grid gap-3 rounded-card bg-surface p-5 shadow-raised">
						<span className="text-xs font-medium text-ink-2">Recommended</span>
						<div className="flex flex-wrap items-baseline justify-between gap-2">
							<span className="text-xl font-medium">{recommended.name}</span>
							<span className="text-xl font-medium tabular-nums">
								{recommended.price === undefined
									? (recommended.priceLabel ?? "Contact us")
									: money.format(recommended.price)}
								{recommended.price !== undefined ? (
									<span className="text-sm font-normal text-ink-2">
										{" "}
										/ month
									</span>
								) : null}
							</span>
						</div>
						<ul className="m-0 grid list-none gap-1.5 p-0 text-sm">
							{metrics.map((metric) => {
								const limit = recommended.limits[metric.id];
								return (
									<li key={metric.id} className="flex items-center gap-2">
										<Check
											size={15}
											strokeWidth={2}
											className="flex-none text-green"
											aria-hidden="true"
										/>
										<span className="text-ink-2">
											{formatOf(metric, usage[metric.id] ?? 0)} of{" "}
											{limit === undefined
												? "unlimited"
												: formatOf(metric, limit)}{" "}
											{metric.label.toLowerCase()}
										</span>
									</li>
								);
							})}
						</ul>
						{action ? <div className="mt-1">{action(recommended)}</div> : null}
					</div>
				) : (
					<div className="rounded-card bg-surface p-5 text-sm text-ink-2 shadow-card">
						No plan covers this much. Talk to us about a custom plan.
					</div>
				)}
				<ul className="m-0 grid list-none gap-1 p-0">
					{plans
						.filter((plan) => plan !== recommended)
						.map((plan) => {
							const missed = misses(plan);
							return (
								<li
									key={plan.id}
									className="flex flex-wrap items-baseline justify-between gap-2 rounded-control px-3 py-2 text-sm"
								>
									<span className="font-medium">{plan.name}</span>
									<span className="text-xs text-ink-2 tabular-nums">
										{missed.length
											? `Not enough ${either.format(missed.map((metric) => metric.label.toLowerCase()))}`
											: `Also fits · ${plan.price === undefined ? (plan.priceLabel ?? "Contact us") : `${money.format(plan.price)} / month`}`}
									</span>
								</li>
							);
						})}
				</ul>
			</div>
		</section>
	);
}

export default PricingCalculator;
