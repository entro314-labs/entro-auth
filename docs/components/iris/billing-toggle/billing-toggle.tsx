"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Transition, Variants } from "motion/react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { AnimatedCounter } from "../animated-counter/animated-counter";
import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export interface BillingToggleOption {
	value: string;
	label: string;
	/** Short savings note, e.g. "Save 20%". */
	badge?: string;
	/** Badge text once this option is selected, e.g. "You save $48". Defaults to `badge`. */
	activeBadge?: string;
}

export interface BillingToggleProps {
	value: string;
	onValueChange: (value: string) => void;
	options?: BillingToggleOption[];
	/** Accessible name of the group. */
	label?: string;
	size?: "md" | "lg";
	className?: string;
}

const { duration, ease, blur } = motionTokens;

/** Critically damped: the thumb glides and lands without overshoot. */
const glide: Transition = motionTokens.spring.smooth;

const DEFAULT_OPTIONS: BillingToggleOption[] = [
	{ value: "monthly", label: "Monthly" },
	{ value: "yearly", label: "Yearly", badge: "Save 20%" },
];

const swap: Variants = {
	hidden: { opacity: 0, y: "0.45em", filter: `blur(${blur.subtle}px)` },
	shown: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: { duration: duration.standard, ease: [...ease.enter] },
	},
	gone: {
		opacity: 0,
		y: "-0.45em",
		filter: `blur(${blur.subtle}px)`,
		transition: { duration: duration.fast, ease: [...ease.standard] },
	},
};
const still: Variants = {
	hidden: { opacity: 0 },
	shown: { opacity: 1, transition: { duration: duration.fast } },
	gone: { opacity: 0, transition: { duration: 0 } },
};

/**
 * Text that swaps in place. Every candidate sits in the same grid cell, so the box always has the
 * width of the longest one and nothing around it moves when the text changes.
 */
function StableSwap({
	text,
	candidates,
	reduced,
	className,
}: {
	text: string;
	candidates: string[];
	reduced: boolean;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"relative inline-grid justify-items-center overflow-y-clip [overflow-clip-margin:2px]",
				className,
			)}
		>
			{[...new Set(candidates)].map((candidate) => (
				<span
					key={candidate}
					className="invisible [grid-area:1/1]"
					aria-hidden="true"
				>
					{candidate}
				</span>
			))}
			<AnimatePresence initial={false}>
				<motion.span
					key={text}
					className="inline-block [grid-area:1/1]"
					variants={reduced ? still : swap}
					initial="hidden"
					animate="shown"
					exit="gone"
				>
					{text}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}

interface Thumb {
	x: number;
	width: number;
}

/** One thumb for the whole track; its position and width are measured from the selected option. */
const THUMB =
	"pointer-events-none absolute -z-1 rounded-button bg-surface shadow-[0_0_0_1px_var(--line-soft),var(--shadow-resting)] dark:shadow-[0_0_0_1px_var(--line),var(--shadow-resting)]";

/**
 * A billing period switch. One thumb glides between the options on a critically damped spring, and
 * the savings note on the cheaper period tints and rewrites itself in place once it is chosen.
 */
