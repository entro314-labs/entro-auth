"use client";

/* Three ways to rotate a set of logos through a few fixed slots: carousel, flip and swap. Each plays only while on screen and the tab is visible, stops while `paused`, and leaves the
 * logos it shows to a separate list for assistive technology (they are aria-hidden here, being duplicates). */

import {
	AnimatePresence,
	motion,
	useInView,
	usePageInView,
	useReducedMotion,
} from "motion/react";
import type { Transition, Variants } from "motion/react";
import { memo, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { cn } from "../../lib/utils";

export interface LogoCycleProps {
	/** The logos, one node each. */
	items: ReactNode[];
	/** How many slots show at once, capped at the number of logos. */
	columns?: number;
	/** Holds the current logos in place. */
	paused?: boolean;
	className?: string;
}

/** Plays while the cycle is near the viewport, the tab is visible and nothing paused it. */
function usePlaying(paused: boolean | undefined) {
	const ref = useRef<HTMLDivElement>(null);
	const pageVisible = usePageInView();
	const inView = useInView(ref, { margin: "100px" });
	return { ref, playing: pageVisible && inView && !paused };
}

const grid = (count: number) => ({
	gridTemplateColumns: `repeat(var(--column-count,${count}), minmax(0, 1fr))`,
});

/* ── carousel: each column cycles its own share of the logos, the change rippling across the row ── */

const CAROUSEL_INTERVAL = 2400;
const CAROUSEL_STAGGER = 0.125;
const CAROUSEL_DURATION = 0.5;
const easeOutQuad = [0.25, 0.46, 0.45, 0.94] as const;

/** Columns that each cycle their own share of the logos, the change rippling from left to right. */
export function LogoCarousel({
	items,
	columns = 4,
	paused,
	className,
}: LogoCycleProps) {
	const count = Math.min(columns, items.length);
	const lanes = Array.from({ length: count }, (_, lane) =>
		items.filter((_item, index) => index % count === lane),
	);
	const reduced = !!useReducedMotion();
	const { ref, playing } = usePlaying(paused);
	const [step, setStep] = useState(0);
	useEffect(() => {
		if (!playing) return;
		const id = window.setInterval(
			() => setStep((current) => current + 1),
			CAROUSEL_INTERVAL,
		);
		return () => window.clearInterval(id);
	}, [playing]);
	if (count === 0) return null;
	return (
		<div
			ref={ref}
			aria-hidden="true"
			className={cn("grid", className)}
			style={grid(count)}
		>
			{lanes.map((lane, index) => (
				<CarouselLane
					key={index}
					logos={lane}
					lane={index}
					active={step % lane.length}
					reduced={reduced}
				/>
			))}
		</div>
	);
}

const CarouselLane = memo(function CarouselLane({
	logos,
	lane,
	active,
	reduced,
}: {
	logos: ReactNode[];
	lane: number;
	active: number;
	reduced: boolean;
}) {
	const transition: Transition = {
		ease: easeOutQuad,
		duration: CAROUSEL_DURATION,
		delay: lane * CAROUSEL_STAGGER,
	};
	// The entering state must not branch on reduced motion (the server cannot know it); travel and blur jump instead.
	const enter: Transition = reduced
		? { ...transition, transform: { duration: 0 }, filter: { duration: 0 } }
		: transition;
	return (
		<div className="relative h-12 min-w-0">
			<AnimatePresence mode="popLayout" initial={false}>
				<motion.div
					key={`${lane}-${active}`}
					className="flex size-full items-center justify-center"
					initial={{
						opacity: 0,
						transform: "translateY(60%)",
						filter: "blur(2px)",
					}}
					animate={{
						opacity: 1,
						transform: "translateY(0%)",
						filter: "blur(0px)",
						transition: enter,
					}}
					exit={
						reduced
							? { opacity: 0, transition }
							: {
									opacity: 0,
									transform: "translateY(-50%)",
									filter: "blur(3px)",
									transition,
								}
					}
				>
					{logos[active]}
				</motion.div>
			</AnimatePresence>
		</div>
	);
});

/* ── flip: cards turn over one after another to show the next batch ── */

const FLIP_INTERVAL = 3500;
const FLIP_STAGGER = 160;
const FLIP_DURATION = 600;

/** Cards in a row that turn over one after another to show the next batch of logos. */
export function LogoFlip({
	items,
	columns = 4,
	paused,
	className,
}: LogoCycleProps) {
	const total = items.length;
	const cards = Math.min(columns, total);
	const { ref, playing: visible } = usePlaying(paused);
	const playing = visible && total > cards;
	const [offset, setOffset] = useState(0);
	const [flipped, setFlipped] = useState(0);

	useEffect(() => {
		if (!playing) return;
		const timers = new Set<number>();
		let busy = false;
		const later = (callback: () => void, delay: number) => {
			const id = window.setTimeout(() => {
				timers.delete(id);
				callback();
			}, delay);
			timers.add(id);
		};
		const settle = () => {
			setOffset((current) => current + cards);
			setFlipped(0);
			busy = false;
		};
		const wave = () => {
			if (busy) return;
			busy = true;
			for (let slot = 0; slot < cards; slot++)
				later(() => setFlipped(slot + 1), slot * FLIP_STAGGER);
			later(settle, (cards - 1) * FLIP_STAGGER + FLIP_DURATION + 50);
		};
		const id = window.setInterval(wave, FLIP_INTERVAL);
		return () => {
			window.clearInterval(id);
			timers.forEach((timer) => window.clearTimeout(timer));
			// Off screen, paused or hidden: committing the interrupted wave is invisible, and play resumes from its batch.
			if (busy) settle();
		};
	}, [playing, cards]);

	if (total === 0) return null;
	return (
		<div
			ref={ref}
			aria-hidden="true"
			className={cn("grid gap-2", className)}
			style={grid(cards)}
		>
			{Array.from({ length: cards }, (_, slot) => (
				<div key={slot} className="h-20 min-w-0 perspective-[1000px]">
					{/* Remounting after each wave returns the card to 0deg without a transition. */}
					<div
						key={offset}
						className={cn(
							// tokens-allow: the flip runs FLIP_DURATION, which the wave timer waits on
							"relative size-full transition-transform duration-600 ease-in-out-strong transform-3d motion-reduce:transition-none",
							slot < flipped
								? "rotate-x-180 motion-reduce:rotate-x-0"
								: "rotate-x-0",
						)}
					>
						<FlipFace className="rotate-x-0">
							{items[(slot + offset) % total]}
						</FlipFace>
						<FlipFace className="rotate-x-180">
							{items[(slot + offset + cards) % total]}
						</FlipFace>
					</div>
				</div>
			))}
		</div>
	);
}

function FlipFace({
	className,
	children,
}: {
	className: string;
	children: ReactNode;
}) {
	return (
		<div
			className={cn(
				"absolute inset-0 flex items-center justify-center rounded-card border border-line-soft bg-inset px-2 backface-hidden",
				className,
			)}
		>
			{children}
		</div>
	);
}

/* ── swap: one slot at a time takes the next logo, in a scattered order ── */

const SWAP_INTERVAL = 1500;
const easeInOutExpo = [0.87, 0, 0.13, 1] as const;
const swapTransition: Transition = { duration: 0.9, ease: easeInOutExpo };
const swapVariants: Variants = {
	initial: { opacity: 0, transform: "translateY(50%)" },
	animate: {
		opacity: 1,
		transform: "translateY(0%)",
		transition: { ...swapTransition, delay: 0.1 },
	},
	exit: {
		opacity: 0,
		transform: "translateY(-50%)",
		transition: swapTransition,
	},
};

const swapRank = (slot: number) => (slot * 1.618) % 1;

/** Golden-ratio steps scatter the slots like a shuffle the server renders the same way. */
function swapOrder(slots: number) {
	return Array.from({ length: slots }, (_, slot) => slot).toSorted(
		(a, b) => swapRank(a) - swapRank(b),
	);
}

/**
 * Slots that take the next logo one at a time, in a scattered order, so the row is never all moving
 * at once.
 */
export function LogoSwap({
	items,
	columns = 4,
	paused,
	className,
}: LogoCycleProps) {
	const total = items.length;
	const slots = Math.min(columns, total);
	const order = swapOrder(slots);
	// Queued in swap order so the slots start in the given order; each slot then takes the next logo on its turn,
	// which keeps duplicates off screen.
	const queue = [...order.map((slot) => items[slot]), ...items.slice(slots)];
	const reduced = !!useReducedMotion();
	const { ref, playing: visible } = usePlaying(paused);
	const playing = visible && total > slots && !reduced;
	const [step, setStep] = useState(0);
	useEffect(() => {
		if (!playing) return;
		const id = window.setInterval(
			() => setStep((current) => current + 1),
			SWAP_INTERVAL,
		);
		return () => window.clearInterval(id);
	}, [playing]);
	if (total === 0) return null;
	return (
		<div
			ref={ref}
			aria-hidden="true"
			className={cn("grid", className)}
			style={grid(slots)}
		>
			{Array.from({ length: slots }, (_, slot) => {
				const turn = order.indexOf(slot);
				const swaps = Math.ceil((step - turn) / slots);
				const index = (turn + swaps * slots) % total;
				return (
					// The bleed holds the feathered edge, so logos at rest are never dimmed.
					<div
						key={slot}
						className="-my-3 grid h-20 min-w-0 grid-cols-1 grid-rows-1 overflow-hidden mask-[linear-gradient(to_bottom,transparent,#000_15%,#000_85%,transparent)] py-3"
					>
						<AnimatePresence initial={false}>
							<motion.div
								key={index}
								className="col-start-1 row-start-1 flex min-h-0 min-w-0 items-center justify-center"
								variants={swapVariants}
								initial="initial"
								animate="animate"
								exit="exit"
							>
								{queue[index]}
							</motion.div>
						</AnimatePresence>
					</div>
				);
			})}
		</div>
	);
}
