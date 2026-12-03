import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "../../lib/utils";
import { LineChart } from "../../line-chart/line-chart";
import type {
	LineChartDatum,
	LineChartSeries,
} from "../../line-chart/line-chart";

import {
	metricsSectionData,
	metricsSectionMetrics,
	metricsSectionRange,
	metricsSectionSeries,
} from "./metrics-section-data";
import type { MetricsSectionMetric } from "./metrics-section-data";

export type { MetricsSectionMetric } from "./metrics-section-data";

export interface MetricsSectionProps {
	title?: string;
	/** The period the numbers cover, shown beside the title: `{ start: "8 Oct", end: "21 Oct" }`. */
	range?: { start: string; end: string };
	/** Up to four headline numbers, in a row of four (two on phones). */
	metrics?: MetricsSectionMetric[];
	/** The trend under the numbers. Leave `data` empty to show the empty state. */
	data?: LineChartDatum[];
	series?: LineChartSeries[];
	/** Names the chart for assistive technology. */
	chartLabel?: string;
	/** Shown in place of the chart when there are no points. */
	emptyLabel?: string;
	className?: string;
}

/**
 * A change against the previous period. It assumes higher is better, so a rise is green; the arrow
 * and the screen reader text carry the direction too, so it never rests on colour alone.
 */
function Change({ value }: { value: number | null }) {
	if (value === null) return null;
	const percent = Math.round(value * 10) / 10;
	const Icon = percent > 0 ? TrendingUp : TrendingDown;
	return (
		<span
			className={cn(
				"flex flex-none items-center gap-0.5 text-xs/4 tabular-nums",
				percent > 0 ? "text-green" : percent < 0 ? "text-red" : "text-ink-3",
			)}
		>
			{percent !== 0 && (
				<>
					<Icon size={14} strokeWidth={1.75} aria-hidden="true" />
					<span className="sr-only">{percent > 0 ? "Up by " : "Down by "}</span>
				</>
			)}
			{Math.abs(percent).toLocaleString("en-US")}%
			<span className="sr-only"> on the previous period</span>
		</span>
	);
}

/**
 * A metrics section for a dashboard or a public stats page: a title with the period it covers, a
 * ruled row of headline numbers each with its change, and the trend underneath as a line chart that
 * scrubs.
 */
export function MetricsSection({
	title = "Insights",
	range = metricsSectionRange,
	metrics = metricsSectionMetrics,
	data = metricsSectionData,
	series = metricsSectionSeries,
	chartLabel = "Visitors and sessions per day",
	emptyLabel = "No visits in this period yet.",
	className,
}: MetricsSectionProps) {
	return (
		<section
			className={cn(
				"@container/metrics w-full bg-page font-body tracking-body text-ink",
				className,
			)}
		>
			<div className="mx-auto max-w-[1120px] px-6 py-12 @max-[640px]/metrics:px-4">
				<div className="overflow-hidden rounded-card border border-line bg-surface">
					<h2 className="m-0 border-b border-line px-5 py-4 font-display text-2xl leading-display font-medium tracking-display">
						{title}
						{range && (
							<sup className="top-[-0.75em] ml-1.5 font-body text-xs font-medium tracking-body text-ink-3 tabular-nums">
								{range.start} – {range.end}
							</sup>
						)}
					</h2>
					<dl className="m-0 grid grid-cols-4 border-b border-line @max-[640px]/metrics:grid-cols-2">
						{metrics.map((metric, i) => (
							<div
								key={metric.key}
								className={cn(
									"flex flex-col justify-between gap-2 px-5 py-4",
									i % 4 !== 3 && "border-r border-line",
									"@max-[640px]/metrics:border-r-0 @max-[640px]/metrics:odd:border-r @max-[640px]/metrics:nth-[-n+2]:border-b",
								)}
							>
								<dt className="flex items-start justify-between gap-2 text-sm/4 text-ink-2">
									{metric.label}
									<Change value={metric.change} />
								</dt>
								<dd className="m-0 font-display text-xl leading-none font-medium tracking-display tabular-nums">
									{metric.value}
								</dd>
							</div>
						))}
					</dl>
					<div className="px-3 pt-4 pb-3">
						<LineChart
							label={chartLabel}
							data={data}
							series={series}
							height={240}
							emptyLabel={emptyLabel}
							categoryLabel="Day"
						/>
					</div>
				</div>
			</div>
		</section>
	);
}

export default MetricsSection;