export function BillingToggle({
	value,
	onValueChange,
	options = DEFAULT_OPTIONS,
	label = "Billing period",
	size = "md",
	className,
}: BillingToggleProps) {
	const reduced = !!useReducedMotion();
	const rootRef = useRef<HTMLDivElement>(null);
	const refs = useRef<Array<HTMLButtonElement | null>>([]);
	const [thumb, setThumb] = useState<Thumb | null>(null);
	const selectedIndex = Math.max(
		0,
		options.findIndex((option) => option.value === value),
	);

	const measure = useCallback(() => {
		const node = refs.current[selectedIndex];
		if (!node) return;
		setThumb((current) =>
			current &&
			current.x === node.offsetLeft &&
			current.width === node.offsetWidth
				? current
				: { x: node.offsetLeft, width: node.offsetWidth },
		);
	}, [selectedIndex]);

	useLayoutEffect(() => {
		measure();
		const root = rootRef.current;
		if (!root || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(root);
		return () => observer.disconnect();
	}, [measure]);

	const onKeyDown = (
		event: KeyboardEvent<HTMLButtonElement>,
		index: number,
	) => {
		const step =
			event.key === "ArrowRight" || event.key === "ArrowDown"
				? 1
				: event.key === "ArrowLeft" || event.key === "ArrowUp"
					? -1
					: 0;
		const target =
			event.key === "Home"
				? 0
				: event.key === "End"
					? options.length - 1
					: step
						? (index + step + options.length) % options.length
						: -1;
		if (target < 0) return;
		event.preventDefault();
		onValueChange(options[target]!.value);
		refs.current[target]?.focus();
	};

	return (
		<div
			ref={rootRef}
			role="radiogroup"
			aria-label={label}
			className={cn(
				// Override --billing-accent on any ancestor to recolor the savings note.
				size === "lg"
					? "text-base [--bt-h:42px] [--bt-pad:4px]"
					: "text-sm [--bt-h:34px] [--bt-pad:3px]",
				"relative isolate inline-flex max-w-full items-center rounded-button border border-line-soft bg-hover p-(--bt-pad) font-body leading-none tracking-body [--bt-accent:var(--billing-accent,var(--green))]",
				className,
			)}
			data-size={size}
		>
			{thumb ? (
				<motion.span
					className={cn(
						THUMB,
						"top-(--bt-pad) bottom-(--bt-pad) left-0 will-change-[transform,width]",
					)}
					aria-hidden="true"
					initial={false}
					animate={{ x: thumb.x, width: thumb.width }}
					transition={reduced ? { duration: 0 } : glide}
				/>
			) : null}
			{options.map((option, index) => {
				const selected = index === selectedIndex;
				const badgeText = selected
					? (option.activeBadge ?? option.badge)
					: option.badge;
				const candidates = [option.badge, option.activeBadge].filter(
					(text): text is string => !!text,
				);
				return (
					// A button keeps the label and savings badge inside one focusable option; the role and arrow keys follow the radio pattern.
					<button
						key={option.value}
						ref={(node) => {
							refs.current[index] = node;
						}}
						type="button"
						role="radio"
						aria-checked={selected}
						tabIndex={selected ? 0 : -1}
						className={cn(
							"group/option relative inline-flex h-(--bt-h) min-w-0 items-center rounded-button border-0 bg-transparent tracking-[inherit] whitespace-nowrap transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] [font:inherit]",
							size === "lg"
								? badgeText
									? "pr-1.5 pl-[18px]"
									: "px-[18px]"
								: badgeText
									? "pr-[5px] pl-[14px]"
									: "px-[14px]",
							selected
								? "cursor-default text-ink"
								: "cursor-pointer text-ink-3 hover:text-ink-2",
						)}
						data-selected={selected || undefined}
						onClick={() => onValueChange(option.value)}
						onKeyDown={(event) => onKeyDown(event, index)}
					>
						{selected && !thumb ? (
							<span className={cn(THUMB, "inset-0")} aria-hidden="true" />
						) : null}
						<span
							className={cn(
								"relative inline-flex items-center gap-2 transition-transform duration-fast ease-standard motion-reduce:transition-none",
								!selected && "group-active/option:scale-[.97]",
							)}
						>
							<span className="font-medium">{option.label}</span>
							{badgeText ? (
								// The savings note: quiet until its option is chosen, then it takes the accent tint.
								<span
									className={cn(
										"inline-flex h-[calc(var(--bt-h)-10px)] items-center rounded-full px-2 text-xs leading-none font-medium tabular-nums transition-[background-color,color] duration-standard ease-standard motion-reduce:transition-none",
										selected
											? "bg-[color-mix(in_oklab,var(--bt-accent)_13%,transparent)] text-[color-mix(in_oklab,var(--bt-accent)_88%,var(--ink))] dark:bg-[color-mix(in_oklab,var(--bt-accent)_18%,transparent)] dark:text-(--bt-accent)"
											: "bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] text-ink-2",
									)}
									data-active={selected || undefined}
								>
									<StableSwap
										text={badgeText}
										candidates={candidates}
										reduced={reduced}
									/>
								</span>
							) : null}
						</span>
					</button>
				);
			})}
		</div>
	);
}

export interface BillingPriceProps {
	amount: number;
	currency?: string;
	/** Period after the price, e.g. "per month". Swaps in place when it changes. */
	period?: string;
	/** Previous price, shown struck through when it is higher than `amount`. */
	was?: number;
	decimals?: number;
	className?: string;
}

const clip: Transition = motionTokens.spring.smooth;

/**
 * A price that rolls to its new amount. The old price and the period ease their width, so nothing
 * beside them jumps.
 */
export function BillingPrice({
	amount,
	currency = "$",
	period,
	was,
	decimals = 0,
	className,
}: BillingPriceProps) {
	const reduced = !!useReducedMotion();
	const showWas = was !== undefined && was > amount;
	const periodRef = useRef<HTMLSpanElement>(null);
	const [periodWidth, setPeriodWidth] = useState<number | null>(null);

	useLayoutEffect(() => {
		const sizer = periodRef.current;
		if (sizer) setPeriodWidth(sizer.offsetWidth);
	}, [period]);

	return (
		<span
			className={cn(
				"inline-flex min-w-0 flex-wrap items-end gap-x-[10px] gap-y-1",
				className,
			)}
		>
			<span className="inline-flex items-start font-display text-3xl leading-none font-normal tracking-display text-ink tabular-nums">
				<span className="mt-[.12em] mr-[.04em] text-[.55em] text-ink-2">
					{currency}
				</span>
				<span className="inline-flex [&>span]:tracking-[inherit]! [&>span]:[font:inherit]!">
					<AnimatedCounter value={amount} decimals={decimals} />
				</span>
			</span>
			<span className="inline-flex items-baseline pb-[.3em] text-sm leading-body whitespace-nowrap text-ink-3">
				<AnimatePresence initial={false}>
					{showWas ? (
						<motion.span
							key="was"
							className="inline-block overflow-x-clip"
							initial={reduced ? { opacity: 0 } : { opacity: 0, width: 0 }}
							animate={{ opacity: 1, width: "auto" }}
							exit={
								reduced
									? { opacity: 0, transition: { duration: 0 } }
									: {
											opacity: 0,
											width: 0,
											transition: {
												...clip,
												opacity: { duration: duration.fast },
											},
										}
							}
							transition={
								reduced
									? { duration: duration.fast }
									: {
											...clip,
											opacity: {
												duration: duration.standard,
												ease: [...ease.enter],
											},
										}
							}
						>
							<del className="inline-block pr-1.5 text-ink-3 tabular-nums decoration-1">
								{currency}
								{was.toFixed(decimals)}
							</del>
						</motion.span>
					) : null}
				</AnimatePresence>
				{period ? (
					<motion.span
						className="relative inline-block overflow-x-clip [overflow-clip-margin:2px]"
						initial={false}
						animate={periodWidth === null ? undefined : { width: periodWidth }}
						transition={reduced ? { duration: 0 } : clip}
					>
						<span
							ref={periodRef}
							className="invisible inline-block"
							aria-hidden="true"
						>
							{period}
						</span>
						<AnimatePresence initial={false}>
							<motion.span
								key={period}
								className="absolute top-0 left-0 inline-block"
								variants={reduced ? still : swap}
								initial="hidden"
								animate="shown"
								exit="gone"
							>
								{period}
							</motion.span>
						</AnimatePresence>
					</motion.span>
				) : null}
			</span>
		</span>
	);
}

export default BillingToggle;
