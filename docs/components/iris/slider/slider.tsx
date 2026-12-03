"use client";

import {
	AnimatePresence,
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import type { MotionStyle, MotionValue } from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, PointerEvent, ReactNode } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { RollingNumber, physicalSpring } from "../lib/rolling-number";
import { cn } from "../lib/utils";

export type SliderValue = number | [number, number];
export interface SliderMark {
	value: number;
	label?: string;
}

export interface SliderProps<T extends SliderValue = number> {
	/** Visible label. Range thumbs are named from it unless `thumbLabels` says otherwise. */
	label: string;
	/** A number for one thumb, a pair for a range. */
	value?: T;
	defaultValue?: T;
	onValueChange?: (value: T) => void;
	/** Runs once a drag is released or a key changes the value, for work too heavy for every step. */
	onValueCommit?: (value: T) => void;
	min?: number;
	max?: number;
	step?: number;
	/** PageUp, PageDown, and Shift with an arrow move this far. Defaults to a tenth of the range. */
	largeStep?: number;
	/**
	 * Ticks on the track. A number draws a tick; a mark with a label also prints it under the track,
	 * and clicking it moves there.
	 */
	marks?: Array<number | SliderMark>;
	/** The closest two range thumbs may sit, in steps. */
	minStepsBetweenThumbs?: number;
	/** Formats the readout, the bubble, and the spoken value. */
	format?: (value: number) => string;
	/**
	 * Show the value beside the label. The bubble over the thumb still appears while dragging or
	 * focused.
	 */
	showValue?: boolean;
	/** Accessible names for the two range thumbs. */
	thumbLabels?: [string, string];
	/** Content beside the track, such as an icon or a mute button. */
	start?: ReactNode;
	end?: ReactNode;
	/** Submits the value with a form, one hidden input per thumb. */
	name?: string;
	disabled?: boolean;
	className?: string;
}

interface Drag {
	pointer: number;
	index: number | null;
	grab: number;
	x: number;
	raw: number;
	samples: Array<{ t: number; p: number }>;
}

const { spring, duration, blur } = motionTokens;
const enterEase = [...motionTokens.ease.enter] as [
	number,
	number,
	number,
	number,
];
const exitEase = [...motionTokens.ease.standard] as [
	number,
	number,
	number,
	number,
];
const thumbSpring = physicalSpring(spring.snappy);
const kickSpring = physicalSpring(spring.morph);
/**
 * Pixels of rubber-band travel past a limit, the velocity of a key press at a limit, and the pixel
 * size of a step that release momentum may choose.
 */
const STRETCH = 9,
	BUMP_PX = 150,
	SNAP_PX = 12;
/**
 * Rubber-band resistance, as in overscroll: travel past a limit gives less and less, and never more
 * than `limit` pixels. Shared with ElasticSlider, which allows a longer stretch.
 */
export const rubber = (distance: number, limit: number) =>
	Math.sign(distance) *
	(1 - 1 / ((Math.abs(distance) * 0.55) / limit + 1)) *
	limit;
/**
 * Where a release is heading, from a scroll-like deceleration (rate .99), in the same units as the
 * velocity.
 */
const project = (velocity: number) => velocity * 0.099;
const decimalsOf = (value: number) =>
	(String(value).split(".")[1] ?? "").length;
const clamp = (value: number, low: number, high: number) =>
	Math.min(high, Math.max(low, value));

/*
 * The chrome, shared with ElasticSlider so both read as one control: a 20px track the full width of
 * the root, a 24 × 16px knob riding inside it framed by 2px of fill, 3px tick dots cut at the thumb,
 * a value bubble over the thumb and mark labels under the track. Set `--slider-track`,
 * `--slider-thumb` (the knob's width), `--slider-knob` (its height) and `--slider-frame` on the root
 * to resize either slider.
 */
export const sliderRootClass =
	"group/slider grid w-full min-w-0 text-sm leading-body tracking-body text-ink select-none [--slider-frame:2px] [--slider-knob:16px] [--slider-thumb:24px] [--slider-track:20px] data-disabled:opacity-50 data-dragging:cursor-grabbing";
export const sliderHeaderClass =
	"flex min-w-0 items-baseline justify-between gap-4";
export const sliderReadoutClass =
	"inline-flex flex-none items-center gap-[.3em] whitespace-nowrap text-ink-2 tabular-nums";
