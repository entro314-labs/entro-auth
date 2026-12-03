"use client";

import {
	AnimatePresence,
	animate,
	motion,
	useInView,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useSpring,
	useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import {
	useCallback,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent, Ref } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export interface LineChartSeries {
	/**
	 * Stable identity. A series keeps its line across data changes, so switching ranges morphs the
	 * path instead of redrawing it.
	 */
	key: string;
	/** Name in the legend, the tooltip, and the data table. */
	label: string;
	/** Any CSS color. Defaults to the accent for the first series, then quieter neutral steps. */
	color?: string;
	/** Draws a dashed stroke, useful for a previous period or a target. */
	dashed?: boolean;
	/**
	 * Fills the area under the line with a faint tint of its color. Defaults to true for the first
	 * series.
	 */
	area?: boolean;
}

export interface LineChartDatum {
	/** Stable identity, such as an ISO date. */
	key: string;
	/** Full label for the tooltip and screen readers, such as "Tue, Sep 15". */
	label: string;
	/** Short label on the x axis, such as "Sep 15". Leave it out to keep the axis quiet at that point. */
	axisLabel?: string;
	/** One value per series key. A missing value counts as zero. */
	values: Record<string, number | undefined>;
}

export interface LineChartForecastPoint {
	/** Stable identity, such as an ISO date. */
	key: string;
	/** Full label for the tooltip and screen readers. */
	label: string;
	/** Short label on the x axis. Leave it out to keep the axis quiet at that point. */
	axisLabel?: string;
	/** Lowest value the first series is likely to reach. */
	low: number;
	/** Highest value the first series is likely to reach. */
	high: number;
}

/**
 * Use a line chart for one or more measures over time, when the shape of the trend matters more
 * than any single value.
 */
/** The chart's own words, for an interface that is not in English. Values arrive formatted. */
export interface LineChartLabels {
	/** Shown over the plot when every series is toggled off. */
	chooseSeries: string;
	/** Announced while `loading`. */
	loading: string;
	/** Names the plot's slider, given the chart's label and `categoryLabel`. */
	explore: (label: string, category: string) => string;
	/** The slider's value at rest: how many series are on. */
	seriesShown: (visible: number, total: number) => string;
	/** A span between two points or two values: "Jan 1 to Mar 31", "1.2K to 1.8K". */
	range: (from: string, to: string) => string;
	/** One series' last value in the summary. */
	latest: (series: string, value: string) => string;
	/** A forecast point's row header and the tooltip's forecast line, given a point or series name. */
	forecast: (name: string) => string;
	/** The slider's value on a forecast point. */
	forecastAt: (point: string, range: string, odds: string) => string;
	/** The summary's forecast sentence. */
	forecastBy: (series: string, point: string, range: string) => string;
	/** The baseline, announced and in the summary. */
	measuredFrom: (point: string) => string;
	/** The tooltip's baseline row label. */
	versus: (point: string) => string;
	/** The slider's change against the baseline. */
	against: (change: string, point: string) => string;
}

const defaultLabels: LineChartLabels = {
	chooseSeries: "Choose a series to show",
	loading: "Loading",
	explore: (label, category) =>
		`${label}, explore by ${category.toLowerCase()}`,
	seriesShown: (visible, total) => `${visible} of ${total} series shown`,
	range: (from, to) => `${from} to ${to}`,
	latest: (series, value) => `${series}, latest ${value}`,
	forecast: (name) => `${name}, forecast`,
	forecastAt: (point, range, odds) => `${point}: forecast ${range}. ${odds}.`,
	forecastBy: (series, point, range) =>
		`Forecast for ${series} by ${point}: ${range}.`,
	measuredFrom: (point) => `Measured from ${point}`,
	versus: (point) => `vs ${point}`,
	against: (change, point) => `${change} against ${point}`,
};

export interface LineChartProps {
	data: LineChartDatum[];
	series: LineChartSeries[];
	/** What is measured, such as "Signups". Names the chart for assistive technology. */
	label: string;
	/** Unit after each value in the tooltip, such as "ms". */
	unit?: string;
	/** Plot height in pixels. The width follows the container. */
	height?: number;
	/** Formats values in the tooltip and data table. */
	formatValue?: (value: number, series: LineChartSeries) => string;
	/** Formats the value axis. Defaults to a compact number, such as 1.2K. */
	formatTick?: (value: number) => string;
	/** Controlled hidden series keys. */
	hiddenSeries?: string[];
	defaultHiddenSeries?: string[];
	onHiddenSeriesChange?: (hidden: string[]) => void;
	/**
	 * Called as the crosshair moves, and with null when it leaves. Use it to drive a headline
	 * readout.
	 */
	onActiveChange?: (index: number | null, datum: LineChartDatum | null) => void;
	/** Keeps the current lines on screen, dimmed, while the next range loads. */
	loading?: boolean;
	/** Shown when there are no points. */
	emptyLabel?: string;
	/** Series toggles above the plot. Shown by default when there is more than one series. */
	legend?: boolean;
	/** Header of the first column in the data table read by screen readers. */
	categoryLabel?: string;
	/** Smooth monotone curves that never swing past the data, or straight segments. */
	curve?: "smooth" | "linear";
	/**
	 * Points after the last datum, drawn as a band of likely values for the first series that widens
	 * and fades as it runs out. The crosshair reads each range; `onActiveChange` reports these points
	 * by their index after the data, with a null datum.
	 */
	forecast?: LineChartForecastPoint[];
	/** Marks where the data ends and the forecast begins. */
	todayLabel?: string;
	/** Words for how far a forecast point can be trusted, from its place in the forecast (0 to 1]. */
	forecastOdds?: (share: number) => string;
	/**
	 * Index of the datum the first series is measured from. Later points shade above or below its
	 * level, earlier ones step back; a click or Enter on the plot moves it. Set this or
	 * `defaultBaseline` to turn the comparison on.
	 */
	baseline?: number;
	/** Baseline index when uncontrolled. */
	defaultBaseline?: number;
	/** Called with the datum a click or Enter makes the baseline. */
	onBaselineChange?: (index: number, datum: LineChartDatum) => void;
	labels?: Partial<LineChartLabels>;
	ref?: Ref<HTMLElement>;
	className?: string;
}

type Point = [x: number, value: number];
interface Track {
	shape: Point[];
	presence: number;
	fade: { stop: () => void } | null;
}

const { spring, duration, ease } = motionTokens;
/**
 * Motion drops inherited velocity on time-defined springs, so values that retarget mid-flight run
 * the same springs written as stiffness and damping.
 */
const physical = (
	{ visualDuration, bounce }: { visualDuration: number; bounce: number },
	restDelta = 0.001,
) => {
	const root = (2 * Math.PI) / (visualDuration * 1.2);
	return {
		type: "spring" as const,
		stiffness: root * root,
		damping: 2 * (1 - bounce) * root,
		restDelta,
		restSpeed: restDelta * 2,
	};
};
const settle = physical(spring.smooth);
const glide = physical(spring.snappy, 0.0001);
const follow = {
	stiffness: glide.stiffness,
	damping: glide.damping,
	restDelta: 0.01,
};
const draw = {
	duration: duration.considered * 1.75,
	ease: [...ease.inOut],
} as const;
const fadeFast = {
	duration: duration.instant,
	ease: [...ease.standard],
} as const;

/** Room above the top gridline, and the gap between the crosshair and its tooltip. */
const TOP = 12,
	GAP = 14;
const PALETTE = [
	"var(--accent)",
	"color-mix(in oklab, var(--ink) 46%, var(--surface))",
	"color-mix(in oklab, var(--ink) 26%, var(--surface))",
];
const grouped = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat("en-US", {
	notation: "compact",
	maximumFractionDigits: 1,
});
const clamp = (value: number, low: number, high: number) =>
	Math.min(high, Math.max(low, value));
const colorOf = (series: LineChartSeries, index: number) =>
	series.color ?? PALETTE[Math.min(index, PALETTE.length - 1)];
const clean = (value: number) => Number(value.toPrecision(12));

/**
 * Clean gridlines: the smallest step of 1, 2, 2.5, or 5 that covers the data in four rows or fewer,
 * from zero unless the data dips below it.
 */
function niceScale(low: number, high: number) {
	const lo = Math.min(0, low),
		hi = Math.max(high, lo + 1);
	const span = hi - lo,
		magnitude = 10 ** Math.floor(Math.log10(span / 4));
	for (const factor of [1, 2, 2.5, 5, 10]) {
		const step = factor * magnitude,
			bottom = Math.floor(lo / step) * step,
			top = Math.ceil(hi / step) * step;
		if ((top - bottom) / step <= 4 + 1e-9) {
			const ticks: number[] = [];
			for (let value = bottom; value <= top + step / 2; value += step)
				ticks.push(clean(value));
			return { min: clean(bottom), max: clean(top), ticks };
		}
	}
	return { min: lo, max: hi, ticks: [lo, hi] };
}

/**
 * The line through every value, sampled densely on x from 0 to 1 in data units. Monotone cubic
 * tangents keep a smooth curve from swinging past the data.
 */
function curveFor(values: number[], smooth: boolean): Point[] {
	if (values.length === 0) return [];
	if (values.length === 1)
		return [
			[0, values[0]!],
			[1, values[0]!],
		];
	const last = values.length - 1,
		step = 1 / last;
	if (!smooth) return values.map((value, index) => [index * step, value]);
	const slopes = values
		.slice(1)
		.map((value, index) => (value - values[index]!) / step);
	const tangents = values.map((_, index) =>
		index === 0 || index === last
			? 0
			: (Math.sign(slopes[index - 1]!) + Math.sign(slopes[index]!)) *
					Math.min(
						Math.abs(slopes[index - 1]!),
						Math.abs(slopes[index]!),
						Math.abs(slopes[index - 1]! + slopes[index]!) / 4,
					) || 0,
	);
	if (last > 1) {
		tangents[0] = (3 * slopes[0]! - tangents[1]!) / 2;
		tangents[last] = (3 * slopes[last - 1]! - tangents[last - 1]!) / 2;
	} else {
		tangents[0] = slopes[0]!;
		tangents[1] = slopes[0]!;
	}
	const samples = Math.max(1, Math.min(16, Math.round(192 / last)));
	const points: Point[] = [];
	for (let index = 0; index < last; index++) {
		const low = Math.min(values[index]!, values[index + 1]!),
			high = Math.max(values[index]!, values[index + 1]!);
		for (let sample = 0; sample < samples; sample++) {
			const t = sample / samples,
				t2 = t * t,
				t3 = t2 * t;
			const value =
				(2 * t3 - 3 * t2 + 1) * values[index]! +
				(t3 - 2 * t2 + t) * step * tangents[index]! +
				(3 * t2 - 2 * t3) * values[index + 1]! +
				(t3 - t2) * step * tangents[index + 1]!;
			points.push([(index + t) * step, clamp(value, low, high)]);
		}
	}
	points.push([1, values[last]!]);
	return points;
}

/** Value of a sampled line at x, straight between samples. */
function valueAt(shape: Point[], x: number) {
	if (!shape.length) return 0;
	let low = 0,
		high = shape.length - 1;
	if (x <= shape[low]![0]) return shape[low]![1];
	if (x >= shape[high]![0]) return shape[high]![1];
	while (high - low > 1) {
		const middle = (low + high) >> 1;
		if (shape[middle]![0] < x) low = middle;
		else high = middle;
	}
	const [x0, y0] = shape[low]!,
		[x1, y1] = shape[high]!;
	return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/** Tracks are mutable animation state read by the painter, never by render. */
const update = (track: Track, patch: Partial<Track>) =>
	Object.assign(track, patch);

const grid = Array.from({ length: 241 }, (_, index) => index / 240);

const subscribeNothing = () => () => {};
/**
 * Reduced motion is only known in the browser, so the first client render matches the server before
 * it takes effect.
 */
function useReducedMotionSafe() {
	const hydrated = useSyncExternalStore(
		subscribeNothing,
		() => true,
		() => false,
	);
	return !!useReducedMotion() && hydrated;
}

interface Scale {
	min: MotionValue<number>;
	max: MotionValue<number>;
}
function useRowY(value: number, scale: Scale, height: number) {
	return useTransform(() => {
		const span = scale.max.get() - scale.min.get() || 1;
		return (
			Math.round(
				TOP + (1 - (value - scale.min.get()) / span) * (height - TOP),
			) + 0.5
		);
	});
}

/** A gridline rides the scale, so a taller range slides it down while new rows fade in above. */
function Gridline({
	value,
	scale,
	height,
}: {
	value: number;
	scale: Scale;
	height: number;
}) {
	const y = useRowY(value, scale, height);
	return (
		<motion.line
			className="stroke-line stroke-1 [shape-rendering:crispEdges]"
			x1={0}
			x2="100%"
			y1={y}
			y2={y}
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0, transition: fadeFast }}
			transition={{ duration: duration.standard, ease: [...ease.standard] }}
		/>
	);
}

