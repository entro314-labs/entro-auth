import type {
	LineChartDatum,
	LineChartSeries,
} from "../../line-chart/line-chart";

/** One headline number with its change against the previous period. */
export interface MetricsSectionMetric {
	key: string;
	label: string;
	/** The value as shown, already formatted: "13,573", "6 min 21 s". */
	value: string;
	/**
	 * Percent change against the previous period, such as 12.4; null when there is nothing to compare
	 * with.
	 */
	change: number | null;
}

/**
 * Entrolytics for capydb.dev over the 14 days to 21 Oct 2026 (composed demo data, not real
 * traffic).
 */
const visitors = [
	438, 452, 433, 466, 484, 545, 596, 522, 531, 537, 442, 468, 512, 559,
];
const sessions = [
	514, 519, 487, 522, 555, 631, 691, 598, 609, 629, 509, 538, 590, 646,
];

export const metricsSectionSeries: LineChartSeries[] = [
	{ key: "visitors", label: "Visitors" },
	{ key: "sessions", label: "Sessions", area: false },
];

export const metricsSectionData: LineChartDatum[] = visitors.map((value, i) => {
	const day = 8 + i;
	const label = `${day} Oct`;
	return {
		key: `2026-10-${String(day).padStart(2, "0")}`,
		label: `${label} 2026`,
		axisLabel: i % 3 === 0 || i === visitors.length - 1 ? label : undefined,
		values: { visitors: value, sessions: sessions[i] },
	};
});

export const metricsSectionMetrics: MetricsSectionMetric[] = [
	{ key: "visitors", label: "Visitors", value: "6,985", change: 12.4 },
	{ key: "sessions", label: "Sessions", value: "8,038", change: 8.1 },
	{ key: "pageviews", label: "Pageviews", value: "50,282", change: -3.2 },
	{
		key: "duration",
		label: "Visit duration",
		value: "1 min 48 s",
		change: 5.7,
	},
];

export const metricsSectionRange = { start: "8 Oct", end: "21 Oct" };