/** The pointer surface around the track; keyboard access lives on the role="slider" thumb. */
export const sliderSurfaceClass =
	"relative h-control-md cursor-pointer touch-pan-y [-webkit-tap-highlight-color:transparent] [grid-area:1/2] group-data-disabled/slider:cursor-not-allowed group-data-dragging/slider:cursor-grabbing";
/**
 * The track spans the whole width; the rail, inset half a thumb, is the scale thumbs and ticks are
 * placed on.
 */
export const sliderTrackClass =
	"absolute inset-x-0 top-1/2 mt-[calc(var(--slider-track)/-2)] h-(--slider-track) rounded-full bg-control-track";
export const sliderRailClass =
	"absolute inset-y-0 right-[calc(var(--slider-thumb)/2)] left-[calc(var(--slider-thumb)/2)]";
export const sliderFillClass =
	"absolute inset-0 rounded-[inherit] bg-control-fill";
/** Ticks inside the fill are the "on" set, cut exactly at the thumb. */
const tick = "absolute top-1/2 mt-[-1.5px] ml-[-1.5px] size-[3px] rounded-full";
export const sliderTickClass = {
	off: cn(tick, "bg-[color-mix(in_oklab,var(--ink)_25%,transparent)]"),
	on: cn(tick, "bg-[color-mix(in_oklab,var(--control-glyph)_40%,transparent)]"),
};
/**
 * Thumbs and bubbles ride a layer as wide as the rail, so a percentage transform places them with
 * no measuring.
 */
export const sliderLayerClass =
	"@container pointer-events-none absolute inset-x-[calc(var(--slider-thumb)/2)] inset-y-0";
export const sliderThumbClass =
	"pointer-events-auto absolute top-1/2 right-0 box-border h-(--slider-knob) w-(--slider-thumb) [translate:50%_-50%] cursor-grab rounded-full border-0 bg-control-thumb shadow-thumb transition-shadow duration-fast ease-standard group-data-disabled/slider:cursor-not-allowed group-data-dragging/slider:cursor-grabbing after:absolute after:-inset-x-2.5 after:-inset-y-3.5 after:rounded-[inherit] after:content-[''] motion-reduce:transition-none";
/**
 * The bubble centers on the thumb until it would pass the component's edge, then holds there: --at
 * is the thumb position in percent of the track and cqw measures the track, so the clamp needs no
 * measuring. It floats higher on touch so a fingertip never hides it.
 */
export const sliderBubbleAnchorClass =
	"pointer-events-none absolute right-0 bottom-[calc(50%+var(--slider-thumb)/2+8px)] flex [translate:clamp(calc(100%-var(--edge)-var(--x)),50%,calc(100cqw+var(--edge)-var(--x)))_0] [--edge:calc(var(--slider-thumb)/2)] [--x:calc(var(--at,0)*1cqw)] pointer-coarse:bottom-[calc(50%+var(--slider-thumb)/2+18px)]";
export const sliderBubbleClass =
	"inline-flex min-h-7 items-center rounded-full border border-tooltip-border bg-tooltip-bg px-3 text-sm/[inherit] font-medium whitespace-nowrap text-tooltip-fg tabular-nums shadow-floating";
export const sliderMarksClass =
	"relative mx-[calc(var(--slider-thumb)/2)] -mt-1 mb-0 h-5 text-xs/[inherit] text-ink-3 tabular-nums [grid-area:2/2]";
export const sliderMarkClass =
	"absolute top-0 [translate:-50%_0] cursor-pointer whitespace-nowrap transition-[color] duration-fast ease-standard group-data-disabled/slider:cursor-not-allowed hover:text-ink data-on:text-ink-2 data-on:hover:text-ink data-[edge=end]:[translate:min(-50%,calc(-100%+var(--slider-thumb)/2))_0] data-[edge=start]:[translate:max(-50%,calc(var(--slider-thumb)/-2))_0] motion-reduce:transition-none";
/**
 * The fill runs on the full-width track, while thumb positions are percentages of the rail, so its
 * edges are placed with calc: the thumb's centre plus half a thumb plus the 2px of fill that frames
 * the knob. Without `from` the fill starts at the track's end.
 */