function TickLabel({
	value,
	scale,
	height,
	format,
}: {
	value: number;
	scale: Scale;
	height: number;
	format: (value: number) => string;
}) {
	const y = useRowY(value, scale, height);
	return (
		<motion.span
			className="pointer-events-none absolute top-0 left-[10px] block h-0 whitespace-nowrap"
			style={{ y }}
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0, transition: fadeFast }}
			transition={{ duration: duration.standard, ease: [...ease.standard] }}
		>
			<span className="block -translate-y-1/2 text-(length:--text-xs) leading-none text-ink-3 tabular-nums">
				{format(value)}
			</span>
		</motion.span>
	);
}

/**
 * Axis labels that fit: at most one per 76 pixels, counted back from the latest so the newest date
 * always shows.
 */
function axisPicks(data: Array<{ axisLabel?: string }>, width: number) {
	const labeled = data.flatMap((item, index) =>
		item.axisLabel ? [index] : [],
	);
	if (!width || !labeled.length) return [];
	const room = Math.max(2, Math.floor(width / 76));
	const stride = Math.ceil(labeled.length / room);
	return labeled
		.toReversed()
		.filter((_, rank) => rank % stride === 0)
		.toReversed();
}

const DEFAULT_FORMAT_TICK: NonNullable<LineChartProps["formatTick"]> = (
	value,
) => compact.format(value);
const DEFAULT_ODDS: NonNullable<LineChartProps["forecastOdds"]> = (share) =>
	share < 0.34 ? "Likely" : share < 0.7 ? "Possible" : "A long shot";

