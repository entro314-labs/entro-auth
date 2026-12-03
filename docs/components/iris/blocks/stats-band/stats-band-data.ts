/**
 * A small visual that proves the number beside it. Every kind is optional; a stat without one is
 * just the number.
 *
 * - `trend`: a sparkline of a series, oldest first, such as twelve monthly totals.
 * - `uptime`: one bar per day as a percentage. Full days are full height; a day with downtime is
 *   visibly shorter.
 * - `distribution`: a histogram of equal width bins across `0..max`, with the bars below `marker`
 *   (the median) inked.
 * - `map`: a dotted world with a dot lit for each [longitude, latitude] point.
 */
export type StatVisual =
	| { kind: "trend"; values: number[] }
	| { kind: "uptime"; days: number[] }
	| { kind: "distribution"; bins: number[]; max: number; marker: number }
	| { kind: "map"; points: Array<[number, number]> };

export interface Stat {
	/** The final number. The band counts up to it. */
	value: number;
	/** Text before the number, such as "€". */
	prefix?: string;
	/** Text after the number, such as "%", "ms", or "+". */
	suffix?: string;
	/** Digits after the decimal point. Defaults to 0. */
	decimals?: number;
	/**
	 * `compact` shortens large numbers to 2.3M or 12K. The unit renders like a suffix. Defaults to
	 * `standard`.
	 */
	notation?: "standard" | "compact";
	label: string;
	/** One short supporting line under the number. */
	detail?: string;
	/**
	 * One line of context that replaces the detail while the stat is hovered or focused, such as "Up
	 * from 41% last year".
	 */
	context?: string;
	/** A tiny chart that draws in after the number lands. */
	visual?: StatVisual;
}

/**
 * 90 days of feed health, oldest first: the share of sources fetched each day, with two days of
 * failed fetches.
 */
const feedDays = Array.from({ length: 90 }, (_, day) =>
	day === 51 ? 99.24 : day === 23 ? 99.93 : 100,
);

/** The countries of ErmisAI's 10 article languages as [longitude, latitude]. */
const languages: Array<[number, number]> = [
	[-0.1, 51.5],
	[23.7, 38],
	[12.5, 41.9],
	[-3.7, 40.4],
	[-9.1, 38.7],
	[21, 52.2],
	[18, 59.3],
	[12.6, 55.7],
	[10.75, 59.9],
	[24.9, 60.2],
];

/** Sample stats: one week on an ErmisAI newsroom desk. */
export const stats: Stat[] = [
	{
		value: 46,
		label: "Stories on the desk today",
		detail: "Aegean evening desk",
		context: "18 of 20 delivered, 3 queued",
		visual: {
			kind: "trend",
			values: [31, 28, 35, 40, 33, 38, 42, 37, 44, 39, 41, 46],
		},
	},
	{
		value: 342,
		label: "Sources monitored",
		detail: "Of 350 on the Pro plan",
		context: "Two days with failed fetches in 90 days",
		visual: { kind: "uptime", days: feedDays },
	},
	{
		value: 2,
		suffix: "min",
		label: "From signal to draft",
		detail: "Median across today's stories",
		context: "The desk decides what runs",
		visual: {
			kind: "distribution",
			bins: [3, 9, 17, 22, 16, 11, 8, 5, 4, 3, 2, 1.5, 1, 0.8, 0.6, 0.4],
			max: 8,
			marker: 2,
		},
	},
	{
		value: 10,
		label: "Article languages",
		detail: "Read and written on one desk",
		context: "Greek, Italian and Polish among them",
		visual: { kind: "map", points: languages },
	},
];
