"use client";

import { animate, useInView } from "motion/react";
import {
	forwardRef,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import type { CSSProperties } from "react";

import { motionTokens } from "../../lib/motion-tokens";
import { cn } from "../../lib/utils";
import SegmentedControl from "../../segmented-control/segmented-control";

import { stats as exampleStats } from "./stats-band-data";
import type { Stat, StatVisual } from "./stats-band-data";
import { WORLD, worldLand } from "./stats-band-world";

export type { Stat, StatVisual } from "./stats-band-data";
export type StatsBandLayout = "plain" | "divided";

export interface StatsBandProps {
	/** Three or four stats read best. */
	stats?: Stat[];
	/**
	 * `plain` lets the stats float on whitespace; `divided` sets them in a hairline grid ruled above
	 * and below.
	 */
	layout?: StatsBandLayout;
	title?: string;
	description?: string;
	/** Seconds each number takes to count up. Defaults to 1.6. */
	duration?: number;
	/** Number formatting locale. Fixed by default so server and client agree. */
	locale?: string;
	/** Names the band for assistive technology when it has no title. */
	label?: string;
	/**
	 * Drops the band's own page frame (ground, width, gutters and vertical padding), for a band set
	 * inside a page that already has one.
	 */
	bare?: boolean;
	className?: string;
}

type Bezier = [number, number, number, number];
const enter = [...motionTokens.ease.enter] as Bezier;
const STAGGER = 0.09;

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (onChange: () => void) => {
	const query = window.matchMedia(REDUCE);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
};
/**
 * Reduced motion, read after hydration so the server and first client render agree. CSS covers the
 * first paint.
 */
function useReducedMotionSafe() {
	return useSyncExternalStore(
		subscribeReduced,
		() => window.matchMedia(REDUCE).matches,
		() => false,
	);
}

/**
 * Formats a stat's number, split from its compact unit so the unit can sit beside the digits like a
 * suffix. A compact stat counts inside its final unit (0.0M to 2.3M) instead of jumping from K to M
 * halfway through.
 */
function useFormat(stat: Stat, locale: string) {
	return useMemo(() => {
		const decimals = stat.decimals ?? 0;
		const digits = new Intl.NumberFormat(locale, {
			minimumFractionDigits: decimals,
			maximumFractionDigits: decimals,
			numberingSystem: "latn",
		});
		if (stat.notation !== "compact")
			return { unit: "", format: (value: number) => digits.format(value) };
		const size = Math.abs(stat.value);
		const scale =
			size >= 1e12
				? 1e12
				: size >= 1e9
					? 1e9
					: size >= 1e6
						? 1e6
						: size >= 1e3
							? 1e3
							: 1;
		const unit =
			scale === 1
				? ""
				: (new Intl.NumberFormat(locale, { notation: "compact" })
						.formatToParts(scale)
						.find((part) => part.type === "compact")?.value ?? "");
		return { unit, format: (value: number) => digits.format(value / scale) };
	}, [stat.decimals, stat.notation, stat.value, locale]);
}

/** Visually hidden but read by screen readers. */
const srOnly =
	"absolute -m-px h-px w-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]";

/**
 * One number that counts from zero to its value the first time the band is in view. The final value
 * reserves the width underneath, so the layout never moves while digits change. Screen readers only
 * get the final value.
 */
function CountUp({
	stat,
	run,
	delay,
	duration,
	reduced,
	locale,
}: {
	stat: Stat;
	run: boolean;
	delay: number;
	duration: number;
	reduced: boolean;
	locale: string;
}) {
	const live = useRef<HTMLSpanElement>(null);
	const done = useRef(false);
	const { unit, format } = useFormat(stat, locale);
	const final = format(stat.value);
	const suffix = `${unit}${stat.suffix ?? ""}`;

	useLayoutEffect(() => {
		if (reduced || done.current || !live.current) return;
		live.current.textContent = format(0);
	}, [format, reduced]);

	useEffect(() => {
		const node = live.current;
		if (!node) return;
		if (reduced) {
			node.textContent = final;
			done.current = true;
			return;
		}
		if (!run || done.current) return;
		const controls = animate(0, stat.value, {
			duration,
			delay,
			ease: enter,
			onUpdate: (latest) => {
				node.textContent = format(latest);
			},
			onComplete: () => {
				node.textContent = final;
				done.current = true;
			},
		});
		return () => controls.stop();
	}, [run, reduced, stat.value, delay, duration, format, final]);

	/* The number: display type, tabular digits, the unit smaller and quieter on the same baseline. */
	return (
		<>
			<span className={srOnly}>
				{stat.prefix}
				{final}
				{suffix}
			</span>
			<span
				className="inline-flex items-baseline font-display text-[clamp(2.5rem,1.4rem+3cqi,var(--text-4xl))] leading-none font-medium tracking-display whitespace-nowrap tabular-nums"
				aria-hidden="true"
			>
				{stat.prefix && (
					<span className="mr-[.08em] text-[.5em] tracking-body text-ink-3">
						{stat.prefix}
					</span>
				)}
				<span className="inline-grid justify-items-start">
					<span className="invisible [grid-area:1/1]">{final}</span>
					<span ref={live} className="[grid-area:1/1]">
						{final}
					</span>
				</span>
				{suffix && (
					<span className="ml-[.1em] text-[.5em] tracking-body text-ink-3">
						{suffix}
					</span>
				)}
			</span>
		</>
	);
}

/*
 * Visuals. Each one is drawn at rest and hidden until the band is in view (`shown`), then draws in once its number has
 * landed: `--start` on the stat delays it by the stat's place in the sequence. Under reduced motion they show at once.
 * They paint with `--stat-ink` and `--stat-soft`, which the stat switches to the accent while hovered or focused.
 */
const draw = (shown: boolean) =>
	cn(
		"block h-full w-full overflow-visible [clip-path:inset(0_-4px_0_0)] [transition:clip-path_1100ms_var(--ease-in-out)_var(--start)] motion-reduce:delay-0 motion-reduce:duration-0",
		!shown &&
			"[clip-path:inset(0_100%_0_0)] motion-reduce:[clip-path:inset(0_-4px_0_0)]",
	);

function Trend({ values, shown }: { values: number[]; shown: boolean }) {
	const min = Math.min(...values),
		max = Math.max(...values);
	const span = max - min || 1;
	const points = values.map(
		(value, index) =>
			[
				values.length > 1 ? (index / (values.length - 1)) * 100 : 100,
				36 - ((value - min) / span) * 32,
			] as const,
	);
	const line = points
		.map(
			([x, y], index) => `${index ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`,
		)
		.join(" ");
	const [endX, endY] = points.at(-1)!;
	return (
		<div className="relative mr-[3px] h-full">
			<svg
				className={draw(shown)}
				viewBox="0 0 100 40"
				preserveAspectRatio="none"
			>
				<path
					className="fill-(--stat-soft) opacity-[.22] transition-[fill] duration-standard ease-standard"
					d={`${line} L100 40 L0 40 Z`}
				/>
				<path
					className="fill-none stroke-(--stat-ink) stroke-[1.5] transition-[stroke] duration-standard ease-standard [stroke-linecap:round] [stroke-linejoin:round]"
					d={line}
					vectorEffect="non-scaling-stroke"
				/>
			</svg>
			<span
				className={cn(
					"absolute mt-[-3.5px] ml-[-3.5px] size-[7px] rounded-full bg-(--stat-ink) shadow-[0_0_0_2px_var(--page)] [transition:background-color_var(--duration-standard)_var(--ease-standard),opacity_320ms_var(--ease-standard),transform_var(--duration-spring)_var(--ease-spring)] motion-reduce:delay-0 motion-reduce:duration-0",
					shown
						? "delay-[0ms,calc(var(--start)+1000ms),calc(var(--start)+1000ms)]"
						: "transform-[scale(.3)] opacity-0 motion-reduce:transform-none motion-reduce:opacity-100",
				)}
				style={{ left: `${endX}%`, top: `${(endY / 40) * 100}%` }}
			/>
		</div>
	);
}

/**
 * One bar of a strip. `--h` is its height as a share of the strip, `--j` its place along it (0 to 1)
 * for the stagger.
 */
const bar = (shown: boolean, inked: boolean, dense?: boolean) =>
	cn(
		"h-full flex-[1_1_0] origin-bottom transform-[scaleY(var(--h))] rounded-mark bg-(--stat-soft) [transition:background-color_var(--duration-standard)_var(--ease-standard),transform_560ms_var(--ease-enter)] motion-reduce:delay-0 motion-reduce:duration-0",
		inked && "bg-(--stat-ink)",
		dense && "rounded-none [clip-path:inset(0_22%_0_22%)]",
		shown
			? "delay-[0ms,calc(var(--start)+var(--j)*420ms)]"
			: "transform-[scaleY(0)] motion-reduce:transform-[scaleY(var(--h))]",
	);

function Uptime({ days, shown }: { days: number[]; shown: boolean }) {
	/* 90 days never fit 90 fixed gaps in a narrow column, so dense bars carve their gap out of their own slot. */
	return (
		<div className="relative flex h-[56%] items-end gap-0" data-dense="">
			{days.map((uptime, index) => (
				<span
					key={index}
					className={bar(shown, uptime < 100, true)}
					data-ink={uptime < 100 ? "" : undefined}
					style={
						{
							"--j": index / days.length,
							"--h": Math.min(1, Math.max(0.3, 1 - (100 - uptime) * 0.7)),
						} as CSSProperties
					}
				/>
			))}
		</div>
	);
}

function Distribution({
	bins,
	max,
	marker,
	shown,
}: {
	bins: number[];
	max: number;
	marker: number;
	shown: boolean;
}) {
	const peak = Math.max(...bins) || 1;
	const width = max / bins.length;
	return (
		<div className="relative flex h-full items-end gap-[3px]">
			{bins.map((count, index) => (
				<span
					key={index}
					className={bar(shown, index * width < marker)}
					data-ink={index * width < marker ? "" : undefined}
					style={
						{
							"--j": index / bins.length,
							"--h": Math.max(0.04, count / peak),
						} as CSSProperties
					}
				/>
			))}
		</div>
	);
}

const cellOf = (lon: number, lat: number) => {
	const x = Math.floor(
		(((((lon - WORLD.west) % 360) + 360) % 360) / (WORLD.east - WORLD.west)) *
			WORLD.columns,
	);
	const y = Math.floor(
		((WORLD.north - lat) / (WORLD.north - WORLD.south)) * WORLD.rows,
	);
	return [
		Math.min(WORLD.columns - 1, Math.max(0, x)),
		Math.min(WORLD.rows - 1, Math.max(0, y)),
	] as const;
};

/** Snaps a point to the nearest land dot, so a coastal city never lights a dot in the sea. */
function nearestLand(lon: number, lat: number) {
	const [x, y] = cellOf(lon, lat);
	let best = y * WORLD.columns + x,
		distance = Infinity;
	for (let dy = -2; dy <= 2; dy++)
		for (let dx = -2; dx <= 2; dx++) {
			const cx = x + dx,
				cy = y + dy;
			if (
				cx < 0 ||
				cy < 0 ||
				cx >= WORLD.columns ||
				cy >= WORLD.rows ||
				!worldLand[cy * WORLD.columns + cx]
			)
				continue;
			const d = dx * dx + dy * dy;
			if (d < distance) {
				distance = d;
				best = cy * WORLD.columns + cx;
			}
		}
	return best;
}

/** The detail and the context share one grid cell and cross-fade. */
const captionLine =
	"min-w-0 text-pretty [grid-area:1/1] [transition:opacity_var(--duration-standard)_var(--ease-standard),transform_var(--duration-standard)_var(--ease-standard)] motion-reduce:duration-0";

function WorldMap({
	points,
	shown,
}: {
	points: Array<[number, number]>;
	shown: boolean;
}) {
	const lit = useMemo(
		() => new Set(points.map(([lon, lat]) => nearestLand(lon, lat))),
		[points],
	);
	return (
		<div className="relative flex h-full @max-[520px]/stats:justify-end">
			<svg
				className={cn(draw(shown), "aspect-80/30 w-auto")}
				viewBox={`0 0 ${WORLD.columns} ${WORLD.rows}`}
			>
				{worldLand.map(
					(land, index) =>
						land &&
						!lit.has(index) && (
							<circle
								key={index}
								className="fill-(--stat-soft) transition-[fill] duration-standard ease-standard"
								cx={(index % WORLD.columns) + 0.5}
								cy={Math.floor(index / WORLD.columns) + 0.5}
								r={0.3}
							/>
						),
				)}
				{[...lit].map((index) => (
					<circle
						key={index}
						className="fill-(--stat-ink) transition-[fill] duration-standard ease-standard"
						cx={(index % WORLD.columns) + 0.5}
						cy={Math.floor(index / WORLD.columns) + 0.5}
						r={0.5}
					/>
				))}
			</svg>
		</div>
	);
}

function Visual({ visual, shown }: { visual: StatVisual; shown: boolean }) {
	switch (visual.kind) {
		case "trend":
			return <Trend values={visual.values} shown={shown} />;
		case "uptime":
			return <Uptime days={visual.days} shown={shown} />;
		case "distribution":
			return (
				<Distribution
					bins={visual.bins}
					max={visual.max}
					marker={visual.marker}
					shown={shown}
				/>
			);
		case "map":
			return <WorldMap points={visual.points} shown={shown} />;
	}
}

/**
 * A band of three or four headline numbers, each with an optional tiny visual that proves it: a
 * trend, an uptime strip, a latency histogram, or a dotted world. The numbers count up in a
 * staggered sequence the first time the band is in view, then the visuals draw in. Hovering or
 * focusing a stat swaps its detail line for one line of context and gives its visual the accent.
 * Numbers use tabular figures and reserve their final width; screen readers get final values.
 */
export const StatsBand = forwardRef<HTMLElement, StatsBandProps>(
	function StatsBand(
		{
			stats = exampleStats,
			layout = "plain",
			title,
			description,
			duration = 1.6,
			locale = "en-US",
			label = "Key numbers",
			bare = false,
			className,
		},
		ref,
	) {
		const id = useId();
		const list = useRef<HTMLDListElement>(null);
		const inView = useInView(list, { once: true, amount: 0.4 });
		const reduced = useReducedMotionSafe();
		const withVisuals = stats.some((stat) => stat.visual);
		const shown = inView || reduced;
		const count = Math.min(stats.length, 4);
		const divided = layout === "divided";
		return (
			<section
				ref={ref}
				className={cn(
					"group/band @container/stats font-body tracking-body text-ink",
					!bare && "bg-page",
					className,
				)}
				data-layout={layout}
				data-in-view={shown ? "" : undefined}
				aria-labelledby={title ? `${id}-title` : undefined}
				aria-label={title ? undefined : label}
			>
				<div
					className={cn(
						!bare &&
							"mx-auto max-w-[1120px] px-8 py-24 @max-[800px]/stats:py-20 @max-[520px]/stats:px-4 @max-[520px]/stats:py-16",
					)}
				>
					{/* Header: the title on the left, the note on the right, sharing a last baseline. */}
					{(title || description) && (
						<header
							className={cn(
								"mb-16 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-baseline-last gap-x-12 gap-y-4 @max-[800px]/stats:mb-12 @max-[800px]/stats:grid-cols-[minmax(0,1fr)] @max-[520px]/stats:mb-10",
								!title && "grid-cols-[minmax(0,1fr)]",
							)}
						>
							{title && (
								<h2
									id={`${id}-title`}
									className="m-0 max-w-[16ch] font-display text-[clamp(1.875rem,1rem+2.6cqi,var(--text-4xl))] leading-display font-medium tracking-display text-balance"
								>
									{title}
								</h2>
							)}
							{description && (
								<p
									className={cn(
										"m-0 max-w-[34ch] justify-self-end text-base/normal text-pretty text-ink-2 @max-[800px]/stats:justify-self-start",
										!title && "justify-self-start",
									)}
								>
									{description}
								</p>
							)}
						</header>
					)}
					{/* The grid. Every stat has the same rows, so numbers, labels, and visuals line up across the band. Tablet widths
					 * set two by two, and a band of three stacks instead of leaving an orphan; phones get one stat per row. Divided:
					 * a hairline grid whose rules draw across the band, then hairlines grow between the stats. */}
					<dl
						ref={list}
						className={cn(
							"relative m-0 grid grid-cols-[repeat(var(--count),minmax(0,1fr))] @max-[800px]/stats:grid-cols-2 @max-[520px]/stats:grid-cols-[minmax(0,1fr)]",
							count === 3 && "@max-[800px]/stats:grid-cols-[minmax(0,1fr)]",
							divided
								? cn(
										"gap-0 before:absolute before:inset-x-0 before:top-0 before:h-px before:origin-left before:transform-[scaleX(0)] before:bg-line before:content-[''] before:[transition:transform_900ms_var(--ease-in-out)] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:transform-[scaleX(0)] after:bg-line after:content-[''] after:[transition:transform_900ms_var(--ease-in-out)_120ms] motion-reduce:before:delay-0 motion-reduce:before:duration-0 motion-reduce:after:delay-0 motion-reduce:after:duration-0",
										shown &&
											"before:transform-[scaleX(1)] after:transform-[scaleX(1)]",
									)
								: "gap-x-10 gap-y-16 @max-[800px]/stats:gap-x-8 @max-[800px]/stats:gap-y-12 @max-[520px]/stats:gap-y-10",
						)}
						data-count={count}
						data-visuals={withVisuals ? "" : undefined}
						style={
							{
								"--count": count,
								"--draw": `${Math.round(duration * 420)}ms`,
							} as CSSProperties
						}
					>
						{stats.map((stat, index) => {
							const hasContext = Boolean(stat.context && stat.detail);
							const first = index === 0,
								last = index === stats.length - 1,
								odd = index % 2 === 0;
							return (
								<div
									key={`${stat.label}-${index}`}
									className={cn(
										/* Hover or focus: the context line fades in and the visual takes the accent. The other stats stay neutral. */
										"group/stat relative flex min-w-0 cursor-default flex-col [--start:calc(var(--i)*90ms+var(--draw))] [--stat-ink:var(--ink-2)] [--stat-soft:var(--line-strong)] [-webkit-tap-highlight-color:transparent] focus:outline-none",
										"hover:[--stat-ink:var(--accent)] hover:[--stat-soft:color-mix(in_oklab,var(--accent)_42%,var(--page))] focus-visible:[--stat-ink:var(--accent)] focus-visible:[--stat-soft:color-mix(in_oklab,var(--accent)_42%,var(--page))] [@media(hover:none)]:focus:[--stat-ink:var(--accent)] [@media(hover:none)]:focus:[--stat-soft:color-mix(in_oklab,var(--accent)_42%,var(--page))]",
										/* Entry: stats rise in sequence while the numbers count. */
										"transform-[translateY(8px)] opacity-0 delay-[calc(var(--i)*90ms)] [transition:opacity_var(--duration-considered)_var(--ease-enter),transform_640ms_var(--ease-enter)] motion-reduce:transform-none motion-reduce:opacity-100 motion-reduce:delay-0 motion-reduce:duration-0",
										shown && "transform-none opacity-100",
										/* Phone: the visual sits beside the number so nothing is cramped. */
										"@max-[520px]/stats:grid @max-[520px]/stats:grid-cols-[minmax(0,1fr)_minmax(0,40%)] @max-[520px]/stats:gap-x-6 @max-[520px]/stats:[grid-template-areas:'figure_visual'_'label_label'_'caption_caption']",
										divided &&
											cn(
												"pt-10 pb-8 @max-[800px]/stats:py-8 @max-[520px]/stats:px-0",
												first ? "pl-0" : "pl-8",
												last ? "pr-0" : "pr-8",
												count === 3 || first || odd
													? "@max-[800px]/stats:pl-0"
													: "@max-[800px]/stats:pl-8",
												count === 3 || last || !odd
													? "@max-[800px]/stats:pr-0"
													: "@max-[800px]/stats:pr-8",
												!first &&
													cn(
														"before:absolute before:inset-y-0 before:left-0 before:w-px before:origin-top before:transform-[scaleY(0)] before:bg-line before:delay-[calc(var(--i)*90ms+240ms)] before:content-[''] before:[transition:transform_700ms_var(--ease-enter)] motion-reduce:before:delay-0 motion-reduce:before:duration-0 @max-[520px]/stats:before:hidden",
														shown && "before:transform-[scaleY(1)]",
														(count === 3 || odd) &&
															"@max-[800px]/stats:before:hidden",
													),
												(count === 3 ? index >= 1 : index >= 2) &&
													"@max-[800px]/stats:after:absolute @max-[800px]/stats:after:inset-x-0 @max-[800px]/stats:after:top-0 @max-[800px]/stats:after:h-px @max-[800px]/stats:after:bg-line @max-[800px]/stats:after:content-['']",
												index >= 1 &&
													"@max-[520px]/stats:after:absolute @max-[520px]/stats:after:inset-x-0 @max-[520px]/stats:after:top-0 @max-[520px]/stats:after:h-px @max-[520px]/stats:after:bg-line @max-[520px]/stats:after:content-['']",
											),
									)}
									style={{ "--i": index } as CSSProperties}
									// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a stat with context is focusable so keyboard users can reveal its context line, as hover does
									tabIndex={stat.context ? 0 : undefined}
									data-context={hasContext ? "" : undefined}
								>
									<dt className="text-sm leading-body font-medium text-pretty text-ink @max-[520px]/stats:[grid-area:label]">
										{stat.label}
									</dt>
									<dd className="-order-1 m-0 mb-5 @max-[520px]/stats:mb-3 @max-[520px]/stats:self-end @max-[520px]/stats:[grid-area:figure]">
										<CountUp
											stat={stat}
											run={inView}
											delay={index * STAGGER}
											duration={duration}
											reduced={reduced}
											locale={locale}
										/>
									</dd>
									{(stat.detail || stat.context) && (
										<dd className="m-0 mt-0.5 grid text-sm leading-body text-ink-3 @max-[520px]/stats:[grid-area:caption]">
											{stat.detail && (
												<span
													className={cn(
														captionLine,
														hasContext &&
															"group-hover/stat:transform-[translateY(-4px)] group-hover/stat:opacity-0 group-focus-visible/stat:transform-[translateY(-4px)] group-focus-visible/stat:opacity-0 [@media(hover:none)]:group-focus/stat:transform-[translateY(-4px)] [@media(hover:none)]:group-focus/stat:opacity-0",
													)}
												>
													{stat.detail}
												</span>
											)}
											{stat.context && (
												<span
													className={cn(
														captionLine,
														"text-ink-2",
														hasContext &&
															"transform-[translateY(4px)] opacity-0 group-hover/stat:transform-none group-hover/stat:opacity-100 group-focus-visible/stat:transform-none group-focus-visible/stat:opacity-100 [@media(hover:none)]:group-focus/stat:transform-none [@media(hover:none)]:group-focus/stat:opacity-100",
													)}
												>
													{stat.context}
												</span>
											)}
										</dd>
									)}
									{/* Visuals sit on the bottom row, all the same height, so they line up whatever the copy above them does. */}
									{withVisuals && (
										<dd
											className="relative m-0 mt-auto flex h-[calc(56px+var(--space-8))] flex-none flex-col justify-end pt-8 @max-[520px]/stats:m-0 @max-[520px]/stats:mb-3 @max-[520px]/stats:h-10 @max-[520px]/stats:self-end @max-[520px]/stats:p-0 @max-[520px]/stats:[grid-area:visual]"
											aria-hidden="true"
										>
											{stat.visual && (
												<Visual visual={stat.visual} shown={shown} />
											)}
										</dd>
									)}
								</div>
							);
						})}
					</dl>
				</div>
			</section>
		);
	},
);

StatsBand.displayName = "StatsBand";

const layoutOptions = [
	{ value: "divided", label: "Divided" },
	{ value: "plain", label: "Plain" },
];

/** Preview: the band in either layout. Switching layouts plays the sequence again. */
export function StatsBandBlock() {
	const [layout, setLayout] = useState<StatsBandLayout>("divided");
	return (
		<div className="grid w-full justify-items-center gap-4">
			<SegmentedControl
				label="Stats layout"
				options={layoutOptions}
				value={layout}
				onValueChange={(next) => setLayout(next as StatsBandLayout)}
			/>
			<div className="w-full overflow-hidden rounded-window border border-line bg-page">
				<StatsBand
					key={layout}
					layout={layout}
					title="Read the world. File the story."
					description="Aegean evening desk, 16 to 22 Oct 2026."
				/>
			</div>
		</div>
	);
}

export default StatsBandBlock;