export function sliderFillClip(to: number, from?: number) {
	const edge = (at: number) =>
		`calc(var(--slider-thumb) / 2 + ${(at / 100).toFixed(5)} * (100% - var(--slider-thumb)) + var(--slider-frame))`;
	const left =
		from === undefined
			? "0px"
			: `calc(var(--slider-thumb) / 2 + ${(from / 100).toFixed(5)} * (100% - var(--slider-thumb)) - var(--slider-thumb) / 2 - var(--slider-frame))`;
	return `inset(0 calc(100% - ${edge(to)} - var(--slider-thumb) / 2) 0 ${left} round 999px)`;
}

/** The bubble pops up from the thumb and blurs away; reduced motion only fades it. */
export const sliderBubbleMotion = {
	in: { opacity: 0, scale: 0.6, y: 6, filter: `blur(${blur.subtle}px)` },
	rest: {
		opacity: 1,
		scale: 1,
		y: 0,
		filter: "blur(0px)",
		transitionEnd: { filter: "none" },
	},
	out: {
		opacity: 0,
		scale: 0.8,
		y: 4,
		filter: `blur(${blur.subtle}px)`,
		transition: { duration: duration.instant, ease: exitEase },
	},
	enter: {
		...spring.snappy,
		opacity: { duration: duration.fast, ease: enterEase },
		filter: { duration: duration.fast, ease: enterEase },
	},
};

interface ThumbProps {
	quiet: boolean;
	index: number;
	shown: MotionValue<number>;
	value: number;
	text: string;
	low: number;
	high: number;
	ariaLabel?: string;
	labelledBy?: string;
	active: boolean;
	lifted: boolean;
	bubble: boolean;
	disabled?: boolean;
	onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
	onFocus: (event: FocusEvent<HTMLDivElement>) => void;
	onBlur: () => void;
}

/**
 * The thumb rides a layer as wide as the track, so a percentage transform places it with no
 * measuring, on the server too.
 */
function Thumb({
	quiet,
	index,
	shown,
	value,
	text,
	low,
	high,
	ariaLabel,
	labelledBy,
	active,
	lifted,
	bubble,
	disabled,
	onKeyDown,
	onFocus,
	onBlur,
}: ThumbProps) {
	const reduced = useReducedMotion();
	const x = useTransform(shown, (current) => `${current - 100}%`);
	return (
		<motion.div
			className="absolute inset-0"
			style={{ x, zIndex: active ? 2 : 1 }}
		>
			<motion.div
				role="slider"
				data-thumb=""
				data-index={index}
				data-active={lifted || undefined}
				data-quiet={quiet || undefined}
				className={sliderThumbClass}
				tabIndex={disabled ? -1 : 0}
				aria-label={ariaLabel}
				aria-labelledby={ariaLabel ? undefined : labelledBy}
				aria-valuemin={low}
				aria-valuemax={high}
				aria-valuenow={value}
				aria-valuetext={text}
				aria-orientation="horizontal"
				aria-disabled={disabled || undefined}
				initial={false}
				// Held, the knob gives a little under the finger; it sits inside the track, so it never grows past it.
				animate={{ scale: lifted ? 0.9 : 1 }}
				transition={reduced ? { duration: 0 } : spring.snappy}
				onKeyDown={onKeyDown}
				onFocus={onFocus}
				onBlur={onBlur}
			/>
			<motion.span
				className={sliderBubbleAnchorClass}
				style={{ "--at": shown } as MotionStyle}
			>
				<AnimatePresence>
					{bubble && (
						<motion.span
							key="bubble"
							className={cn(sliderBubbleClass, "origin-bottom")}
							aria-hidden="true"
							initial={reduced ? { opacity: 0 } : sliderBubbleMotion.in}
							animate={sliderBubbleMotion.rest}
							exit={
								reduced
									? { opacity: 0, transition: { duration: duration.instant } }
									: sliderBubbleMotion.out
							}
							transition={
								reduced
									? { duration: duration.instant }
									: sliderBubbleMotion.enter
							}
						>
							<RollingNumber value={value} text={text} />
						</motion.span>
					)}
				</AnimatePresence>
			</motion.span>
		</motion.div>
	);
}