export function LineChart({
	data,
	series,
	label,
	unit = "",
	height = 220,
	formatValue,
	formatTick = DEFAULT_FORMAT_TICK,
	hiddenSeries,
	defaultHiddenSeries,
	onHiddenSeriesChange,
	onActiveChange,
	loading = false,
	emptyLabel = "No data for this range",
	legend,
	categoryLabel = "Date",
	curve = "smooth",
	forecast,
	todayLabel = "Today",
	forecastOdds = DEFAULT_ODDS,
	baseline,
	defaultBaseline,
	onBaselineChange,
	labels: givenLabels,
	ref,
	className,
}: LineChartProps) {
	const labels = { ...defaultLabels, ...givenLabels };
	const reduced = useReducedMotionSafe();
	const figure = useRef<HTMLElement>(null);
	const plot = useRef<HTMLDivElement>(null);
	const tip = useRef<HTMLDivElement>(null);
	const clip = useRef<SVGRectElement>(null);
	const crosshair = useRef<SVGLineElement>(null);
	const lines = useRef(new Map<string, SVGPathElement>());
	const areas = useRef(new Map<string, SVGPathElement>());
	const dots = useRef(new Map<string, SVGCircleElement>());
	const groups = useRef(new Map<string, SVGGElement>());
	const band = useRef<SVGPathElement>(null);
	const reader = useRef<SVGGElement>(null);
	const shades = useRef<Array<SVGPathElement | null>>([]);
	const above = useRef<SVGRectElement>(null);
	const below = useRef<SVGRectElement>(null);
	const before = useRef<SVGRectElement>(null);
	const after = useRef<SVGRectElement>(null);
	const level = useRef<SVGLineElement>(null);
	const post = useRef<SVGLineElement>(null);
	const seatDot = useRef<SVGCircleElement>(null);
	useImperativeHandle(ref, () => figure.current!);
	const inView = useInView(figure, { once: true, amount: 0.3 });
	const uid = `line${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const last = data.length - 1;
	const empty = data.length === 0;
	// A forecast runs on past the data: `span` is the index of the final point on the x axis, and the data fills `dataShare` of the width.
	const ahead = empty ? [] : (forecast ?? []);
	const span = last + ahead.length;
	const dataShare = span > 0 ? last / span : 1;
	const axis = ahead.length ? [...data, ...ahead] : data;

	// The baseline, controlled or not, always on a datum.
	const [ownBaseline, setOwnBaseline] = useState(defaultBaseline);
	const anchor = baseline ?? ownBaseline;
	const anchorAt =
		empty || anchor === undefined ? null : clamp(Math.round(anchor), 0, last);
	const comparing = anchorAt !== null;
	const choose = (at: number) => {
		if (!comparing) return;
		const next = clamp(at, 0, last);
		if (baseline === undefined) setOwnBaseline(next);
		onBaselineChange?.(next, data[next]!);
	};

	// Hidden series, controlled or not.
	const [ownHidden, setOwnHidden] = useState<string[]>(
		defaultHiddenSeries ?? [],
	);
	const hidden = hiddenSeries ?? ownHidden;
	const toggle = (key: string) => {
		const next = hidden.includes(key)
			? hidden.filter((item) => item !== key)
			: [...hidden, key];
		if (hiddenSeries === undefined) setOwnHidden(next);
		onHiddenSeriesChange?.(next);
	};
	const visible = series.filter((item) => !hidden.includes(item.key));
	const showLegend = legend ?? series.length > 1;

	// Each series becomes a dense curve in data units; the scale fits only the series on show.
	const signature = `${curve}|${series.map((item) => item.key).join(",")}|${data.map((item) => `${item.key}:${series.map((line) => item.values[line.key] ?? 0).join(",")}`).join(";")}`;
	const targets = useMemo(
		() =>
			new Map(
				series.map((line) => [
					line.key,
					curveFor(
						data.map((item) => item.values[line.key] ?? 0),
						curve === "smooth",
					),
				]),
			),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[signature],
	);
	let low = Infinity,
		high = -Infinity;
	for (const line of visible)
		for (const item of data) {
			const value = item.values[line.key] ?? 0;
			low = Math.min(low, value);
			high = Math.max(high, value);
		}
	if (series[0] && !hidden.includes(series[0].key))
		for (const point of ahead) {
			low = Math.min(low, point.low);
			high = Math.max(high, point.high);
		}
	const range = Number.isFinite(low) ? niceScale(low, high) : null;
	const [steady, setSteady] = useState(() => range ?? niceScale(0, 100));
	if (range && (range.min !== steady.min || range.max !== steady.max))
		setSteady(range);
	const scale = {
		min: useMotionValue(steady.min),
		max: useMotionValue(steady.max),
	};

	// Scrubbing: a new range lets go of the crosshair.
	const [active, setActive] = useState<number | null>(null);
	const [seenSignature, setSeenSignature] = useState(signature);
	if (seenSignature !== signature) {
		setSeenSignature(signature);
		setActive(null);
	}
	const index = active === null || empty ? null : Math.min(active, span);
	const scrubbing = index !== null;
	const inForecast = index !== null && index > last;

	const width = useRef(0);
	const [plotWidth, setPlotWidth] = useState(0);
	const tipSize = useRef({ w: 0, h: 0 });
	const tracks = useRef(new Map<string, Track>());
	const drawn = useMotionValue(0);
	const cursor = useMotionValue(1);
	const seat = useMotionValue(anchorAt ?? 0);
	const tipTargetX = useMotionValue(0),
		tipTargetY = useMotionValue(0);
	const tipSpringX = useSpring(tipTargetX, follow),
		tipSpringY = useSpring(tipTargetY, follow);
	const live = useRef({
		series,
		hidden,
		ahead,
		dataShare,
		last,
		comparing,
		smooth: curve === "smooth",
	});
	useLayoutEffect(() => {
		live.current = {
			series,
			hidden,
			ahead,
			dataShare,
			last,
			comparing,
			smooth: curve === "smooth",
		};
	});

	// One writer for every drawn attribute: morphs, toggles, the scale, the crosshair, and the measured size all repaint through here.
	const paint = useCallback(() => {
		const w = width.current;
		if (!w) return;
		const lo = scale.min.get(),
			extent = scale.max.get() - lo || 1;
		const toY = (value: number) =>
			TOP + (1 - (value - lo) / extent) * (height - TOP);
		const at = cursor.get();
		const now = live.current;
		// The data fills the width up to `dw`; a forecast takes the rest.
		const dw = w * now.dataShare;
		const onData = now.dataShare ? Math.min(1, at / now.dataShare) : 0;
		const dotYs: number[] = [];
		for (const [order, line] of live.current.series.entries()) {
			const track = tracks.current.get(line.key);
			if (!track) continue;
			const p = track.presence;
			const y = (value: number) => toY(lo + (value - lo) * p);
			const path = track.shape.length
				? `M${track.shape.map(([x, value]) => `${(x * dw).toFixed(1)},${y(value).toFixed(1)}`).join("L")}`
				: "";
			lines.current.get(line.key)?.setAttribute("d", path);
			areas.current
				.get(line.key)
				?.setAttribute("d", path ? `${path}L${dw},${height}L0,${height}Z` : "");
			const group = groups.current.get(line.key);
			if (group) group.style.opacity = String(p);
			const dot = dots.current.get(line.key);
			if (dot && track.shape.length) {
				const cy = y(valueAt(track.shape, onData));
				dot.setAttribute("cx", (at * w).toFixed(1));
				dot.setAttribute("cy", cy.toFixed(1));
				if (p > 0.5 && at <= now.dataShare) dotYs.push(cy);
			}
			if (order !== 0 || !track.shape.length) continue;
			// The forecast band leaves the last datum and fans out to each point's low and high; the reader spans it under the crosshair.
			if (now.ahead.length) {
				const seam = valueAt(track.shape, 1);
				const upper = curveFor(
					[seam, ...now.ahead.map((point) => point.high)],
					now.smooth,
				);
				const lower = curveFor(
					[seam, ...now.ahead.map((point) => point.low)],
					now.smooth,
				);
				const bx = (x: number) => (dw + x * (w - dw)).toFixed(1);
				band.current?.setAttribute(
					"d",
					`M${upper.map(([x, value]) => `${bx(x)},${y(value).toFixed(1)}`).join("L")}L${lower
						.toReversed()
						.map(([x, value]) => `${bx(x)},${y(value).toFixed(1)}`)
						.join("L")}Z`,
				);
				if (reader.current && at > now.dataShare) {
					const t = (at - now.dataShare) / (1 - now.dataShare);
					const top = y(valueAt(upper, t)),
						bottom = y(valueAt(lower, t));
					reader.current.setAttribute(
						"transform",
						`translate(${(at * w).toFixed(1)} 0)`,
					);
					for (const [part, mark] of [...reader.current.children].entries()) {
						const edge = part === 1 ? top : part === 2 ? bottom : null;
						mark.setAttribute("y1", (edge ?? top).toFixed(1));
						mark.setAttribute("y2", (edge ?? bottom).toFixed(1));
					}
					if (p > 0.5) dotYs.push((top + bottom) / 2);
				}
			}
			// The baseline: a level from the chosen datum, the line above it and below it shaded apart, the line before it stepped back.
			if (now.comparing) {
				const from = now.last > 0 ? seat.get() / now.last : 0;
				const sx = from * dw;
				const ly = y(valueAt(track.shape, from));
				const shape = `${path}L${dw},${ly.toFixed(1)}L0,${ly.toFixed(1)}Z`;
				for (const shade of shades.current) shade?.setAttribute("d", shape);
				above.current?.setAttribute("x", sx.toFixed(1));
				above.current?.setAttribute("height", Math.max(0, ly + 16).toFixed(1));
				below.current?.setAttribute("x", sx.toFixed(1));
				below.current?.setAttribute("y", ly.toFixed(1));
				before.current?.setAttribute("width", Math.max(0, sx + 8).toFixed(1));
				after.current?.setAttribute("x", sx.toFixed(1));
				level.current?.setAttribute("x1", sx.toFixed(1));
				level.current?.setAttribute("x2", dw.toFixed(1));
				level.current?.setAttribute("y1", ly.toFixed(1));
				level.current?.setAttribute("y2", ly.toFixed(1));
				post.current?.setAttribute("x1", sx.toFixed(1));
				post.current?.setAttribute("x2", sx.toFixed(1));
				post.current?.setAttribute("y1", ly.toFixed(1));
				seatDot.current?.setAttribute("cx", sx.toFixed(1));
				seatDot.current?.setAttribute("cy", ly.toFixed(1));
			}
		}
		clip.current?.setAttribute("width", String(drawn.get() * (w + 16)));
		const cx = Math.round(at * w) + 0.5;
		crosshair.current?.setAttribute("x1", String(cx));
		crosshair.current?.setAttribute("x2", String(cx));
		// The tooltip sits beside the crosshair, flips sides before it would leave the plot, and centres on the points it describes.
		const { w: tw, h: th } = tipSize.current;
		let x = cx + GAP;
		if (x + tw > w) x = cx - GAP - tw;
		tipTargetX.set(clamp(x, 0, Math.max(0, w - tw)));
		const middle = dotYs.length
			? dotYs.reduce((sum, value) => sum + value, 0) / dotYs.length
			: height / 2;
		tipTargetY.set(clamp(middle - th / 2, 0, Math.max(0, height - th)));
	}, [
		cursor,
		drawn,
		height,
		scale.max,
		scale.min,
		seat,
		tipTargetX,
		tipTargetY,
	]);
	useMotionValueEvent(cursor, "change", paint);
	useMotionValueEvent(seat, "change", paint);
	useMotionValueEvent(drawn, "change", paint);
	useMotionValueEvent(scale.min, "change", paint);
	useMotionValueEvent(scale.max, "change", paint);
	useLayoutEffect(paint);

	// The plot draws in its own pixels: measure the width, follow resizes, and size the tooltip for its flip.
	useLayoutEffect(() => {
		const node = plot.current,
			bubble = tip.current;
		if (!node) return;
		const read = () => {
			width.current = node.clientWidth;
			setPlotWidth(node.clientWidth);
			if (bubble)
				tipSize.current = { w: bubble.offsetWidth, h: bubble.offsetHeight };
			paint();
		};
		read();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(read);
		observer.observe(node);
		if (bubble) observer.observe(bubble);
		return () => observer.disconnect();
	}, [paint]);

	// New data morphs every line from the shape on screen, sampled on shared x positions so a range that gains or loses points still flows.
	const morph = useRef<{ stop: () => void } | null>(null);
	useEffect(() => {
		const moves: Array<{
			track: Track;
			xs: number[];
			from: number[];
			to: number[];
			target: Point[];
		}> = [];
		for (const [key, target] of targets) {
			const track = tracks.current.get(key);
			if (!track) {
				tracks.current.set(key, {
					shape: target,
					presence: live.current.hidden.includes(key) ? 0 : 1,
					fade: null,
				});
				continue;
			}
			if (!track.shape.length || !target.length || reduced) {
				update(track, { shape: target });
				continue;
			}
			const xs = [...new Set([...grid, ...target.map(([x]) => x)])].toSorted(
				(a, b) => a - b,
			);
			moves.push({
				track,
				xs,
				from: xs.map((x) => valueAt(track.shape, x)),
				to: xs.map((x) => valueAt(target, x)),
				target,
			});
		}
		morph.current?.stop();
		if (!moves.length) {
			paint();
			return;
		}
		morph.current = animate(0, 1, {
			...settle,
			restDelta: 0.0005,
			onUpdate: (progress) => {
				for (const move of moves)
					update(move.track, {
						shape: move.xs.map((x, at): Point => [
							x,
							move.from[at]! + (move.to[at]! - move.from[at]!) * progress,
						]),
					});
				paint();
			},
			onComplete: () => {
				for (const move of moves) update(move.track, { shape: move.target });
				paint();
			},
		});
		return () => morph.current?.stop();
	}, [paint, reduced, targets]);

	// A hidden series flattens into the baseline as it fades; the ones that stay rescale around it.
	const hiddenKey = hidden.join("|");
	useEffect(() => {
		for (const [key, track] of tracks.current) {
			const to = hidden.includes(key) ? 0 : 1;
			if (track.presence === to) continue;
			track.fade?.stop();
			if (reduced) {
				update(track, { presence: to });
				continue;
			}
			update(track, {
				fade: animate(track.presence, to, {
					...settle,
					onUpdate: (value) => {
						update(track, { presence: value });
						paint();
					},
				}),
			});
		}
		paint();
	}, [hiddenKey, paint, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (reduced) {
			scale.min.jump(steady.min);
			scale.max.jump(steady.max);
			return;
		}
		const controls = [
			animate(scale.min, steady.min, settle),
			animate(scale.max, steady.max, settle),
		];
		return () => controls.forEach((control) => control.stop());
	}, [reduced, scale.max, scale.min, steady]);

	// A new baseline glides along the line to its datum.
	const seated = useRef(false);
	useEffect(() => {
		if (anchorAt === null) {
			seated.current = false;
			return;
		}
		if (reduced || !seated.current) {
			seated.current = true;
			seat.jump(anchorAt);
			return;
		}
		const controls = animate(seat, anchorAt, glide);
		return () => controls.stop();
	}, [anchorAt, reduced, seat]);

	// The lines draw left to right the first time the chart is seen with data.
	useEffect(() => {
		if (empty) return;
		if (reduced) {
			drawn.jump(1);
			return;
		}
		if (!inView || drawn.get() >= 1) return;
		const controls = animate(drawn, 1, draw);
		return () => controls.stop();
	}, [drawn, empty, inView, reduced]);

	// The crosshair appears on the first scrubbed point and glides between the ones after it; the tooltip follows on its own spring.
	const wasScrubbing = useRef(false);
	useEffect(() => {
		if (index === null) {
			wasScrubbing.current = false;
			return;
		}
		const to = span > 0 ? index / span : 0.5;
		if (reduced || !wasScrubbing.current) {
			cursor.jump(to);
			tipSpringX.jump(tipTargetX.get());
			tipSpringY.jump(tipTargetY.get());
		}
		wasScrubbing.current = true;
		if (reduced) return;
		const controls = animate(cursor, to, glide);
		return () => controls.stop();
	}, [
		cursor,
		index,
		span,
		reduced,
		tipSpringX,
		tipSpringY,
		tipTargetX,
		tipTargetY,
	]);

	const onActive = useRef(onActiveChange);
	useLayoutEffect(() => {
		onActive.current = onActiveChange;
	});
	useEffect(() => {
		onActive.current?.(index, index === null ? null : (data[index] ?? null));
	}, [index]); // eslint-disable-line react-hooks/exhaustive-deps

	const pointAt = (clientX: number) => {
		const rect = plot.current?.getBoundingClientRect();
		if (!rect?.width || span < 1) return Math.max(0, span);
		return clamp(
			Math.round(((clientX - rect.left) / rect.width) * span),
			0,
			span,
		);
	};
	// A press that barely moves is a tap: with a baseline on, it moves the baseline there.
	const press = useRef<number | null>(null);
	const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const from = press.current;
		press.current = null;
		const at = pointAt(event.clientX);
		if (
			from !== null &&
			at <= last &&
			Math.abs(event.clientX - from) < (event.pointerType === "mouse" ? 4 : 10)
		)
			choose(at);
		if (event.pointerType !== "mouse") setActive(null);
	};
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === "Escape" && scrubbing) {
			event.preventDefault();
			setActive(null);
			return;
		}
		if (
			comparing &&
			index !== null &&
			index <= last &&
			(event.key === "Enter" || event.key === " ")
		) {
			event.preventDefault();
			choose(index);
			return;
		}
		const from = index ?? last + 1,
			page = Math.max(1, Math.round((span + 1) / 6));
		const next = (
			{
				ArrowLeft: from - 1,
				ArrowDown: from - 1,
				ArrowRight: index === null ? last : from + 1,
				ArrowUp: index === null ? last : from + 1,
				PageDown: from - page,
				PageUp: from + page,
				Home: 0,
				End: span,
			} as Record<string, number>
		)[event.key];
		if (next === undefined || empty) return;
		event.preventDefault();
		setActive(clamp(next, 0, span));
	};
	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (empty) return;
		if (event.pointerType !== "mouse")
			event.currentTarget.setPointerCapture?.(event.pointerId);
		press.current = event.clientX;
		setActive(pointAt(event.clientX));
	};
	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		if (!empty && (event.pointerType === "mouse" || event.buttons))
			setActive(pointAt(event.clientX));
	};

	const format = (value: number, line: LineChartSeries) =>
		`${formatValue ? formatValue(value, line) : grouped.format(value)}${unit ? ` ${unit}` : ""}`;
	const reading = index === null ? null : (data[index] ?? null);
	const first = series[0];
	const aheadAt =
		index !== null && index > last && first && !hidden.includes(first.key)
			? (ahead[index - last - 1] ?? null)
			: null;
	const odds =
		aheadAt && index !== null
			? forecastOdds((index - last) / ahead.length)
			: "";
	const rangeText = (point: LineChartForecastPoint) =>
		first
			? labels.range(format(point.low, first), format(point.high, first))
			: "";
	const anchorDatum = anchorAt === null ? null : (data[anchorAt] ?? null);
	// How the first series at the crosshair compares with the baseline, as a signed change and share.
	let against: string | null = null;
	if (first && anchorDatum && reading && reading !== anchorDatum) {
		const from = anchorDatum.values[first.key] ?? 0,
			diff = (reading.values[first.key] ?? 0) - from;
		const sign = diff < 0 ? "−" : "+";
		against = `${sign}${format(Math.abs(diff), first)} (${sign}${Math.abs(from ? (diff / from) * 100 : 0).toFixed(1)}%)`;
	}
	const valueText = aheadAt
		? labels.forecastAt(aheadAt.label, rangeText(aheadAt), odds)
		: reading
			? `${reading.label}: ${visible.map((line) => `${line.label} ${format(reading.values[line.key] ?? 0, line)}`).join(", ")}${against && anchorDatum ? `. ${labels.against(against, anchorDatum.label)}` : ""}`
			: empty
				? emptyLabel
				: labels.seriesShown(visible.length, series.length);
	const lastAhead = ahead.at(-1);
	const summary = empty
		? `${label}. ${emptyLabel}.`
		: `${label}, ${labels.range(data[0]!.label, data[last]!.label)}. ${visible.map((line) => labels.latest(line.label, format(data[last]!.values[line.key] ?? 0, line))).join(". ")}.${lastAhead && first ? ` ${labels.forecastBy(first.label, lastAhead.label, rangeText(lastAhead))}` : ""}${anchorDatum ? ` ${labels.measuredFrom(anchorDatum.label)}.` : ""}`;
	const picks = axisPicks(axis, plotWidth);
	const allHidden = !empty && visible.length === 0;
	const tipX = reduced ? tipTargetX : tipSpringX,
		tipY = reduced ? tipTargetY : tipSpringY;

	return (
		<figure
			ref={figure}
			className={cn(
				"m-0 grid min-w-0 gap-4 font-body tracking-body text-ink",
				className,
			)}
			aria-label={label}
			aria-busy={loading || undefined}
		>
			{/* Series toggles: a plain line swatch beside each name. A hidden series keeps its place, its swatch empties and its name steps back. */}
			{showLegend && (
				<div
					className="-mx-2 flex min-w-0 flex-wrap gap-x-1 gap-y-0.5"
					role="group"
					aria-label={`${label} series`}
				>
					{series.map((line, at) => {
						const off = hidden.includes(line.key);
						return (
							<button
								key={line.key}
								type="button"
								className={cn(
									"inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-button border-0 bg-transparent py-0 pr-[10px] pl-2 text-sm leading-body [-webkit-tap-highlight-color:transparent] [transition:color_var(--duration-fast)_var(--ease-standard),background-color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)] hover:bg-[color-mix(in_oklab,var(--ink)_5%,transparent)] hover:text-ink active:transform-[scale(.97)] motion-reduce:transition-none",
									off ? "text-ink-3" : "text-ink-2",
								)}
								aria-pressed={!off}
								onClick={() => toggle(line.key)}
								style={{ "--series": colorOf(line, at) } as CSSProperties}
							>
								<span
									className={cn(
										"relative h-[10px] w-[14px] flex-none before:absolute before:top-1/2 before:left-0 before:h-[2.5px] before:w-full before:origin-left before:rounded-mark before:content-[''] before:[transition:transform_var(--duration-standard)_var(--ease-spring),opacity_var(--duration-fast)_var(--ease-standard)] motion-reduce:before:transition-none",
										line.dashed
											? "before:bg-[repeating-linear-gradient(to_right,var(--series)_0_4px,transparent_4px_7px)]"
											: "before:bg-(--series)",
										off
											? "before:transform-[translateY(-50%)_scaleX(.35)] before:opacity-45"
											: "before:transform-[translateY(-50%)_scaleX(1)]",
									)}
									data-dashed={line.dashed || undefined}
									aria-hidden="true"
								/>
								<span
									className={cn(
										"whitespace-nowrap transition-opacity duration-fast ease-standard",
										off &&
											"line-through decoration-[color-mix(in_oklab,currentColor_55%,transparent)] opacity-72",
									)}
								>
									{line.label}
								</span>
							</button>
						);
					})}
				</div>
			)}
			{/* Plot, right-hand value axis, and the date axis beneath. */}
			<div
				className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_48px] grid-rows-[auto_26px]"
				data-scrubbing={scrubbing || undefined}
				data-loading={loading || undefined}
			>
				<div
					ref={plot}
					className={cn(
						"relative min-w-0 touch-pan-y outline-none select-none [-webkit-tap-highlight-color:transparent] [grid-area:1/1]",
						comparing && "cursor-crosshair",
					)}
					style={{ height }}
					role="slider"
					tabIndex={empty ? -1 : 0}
					aria-label={labels.explore(label, categoryLabel)}
					aria-orientation="horizontal"
					aria-valuemin={1}
					aria-valuemax={Math.max(1, data.length)}
					aria-valuenow={(index ?? last) + 1}
					aria-valuetext={valueText}
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={onPointerUp}
					onPointerCancel={() => {
						press.current = null;
						setActive(null);
					}}
					onPointerLeave={(event) => {
						if (event.pointerType === "mouse") setActive(null);
					}}
					onKeyDown={onKeyDown}
					onBlur={() => setActive(null)}
					onFocus={(event) => {
						if (event.currentTarget.matches(":focus-visible") && !empty)
							setActive((current) => current ?? last);
					}}
				>
					<svg
						className="block overflow-visible"
						width="100%"
						height={height}
						aria-hidden="true"
						focusable="false"
					>
						<defs>
							<clipPath id={`${uid}-draw`} clipPathUnits="userSpaceOnUse">
								<rect
									ref={clip}
									x={-8}
									y={-16}
									width={0}
									height={height + 32}
								/>
							</clipPath>
							{/* Alpha masks: only opacity counts, so the forecast thins as it runs out and the line before a baseline steps back. */}
							{ahead.length > 0 && (
								<>
									<linearGradient
										id={`${uid}-thin`}
										gradientUnits="userSpaceOnUse"
										x1={`${dataShare * 100}%`}
										x2="100%"
										y1={0}
										y2={0}
									>
										<stop offset={0} stopOpacity={1} />
										<stop offset={0.45} stopOpacity={0.7} />
										<stop offset={1} stopOpacity={0.12} />
									</linearGradient>
									<mask
										id={`${uid}-fade`}
										maskUnits="userSpaceOnUse"
										x="-5%"
										y={-16}
										width="110%"
										height={height + 32}
										style={{ maskType: "alpha" }}
									>
										<rect
											x="-5%"
											y={-16}
											width="110%"
											height={height + 32}
											fill={`url(#${uid}-thin)`}
										/>
									</mask>
								</>
							)}
							{comparing && (
								<>
									<mask
										id={`${uid}-since`}
										maskUnits="userSpaceOnUse"
										x="-5%"
										y={-16}
										width="110%"
										height={height + 32}
										style={{ maskType: "alpha" }}
									>
										<rect
											ref={before}
											x={-8}
											y={-16}
											width={0}
											height={height + 32}
											opacity={0.32}
										/>
										<rect
											ref={after}
											x={0}
											y={-16}
											width="110%"
											height={height + 32}
										/>
									</mask>
									<clipPath id={`${uid}-above`} clipPathUnits="userSpaceOnUse">
										<rect ref={above} x={0} y={-16} width="110%" height={0} />
									</clipPath>
									<clipPath id={`${uid}-below`} clipPathUnits="userSpaceOnUse">
										<rect
											ref={below}
											x={0}
											y={0}
											width="110%"
											height={height + 16}
										/>
									</clipPath>
								</>
							)}
						</defs>
						<AnimatePresence initial={false}>
							{steady.ticks.slice(1).map((value) => (
								<Gridline
									key={value}
									value={value}
									scale={scale}
									height={height}
								/>
							))}
						</AnimatePresence>
						<line
							className="stroke-line-strong stroke-1 [shape-rendering:crispEdges]"
							x1={0}
							x2="100%"
							y1={height - 0.5}
							y2={height - 0.5}
						/>
						{ahead.length > 0 && (
							<line
								className="stroke-line-strong stroke-1 [shape-rendering:crispEdges]"
								x1={`${dataShare * 100}%`}
								x2={`${dataShare * 100}%`}
								y1={TOP - 4}
								y2={height}
							/>
						)}
						<line
							ref={crosshair}
							className={cn(
								"stroke-line-strong stroke-1 transition-opacity duration-instant ease-standard [shape-rendering:crispEdges] motion-reduce:transition-none",
								scrubbing && !inForecast ? "opacity-100" : "opacity-0",
							)}
							y1={TOP - 4}
							y2={height}
						/>
						<g
							className={cn(
								"transition-opacity duration-standard ease-standard motion-reduce:transition-none",
								loading &&
									"animate-line-chart-breathe opacity-32 motion-reduce:animate-none",
							)}
							clipPath={`url(#${uid}-draw)`}
						>
							{series.map((line, at) => (
								<g
									key={line.key}
									ref={(node) => {
										if (node) groups.current.set(line.key, node);
										else groups.current.delete(line.key);
									}}
									style={{ "--series": colorOf(line, at) } as CSSProperties}
									mask={
										comparing && at === 0 ? `url(#${uid}-since)` : undefined
									}
								>
									{at === 0 && ahead.length > 0 && (
										<path
											ref={band}
											className="fill-[color-mix(in_oklab,var(--series)_22%,transparent)] stroke-none"
											mask={`url(#${uid}-fade)`}
										/>
									)}
									{at === 0 && comparing && (
										<>
											<path
												ref={(node) => {
													shades.current[0] = node;
												}}
												className="fill-[color-mix(in_oklab,var(--series)_16%,transparent)] stroke-none"
												clipPath={`url(#${uid}-above)`}
											/>
											<path
												ref={(node) => {
													shades.current[1] = node;
												}}
												className="fill-[color-mix(in_oklab,var(--red)_16%,transparent)] stroke-none"
												clipPath={`url(#${uid}-below)`}
											/>
										</>
									)}
									{(line.area ?? at === 0) && !(at === 0 && comparing) && (
										<path
											ref={(node) => {
												if (node) areas.current.set(line.key, node);
												else areas.current.delete(line.key);
											}}
											className="fill-[color-mix(in_oklab,var(--series)_9%,transparent)] stroke-none"
										/>
									)}
									<path
										ref={(node) => {
											if (node) lines.current.set(line.key, node);
											else lines.current.delete(line.key);
										}}
										className={cn(
											"fill-none stroke-(--series) transition-[stroke] duration-standard ease-standard [stroke-linecap:round] [stroke-linejoin:round] motion-reduce:transition-none",
											line.dashed
												? "stroke-[1.75] [stroke-dasharray:4_5]"
												: "stroke-2",
										)}
										data-dashed={line.dashed || undefined}
									/>
								</g>
							))}
						</g>
						{first && comparing && (
							<g
								className={cn(
									"transition-opacity duration-standard ease-standard motion-reduce:transition-none",
									hidden.includes(first.key) ? "opacity-0" : "opacity-100",
								)}
								clipPath={`url(#${uid}-draw)`}
							>
								<line
									ref={level}
									className="stroke-ink-3 stroke-1 [stroke-dasharray:2_3]"
									x1={0}
									x2={0}
									y1={0}
									y2={0}
								/>
								<line
									ref={post}
									className="stroke-line-strong stroke-1"
									x1={0}
									x2={0}
									y1={0}
									y2={height}
								/>
								<circle
									ref={seatDot}
									r={3.5}
									className="fill-surface stroke-[1.5]"
									stroke={colorOf(first, 0)}
								/>
							</g>
						)}
						{first && ahead.length > 0 && (
							<g
								ref={reader}
								className={cn(
									"stroke-[1.5] transition-opacity duration-instant ease-standard [stroke-linecap:round] motion-reduce:transition-none",
									inForecast && !hidden.includes(first.key)
										? "opacity-100"
										: "opacity-0",
								)}
								stroke={colorOf(first, 0)}
							>
								<line x1={0} x2={0} />
								<line x1={-4} x2={4} />
								<line x1={-4} x2={4} />
							</g>
						)}
						{series.map((line, at) => (
							<circle
								key={line.key}
								ref={(node) => {
									if (node) dots.current.set(line.key, node);
									else dots.current.delete(line.key);
								}}
								className={cn(
									"fill-(--series) stroke-surface stroke-2 transition-opacity duration-instant ease-standard motion-reduce:transition-none",
									scrubbing && !inForecast && !hidden.includes(line.key)
										? "opacity-100"
										: "opacity-0",
								)}
								r={4}
								data-hidden={hidden.includes(line.key) || undefined}
								style={{ "--series": colorOf(line, at) } as CSSProperties}
							/>
						))}
					</svg>
					{ahead.length > 0 && (
						<span
							className="pointer-events-none absolute top-0 -translate-x-full pr-1.5 text-(length:--text-xs) leading-none whitespace-nowrap text-ink-3"
							style={{ left: `${dataShare * 100}%` }}
							aria-hidden="true"
						>
							{todayLabel}
						</span>
					)}
					{/* The tooltip floats over the plot, so it is the one layer here with a shadow. Springs carry its position; opacity and a small scale bring it in. */}
					<motion.div
						ref={tip}
						className={cn(
							"pointer-events-none absolute top-0 left-0 z-1 grid max-w-[min(220px,100%)] min-w-[140px] gap-1 rounded-card border border-line bg-surface px-3 py-[10px] shadow-floating [transition:opacity_var(--duration-fast)_var(--ease-standard),scale_var(--duration-fast)_var(--ease-standard)] motion-reduce:transition-none",
							scrubbing ? "scale-[1] opacity-100" : "scale-[.96] opacity-0",
						)}
						style={{ x: tipX, y: tipY }}
						aria-hidden="true"
					>
						<p className="m-0 mb-0.5 text-xs leading-body whitespace-nowrap text-ink-2 tabular-nums">
							{(aheadAt ?? reading ?? data[last])?.label ?? ""}
						</p>
						{aheadAt && first && (
							<>
								<p className="m-0 flex min-w-0 items-center gap-2 text-sm leading-body">
									<span
										className="h-[10px] w-[10px] flex-none rounded-mark"
										style={{
											background: `color-mix(in oklab, ${colorOf(first, 0)} 36%, transparent)`,
										}}
									/>
									<span className="font-medium whitespace-nowrap text-ink tabular-nums">
										{`${formatValue ? formatValue(aheadAt.low, first) : grouped.format(aheadAt.low)}–${format(aheadAt.high, first)}`}
									</span>
								</p>
								<p className="m-0 text-xs leading-body text-ink-2">
									{labels.forecast(first.label)} · {odds}
								</p>
							</>
						)}
						{!aheadAt &&
							visible.map((line) => (
								<p
									key={line.key}
									className="m-0 flex min-w-0 items-center gap-2 text-sm leading-body"
									style={
										{
											"--series": colorOf(line, series.indexOf(line)),
										} as CSSProperties
									}
								>
									<span
										className={cn(
											"h-[2.5px] w-[10px] flex-none rounded-mark",
											line.dashed
												? "bg-[repeating-linear-gradient(to_right,var(--series)_0_3px,transparent_3px_5px)]"
												: "bg-(--series)",
										)}
										data-dashed={line.dashed || undefined}
									/>
									<span className="min-w-0 flex-1 truncate text-ink-2">
										{line.label}
									</span>
									<span className="ml-2 flex-none font-medium whitespace-nowrap text-ink tabular-nums">
										{format(
											(reading ?? data[last])?.values[line.key] ?? 0,
											line,
										)}
									</span>
								</p>
							))}
						{!aheadAt &&
							against &&
							anchorDatum &&
							first &&
							!hidden.includes(first.key) && (
								<p className="m-0 mt-0.5 flex min-w-0 items-center gap-2 border-t border-line pt-1.5 text-sm leading-body">
									<span className="min-w-0 flex-1 truncate text-ink-2">
										{labels.versus(anchorDatum.label)}
									</span>
									<span className="ml-2 flex-none font-medium whitespace-nowrap text-ink tabular-nums">
										{against}
									</span>
								</p>
							)}
					</motion.div>
					<AnimatePresence initial={false}>
						{(empty || allHidden) && !loading && (
							<motion.p
								key={empty ? "empty" : "hidden"}
								className="pointer-events-none absolute inset-0 m-0 grid place-items-center text-(length:--text-sm) text-ink-3"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0, transition: fadeFast }}
							>
								{empty ? emptyLabel : labels.chooseSeries}
							</motion.p>
						)}
						{/* First load with nothing to keep on screen: a calm band that breathes where the lines will be. */}
						{loading && empty && (
							<motion.span
								key="skeleton"
								className="absolute inset-x-0 top-[30%] bottom-[25%] animate-line-chart-breathe rounded-control bg-[linear-gradient(to_bottom,transparent,color-mix(in_oklab,var(--ink)_5%,transparent))] motion-reduce:animate-none"
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{ opacity: 0, transition: fadeFast }}
								aria-hidden="true"
							/>
						)}
					</AnimatePresence>
				</div>
				<div className="relative min-w-0 [grid-area:1/2]" aria-hidden="true">
					<AnimatePresence initial={false}>
						{steady.ticks.map((value) => (
							<TickLabel
								key={value}
								value={value}
								scale={scale}
								height={height}
								format={formatTick}
							/>
						))}
					</AnimatePresence>
				</div>
				<div className="relative min-w-0 [grid-area:2/1]" aria-hidden="true">
					<AnimatePresence initial={false}>
						{picks.map((at) => {
							const share = span > 0 ? at / span : 0.5;
							return (
								<motion.span
									key={`${axis[at]!.key}:${axis[at]!.axisLabel}`}
									className="absolute top-2 text-(length:--text-xs) leading-none whitespace-nowrap text-ink-3 tabular-nums"
									style={{
										left: `${share * 100}%`,
										translateX: `${-share * 100}%`,
									}}
									initial={{ opacity: 0 }}
									animate={{ opacity: 1 }}
									exit={{ opacity: 0, transition: fadeFast }}
									transition={{
										duration: duration.standard,
										ease: [...ease.standard],
									}}
								>
									{axis[at]!.axisLabel}
								</motion.span>
							);
						})}
					</AnimatePresence>
				</div>
			</div>
			<p className="sr-only">{summary}</p>
			{!empty && (
				<div className="sr-only">
					<table>
						<caption>{label}</caption>
						<thead>
							<tr>
								<th scope="col">{categoryLabel}</th>
								{series.map((line) => (
									<th key={line.key} scope="col">
										{line.label}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{data.map((item) => (
								<tr key={item.key}>
									<th scope="row">{item.label}</th>
									{series.map((line) => (
										<td key={line.key}>
											{format(item.values[line.key] ?? 0, line)}
										</td>
									))}
								</tr>
							))}
							{ahead.map((point) => (
								<tr key={point.key}>
									<th scope="row">{labels.forecast(point.label)}</th>
									{series.map((line, at) => (
										<td key={line.key}>{at === 0 ? rangeText(point) : "—"}</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
			<p className="sr-only" aria-live="polite" aria-atomic="true">
				{loading
					? labels.loading
					: anchorDatum
						? labels.measuredFrom(anchorDatum.label)
						: ""}
			</p>
		</figure>
	);
}

export default LineChart;
