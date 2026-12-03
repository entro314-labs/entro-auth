"use client";

import {
	AnimatePresence,
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import type { MotionValue, Variants } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";

import { motionTokens } from "./motion-tokens";

/*
 * Shared by Slider and ElasticSlider: a formatted number whose digits roll like an odometer in the
 * direction the value moved, and the spring their thumbs settle on.
 */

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
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Motion drops velocity on time-defined springs, so anything a gesture hands off to runs the same
 * spring written as stiffness and damping. Positions are percentages of a track, so the rest
 * thresholds sit far below a pixel.
 */
export const physicalSpring = (
	{ visualDuration, bounce }: { visualDuration: number; bounce: number },
	restDelta = 0.002,
) => {
	const root = (2 * Math.PI) / (visualDuration * 1.2);
	return {
		type: "spring" as const,
		stiffness: root * root,
		damping: 2 * (1 - bounce) * root,
		restDelta,
		restSpeed: restDelta * 10,
	};
};
const wheelSpring = physicalSpring(spring.snappy);

type Part = { key: string; digit: number } | { key: string; text: string };
/**
 * A digit column is a wheel whose window reaches a little past the line box and feathers out, so a
 * turning digit fades at the edge.
 */
// tokens-allow: mask alpha gradient, only the alpha channel is read
const column =
	"relative inline-block overflow-x-visible overflow-y-clip [--feather:.2em] -my-(--feather) py-(--feather) mask-[linear-gradient(to_bottom,transparent,#000_calc(var(--feather)*1.5),#000_calc(100%-var(--feather)*1.5),transparent)]";
const isDigit = (char: string) => char >= "0" && char <= "9";

/**
 * Digits are keyed by place value and the text around them by side, so $950 → $1,000 opens a column
 * and a comma while the rest roll.
 */
function partsOf(text: string): Part[] {
	const chars = Array.from(text);
	const first = chars.findIndex(isDigit);
	const last = chars.length - 1 - [...chars].toReversed().findIndex(isDigit);
	let place = chars.filter(isDigit).length;
	// Text between two digit places ("30 requests / 10 s") can repeat a character; its offset in that run keeps keys unique.
	let run = 0;
	return chars.map((char, index): Part => {
		if (first === -1 || index < first)
			return { key: `p${index}${char}`, text: char };
		if (index > last)
			return { key: `s${chars.length - index}${char}`, text: char };
		if (isDigit(char)) {
			run = 0;
			return { key: `d${--place}`, digit: Number(char) };
		}
		return { key: `g${place}.${run++}${char}`, text: char };
	});
}

/* A new column opens its width while it rises in the direction of change; a leaving one closes on a spring that never passes zero. */
const slot: Variants = {
	enter: (direction: number) => ({
		width: 0,
		scale: 0.6,
		opacity: 0,
		y: `${direction * 0.3}em`,
		filter: `blur(${blur.soft}px)`,
	}),
	center: {
		width: "auto",
		scale: 1,
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transitionEnd: { filter: "none" },
		transition: {
			width: spring.morph,
			scale: spring.morph,
			opacity: spring.morph,
			y: spring.snappy,
			filter: { duration: duration.standard, ease: enterEase },
		},
	},
	exit: (direction: number) => ({
		width: 0,
		scale: 0.6,
		opacity: 0,
		y: `${direction * -0.3}em`,
		filter: `blur(${blur.subtle}px)`,
		transition: {
			width: spring.smooth,
			scale: spring.smooth,
			y: { duration: duration.fast, ease: exitEase },
			opacity: { duration: duration.instant },
			filter: { duration: duration.instant },
		},
	}),
};
/* Reduced motion keeps a short fade and no travel. Its resting state matches `slot`, so either branch hydrates the same markup. */
const still: Variants = {
	enter: { width: "auto", scale: 1, opacity: 0, y: 0, filter: "none" },
	center: {
		width: "auto",
		scale: 1,
		opacity: 1,
		y: 0,
		filter: "none",
		transition: { duration: duration.instant },
	},
	exit: { width: 0, opacity: 0, transition: { duration: 0 } },
};

/**
 * One digit on the wheel. Its distance from the wheel position sets where it sits, how clear it is,
 * and whether it shows.
 */
function Glyph({
	position,
	digit,
}: {
	position: MotionValue<number>;
	digit: number;
}) {
	const offset = (current: number) =>
		((((digit - current) % 10) + 15) % 10) - 5;
	const y = useTransform(position, (current) => `${offset(current) * 1.05}em`);
	const opacity = useTransform(position, (current) =>
		Math.max(0, 1 - Math.abs(offset(current)) ** 1.5 * 1.1),
	);
	const visibility = useTransform(position, (current) =>
		Math.abs(offset(current)) >= 1 ? "hidden" : "visible",
	);
	const filter = useTransform(position, (current) => {
		const distance = Math.abs(offset(current));
		return distance < 0.02 || distance >= 1
			? "none"
			: `blur(${(distance * blur.soft * 0.75).toFixed(2)}px)`;
	});
	return (
		<motion.span
			className="absolute inset-x-0 inset-y-(--feather) text-center"
			style={{ y, opacity, filter, visibility }}
		>
			{digit}
		</motion.span>
	);
}

/**
 * An odometer wheel. It turns the way the value moved, wraps 9 → 0, and retargets mid spin while a
 * drag keeps it busy.
 */
function Wheel({ digit, direction }: { digit: number; direction: number }) {
	const reduced = useReducedMotion();
	const position = useMotionValue(digit);
	const wheel = useRef({ digit, target: digit });
	useLayoutEffect(() => {
		const state = wheel.current;
		if (state.digit === digit) return;
		state.target +=
			direction > 0
				? (digit - state.digit + 10) % 10
				: -((state.digit - digit + 10) % 10);
		state.digit = digit;
		if (reduced) position.jump(state.target);
		else animate(position, state.target, wheelSpring);
	}, [digit, direction, position, reduced]);
	return (
		<>
			<span className="invisible">0</span>
			{DIGITS.map((item) => (
				<Glyph key={item} position={position} digit={item} />
			))}
		</>
	);
}

/**
 * A formatted value whose digits roll in the direction it moved and whose width follows new columns
 * on a spring.
 */
export function RollingNumber({
	value,
	text,
}: {
	value: number;
	text: string;
}) {
	const reduced = useReducedMotion();
	const [trail, setTrail] = useState({ value, direction: 1 });
	if (trail.value !== value)
		setTrail({ value, direction: value > trail.value ? 1 : -1 });
	const direction =
		trail.value === value ? trail.direction : value > trail.value ? 1 : -1;
	return (
		<span className="inline-flex items-center whitespace-nowrap tabular-nums">
			<AnimatePresence initial={false} custom={direction}>
				{partsOf(text).map((part) => (
					<motion.span
						key={part.key}
						className={
							"digit" in part
								? column
								: "inline-block overflow-x-clip whitespace-pre"
						}
						custom={direction}
						variants={reduced ? still : slot}
						initial="enter"
						animate="center"
						exit="exit"
					>
						{"digit" in part ? (
							<Wheel digit={part.digit} direction={direction} />
						) : (
							part.text
						)}
					</motion.span>
				))}
			</AnimatePresence>
		</span>
	);
}