/**
 * A value or a range on a track. The thumb follows the pointer 1:1, rubber-bands past its limits,
 * and settles on the step grid with the velocity of the release; pressing the track springs the
 * nearest thumb there. A bubble with rolling digits rides the thumb while it is dragged or keyboard
 * focused. Arrows, Shift+arrows, PageUp, PageDown, Home, and End work as in a native range input.
 * Set `--slider-thumb` and `--slider-track` on the root (or through `className`) to resize; the
 * track is inset by half a thumb, so a thumb at either limit stays inside the box.
 */
export function Slider<T extends SliderValue = number>({
	label,
	value,
	defaultValue,
	onValueChange,
	onValueCommit,
	min = 0,
	max = 100,
	step: stepProp = 1,
	largeStep,
	marks,
	minStepsBetweenThumbs = 0,
	format,
	showValue = true,
	thumbLabels,
	start,
	end,
	name,
	disabled,
	className,
}: SliderProps<T>) {
	const reduced = useReducedMotion();
	const labelId = useId();
	const step = stepProp > 0 ? stepProp : 1;
	const span = max - min || 1;
	const isRange = Array.isArray(value ?? defaultValue);
	const toArray = (input: SliderValue | undefined) =>
		input === undefined
			? [min, max].slice(0, isRange ? 2 : 1)
			: Array.isArray(input)
				? [input[0], input[1]]
				: [input];
	const [internal, setInternal] = useState(() => toArray(defaultValue));
	const values = value === undefined ? internal : toArray(value);
	const decimals = Math.max(decimalsOf(step), decimalsOf(min));
	const formatValue =
		format ??
		((input: number) =>
			input.toLocaleString("en-US", {
				minimumFractionDigits: decimals,
				maximumFractionDigits: decimals,
			}));
	const gap = isRange ? minStepsBetweenThumbs * step : 0;
	const pct = (input: number) => ((input - min) / span) * 100;
	const valueAt = (percent: number) => min + (percent / 100) * span;
	const snap = (input: number) =>
		Number((min + Math.round((input - min) / step) * step).toFixed(decimals));
	const lowOf = (index: number, current: number[]) =>
		index === 1 ? current[0]! + gap : min;
	const highOf = (index: number, current: number[]) =>
		index === 0 && isRange ? current[1]! - gap : max;
	const settle = (index: number, input: number, current: number[]) =>
		clamp(
			snap(clamp(input, min, max)),
			lowOf(index, current),
			highOf(index, current),
		);

	const trackRef = useRef<HTMLDivElement>(null);
	const thumbsRef = useRef<HTMLDivElement>(null);
	const latest = useRef(values);
	const goal = useRef(values.map(pct));
	const drag = useRef<Drag | null>(null);
	const pointerFocus = useRef(false);
	const lingerTimer = useRef<number | undefined>(undefined);
	const [dragging, setDragging] = useState<number | null>(null);
	const [keyFocus, setKeyFocus] = useState<number | null>(null);
	const [linger, setLinger] = useState<number | null>(null);
	const [lastActive, setLastActive] = useState(isRange ? 1 : 0);
	const [quiet, setQuiet] = useState<number | null>(null);

	// Each thumb is a committed position plus a catch-up offset: a pressed track springs the offset to zero while the pointer moves the
	// position 1:1, so the thumb glides to the finger and never lags behind it.
	const pos0 = useMotionValue(pct(values[0]!)),
		pos1 = useMotionValue(pct(values[1] ?? values[0]!));
	const lag0 = useMotionValue(0),
		lag1 = useMotionValue(0);
	const shown0 = useTransform(() => pos0.get() + lag0.get());
	const shown1 = useTransform(() => pos1.get() + lag1.get());
	// The fill runs on the full-width track, while thumb positions are percentages of the rail inset
	// half a thumb from each end, so its edges are placed with calc: the thumb's centre plus half a
	// thumb plus the 2px of fill that frames the knob. A single thumb's fill starts at the track's end.
	const clipPath = useTransform(() =>
		sliderFillClip(
			clamp((isRange ? shown1 : shown0).get(), 0, 100),
			isRange ? clamp(shown0.get(), 0, 100) : undefined,
		),
	);
	const thumbs = [
		{ pos: pos0, lag: lag0, shown: shown0 },
		{ pos: pos1, lag: lag1, shown: shown1 },
	];

	const emit = (next: number[]) =>
		(isRange ? [next[0], next[1]] : next[0]) as T;
	function commit(index: number, next: number) {
		const current = latest.current;
		if (current[index] === next) return;
		const updated = current.map((item, at) => (at === index ? next : item));
		latest.current = updated;
		if (value === undefined) setInternal(updated);
		onValueChange?.(emit(updated));
	}

	// Values that arrive from outside a drag (keys, props, a clicked mark) spring the thumb to their place.
	useLayoutEffect(() => {
		latest.current = values;
		values.forEach((item, index) => {
			const target = pct(item),
				thumb = thumbs[index];
			if (drag.current?.index === index || goal.current[index] === target)
				return;
			goal.current[index] = target;
			const from = thumb!.pos.get() + thumb!.lag.get();
			thumb!.lag.jump(0);
			thumb!.pos.jump(from);
			if (reduced) thumb!.pos.jump(target);
			else animate(thumb!.pos, target, thumbSpring);
		});
	});
	useEffect(() => () => window.clearTimeout(lingerTimer.current), []);

	const thumbNode = (index: number) =>
		thumbsRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);
	/**
	 * Focus that follows a pointer keeps the thumb quiet: no ring and no bubble until a key is
	 * pressed.
	 */
	function focusFromPointer(index: number) {
		const node = thumbNode(index);
		if (!node || document.activeElement === node) return;
		setQuiet(index);
		pointerFocus.current = true;
		node.focus({ preventScroll: true });
		pointerFocus.current = false;
	}
	const trackWidth = () => trackRef.current?.getBoundingClientRect().width || 1;
	function nearest(at: number, current: number[]) {
		if (!isRange) return 0;
		const low = Math.abs(at - pct(current[0]!)),
			high = Math.abs(at - pct(current[1]!));
		return low === high ? (at < pct(current[0]!) ? 0 : 1) : low < high ? 0 : 1;
	}
	function holdBubble(index: number) {
		window.clearTimeout(lingerTimer.current);
		setLinger(index);
		lingerTimer.current = window.setTimeout(() => setLinger(null), 700);
	}

	/**
	 * Starts tracking one thumb. A press on the track springs the thumb over from where it was; a
	 * grabbed thumb keeps its grab offset.
	 */
	function begin(state: Drag, index: number, at: number, press: boolean) {
		const thumb = thumbs[index]!;
		const from = thumb.pos.get() + thumb.lag.get();
		state.index = index;
		state.grab = press ? 0 : at - from;
		thumb.lag.jump(0);
		thumb.pos.jump(from);
		setDragging(index);
		setLastActive(index);
		window.clearTimeout(lingerTimer.current);
		setLinger(null);
		focusFromPointer(index);
		if (press) follow(state, at, 0, true);
	}
	/**
	 * Places the dragged thumb under the pointer, with resistance past its limits, and commits the
	 * stepped value beneath it.
	 */
	function follow(state: Drag, at: number, time: number, press = false) {
		const index = state.index;
		if (index === null) return;
		const thumb = thumbs[index],
			current = latest.current,
			width = trackWidth();
		const raw = at - state.grab;
		const low = pct(lowOf(index, current)),
			high = pct(highOf(index, current));
		const edge = clamp(raw, low, high);
		const placed = reduced
			? edge
			: edge + (rubber(((raw - edge) / 100) * width, STRETCH) / width) * 100;
		if (press && !reduced) {
			const from = thumb!.pos.get();
			thumb!.pos.jump(placed);
			thumb!.lag.jump(from - placed);
			animate(thumb!.lag, 0, thumbSpring);
		} else thumb!.pos.set(placed);
		state.raw = raw;
		state.samples.push({ t: time, p: placed });
		if (state.samples.length > 6) state.samples.shift();
		commit(index, settle(index, valueAt(raw), current));
	}

	function onPointerDown(event: PointerEvent<HTMLDivElement>) {
		if (disabled || event.button !== 0 || !event.isPrimary) return;
		const rect = trackRef.current?.getBoundingClientRect();
		if (!rect) return;
		const at = ((event.clientX - rect.left) / (rect.width || 1)) * 100;
		const grabbed = (event.target as HTMLElement).closest<HTMLElement>(
			"[data-thumb]",
		);
		const current = latest.current;
		event.currentTarget.setPointerCapture(event.pointerId);
		const state: Drag = {
			pointer: event.pointerId,
			index: null,
			grab: 0,
			x: event.clientX,
			raw: at,
			samples: [],
		};
		drag.current = state;
		// Stacked range thumbs wait for the first movement to decide which one the pointer means.
		if (grabbed && isRange && current[0] === current[1]) {
			focusFromPointer(Number(grabbed.dataset.index));
			return;
		}
		begin(
			state,
			grabbed ? Number(grabbed.dataset.index) : nearest(at, current),
			at,
			!grabbed,
		);
		state.samples = [
			{ t: event.timeStamp, p: thumbs[state.index ?? 0]!.pos.get() },
		];
	}
	function onPointerMove(event: PointerEvent<HTMLDivElement>) {
		const state = drag.current;
		if (!state || state.pointer !== event.pointerId) return;
		const rect = trackRef.current?.getBoundingClientRect();
		if (!rect) return;
		const at = ((event.clientX - rect.left) / (rect.width || 1)) * 100;
		if (state.index === null) {
			const dx = event.clientX - state.x;
			if (Math.abs(dx) < 2) return;
			begin(state, dx < 0 ? 0 : 1, at - (dx / (rect.width || 1)) * 100, false);
		}
		follow(state, at, event.timeStamp);
	}
	function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
		const state = drag.current;
		if (!state || state.pointer !== event.pointerId) return;
		drag.current = null;
		const index = state.index;
		if (index === null) return;
		const thumb = thumbs[index],
			current = latest.current,
			width = trackWidth();
		// Velocity from the last few frames, in percent per second; a pointer that paused before letting go carries none.
		const samples = state.samples,
			first = samples[0],
			last = samples.at(-1);
		const elapsed = last && first ? (last.t - first.t) / 1000 : 0;
		// A release during the catch-up spring keeps that spring's speed too.
		const velocity =
			(last && first && elapsed > 0.008 && event.timeStamp - last.t < 60
				? (last.p - first.p) / elapsed
				: 0) + thumb!.lag.getVelocity();
		// On a coarse grid the release momentum may carry the thumb one step further, never more.
		const stepPct = (step / span) * 100;
		const carry =
			event.type === "pointerup" && (stepPct / 100) * width >= SNAP_PX
				? clamp(project(velocity), -stepPct, stepPct)
				: 0;
		const next = settle(index, valueAt(state.raw + carry), current);
		const from = thumb!.pos.get() + thumb!.lag.get(),
			target = pct(next);
		thumb!.lag.jump(0);
		thumb!.pos.jump(from);
		goal.current[index] = target;
		if (reduced) thumb!.pos.jump(target);
		else animate(thumb!.pos, target, { ...thumbSpring, velocity });
		commit(index, next);
		setDragging(null);
		holdBubble(index);
		onValueCommit?.(emit(latest.current));
	}

	function onKeyDown(index: number, event: KeyboardEvent<HTMLDivElement>) {
		if (disabled) return;
		const current = latest.current,
			now = current[index];
		const large = largeStep ?? Math.max(step, snap(min + span / 10) - min);
		const moves: Record<string, number> = {
			ArrowRight: step,
			ArrowUp: step,
			ArrowLeft: -step,
			ArrowDown: -step,
			PageUp: large,
			PageDown: -large,
		};
		let wanted: number;
		if (event.key === "Home") wanted = lowOf(index, current);
		else if (event.key === "End") wanted = highOf(index, current);
		else if (event.key in moves)
			wanted =
				now! +
				(event.shiftKey && event.key.startsWith("Arrow")
					? Math.sign(moves[event.key]!) * large
					: moves[event.key]!);
		else return;
		event.preventDefault();
		setKeyFocus(index);
		setQuiet(null);
		setLastActive(index);
		const next = settle(index, wanted, current);
		// At a limit the thumb strains toward the press and springs home, so the key still answers.
		if (next === now) {
			const toward = Math.sign(wanted - now);
			if (toward && !reduced)
				animate(thumbs[index]!.pos, goal.current[index]!, {
					...kickSpring,
					velocity: ((toward * BUMP_PX) / trackWidth()) * 100,
				});
			return;
		}
		commit(index, next);
		onValueCommit?.(emit(latest.current));
	}

	function jumpTo(target: number) {
		if (disabled) return;
		const current = latest.current,
			index = nearest(pct(target), current);
		const next = settle(index, target, current);
		setLastActive(index);
		focusFromPointer(index);
		if (next === current[index]) return;
		commit(index, next);
		onValueCommit?.(emit(latest.current));
	}

	const markList = (marks ?? [])
		.map((mark) => (typeof mark === "number" ? { value: mark } : mark))
		.filter((mark) => mark.value >= min && mark.value <= max);
	const ticks = markList.filter((mark) => mark.value > min && mark.value < max);
	const labelled = markList.filter((mark) => mark.label);
	const inRange = (mark: number) =>
		isRange ? mark >= values[0]! && mark <= values[1]! : mark <= values[0]!;
	const names = thumbLabels ?? [`${label}, minimum`, `${label}, maximum`];

	return (
		<div
			className={cn(sliderRootClass, className)}
			data-disabled={disabled || undefined}
			data-dragging={dragging !== null || undefined}
			data-marks={labelled.length > 0 || undefined}
		>
			<div className={sliderHeaderClass}>
				<span id={labelId} className="min-w-0 font-medium">
					{label}
				</span>
				{showValue && (
					<span className={sliderReadoutClass} aria-hidden="true">
						<RollingNumber value={values[0]!} text={formatValue(values[0]!)} />
						{isRange && (
							<>
								<span className="text-ink-3">–</span>
								<RollingNumber
									value={values[1]!}
									text={formatValue(values[1]!)}
								/>
							</>
						)}
					</span>
				)}
			</div>
			<div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center">
				{start && <div className="mr-3 flex [grid-area:1/1]">{start}</div>}
				{/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the pointer surface around the track; keyboard access lives on the role="slider" thumb */}
				<div
					className={sliderSurfaceClass}
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={onPointerEnd}
					onPointerCancel={onPointerEnd}
					onLostPointerCapture={onPointerEnd}
					onMouseDown={(event) => event.preventDefault()}
				>
					<div className={sliderTrackClass}>
						<div ref={trackRef} className={sliderRailClass}>
							{ticks.map((mark) => (
								<span
									key={mark.value}
									className={sliderTickClass.off}
									style={{ left: `${pct(mark.value)}%` }}
								/>
							))}
						</div>
						<motion.div className={sliderFillClass} style={{ clipPath }}>
							<div className={sliderRailClass}>
								{ticks.map((mark) => (
									<span
										key={mark.value}
										className={sliderTickClass.on}
										style={{ left: `${pct(mark.value)}%` }}
									/>
								))}
							</div>
						</motion.div>
					</div>
					<div ref={thumbsRef} className={sliderLayerClass}>
						{values.map((item, index) => (
							<Thumb
								key={index}
								quiet={quiet === index}
								index={index}
								shown={thumbs[index]!.shown}
								value={item}
								text={formatValue(item)}
								low={lowOf(index, values)}
								high={highOf(index, values)}
								ariaLabel={isRange ? names[index] : undefined}
								labelledBy={labelId}
								active={lastActive === index}
								lifted={dragging === index}
								bubble={
									dragging === index || keyFocus === index || linger === index
								}
								disabled={disabled}
								onKeyDown={(event) => onKeyDown(index, event)}
								onFocus={(event) => {
									if (
										!pointerFocus.current &&
										event.currentTarget.matches(":focus-visible")
									)
										setKeyFocus(index);
								}}
								onBlur={() => {
									setKeyFocus((current) =>
										current === index ? null : current,
									);
									setQuiet((current) => (current === index ? null : current));
								}}
							/>
						))}
					</div>
				</div>
				{end && <div className="ml-3 flex [grid-area:1/3]">{end}</div>}
				{labelled.length > 0 && (
					<div className={sliderMarksClass} aria-hidden="true">
						{labelled.map((mark) => (
							// oxlint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- mark labels are aria-hidden pointer shortcuts; keys reach every value through the thumb
							<span
								key={mark.value}
								className={sliderMarkClass}
								data-on={inRange(mark.value) || undefined}
								data-edge={
									mark.value === min
										? "start"
										: mark.value === max
											? "end"
											: undefined
								}
								style={{ left: `${pct(mark.value)}%` }}
								onClick={() => jumpTo(mark.value)}
							>
								{mark.label}
							</span>
						))}
					</div>
				)}
			</div>
			{name &&
				values.map((item, index) => (
					<input
						key={index}
						type="hidden"
						name={name}
						value={item}
						disabled={disabled}
					/>
				))}
		</div>
	);
}

export default Slider;
