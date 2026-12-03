"use client";

import { Check } from "lucide-react";
import {
	AnimatePresence,
	animate,
	motion,
	useIsPresent,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import type {
	HTMLMotionProps,
	TargetAndTransition,
	Transition,
} from "motion/react";
import { useEffect } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export interface ProgressProps extends Omit<
	React.HTMLAttributes<HTMLDivElement>,
	"children"
> {
	/** How much is done; `null` when the share is not known yet, which shows a sweeping segment. */
	value?: number | null;
	max?: number;
	label?: string;
	showValue?: boolean;
}

const exitFast: Transition = {
	duration: motionTokens.duration.fast,
	ease: [...motionTokens.ease.standard],
};
const textIn: TargetAndTransition = {
	opacity: 0,
	y: "0.3em",
	filter: `blur(${motionTokens.blur.soft}px)`,
};
const textOut: TargetAndTransition = {
	opacity: 0,
	y: "-0.3em",
	filter: `blur(${motionTokens.blur.subtle}px)`,
	transition: exitFast,
};
const iconIn: TargetAndTransition = {
	opacity: 0,
	scale: 0.6,
	filter: `blur(${motionTokens.blur.subtle}px)`,
};
const shown: TargetAndTransition = {
	opacity: 1,
	y: "0em",
	scale: 1,
	filter: "blur(0px)",
};
const fadeOut: TargetAndTransition = {
	opacity: 0,
	transition: { duration: motionTokens.duration.instant },
};

/** Outgoing copies are hidden from assistive tech while they fade. */
function Swap(props: HTMLMotionProps<"span">) {
	const present = useIsPresent();
	return (
		<motion.span
			{...props}
			aria-hidden={present ? props["aria-hidden"] : true}
		/>
	);
}

export function Progress({
	value = 0,
	max = 100,
	label,
	showValue = false,
	className,
	...props
}: ProgressProps) {
	const reduce = useReducedMotion();
	const safeMax = max > 0 ? max : 100;
	const indeterminate = value === null;
	const safeValue = Math.min(Math.max(value ?? 0, 0), safeMax);
	const percentage = Math.round((safeValue / safeMax) * 100);
	const complete = percentage >= 100;
	// One spring drives both the fill and the counted label, so the number always matches the bar.
	const progress = useMotionValue(percentage);
	// The fill slides in from the left instead of scaling, so its rounded end keeps its shape at every value.
	const x = useTransform(
		progress,
		(latest) => `${Math.min(Math.max(latest, 0), 100) - 100}%`,
	);
	const counted = useTransform(
		progress,
		(latest) => `${Math.round(Math.min(Math.max(latest, 0), 100))}%`,
	);
	useEffect(() => {
		if (reduce) {
			progress.jump(percentage);
			return;
		}
		const controls = animate(progress, percentage, motionTokens.spring.smooth);
		return () => controls.stop();
	}, [percentage, progress, reduce]);
	const enter: Transition = reduce
		? { duration: motionTokens.duration.instant }
		: {
				duration: motionTokens.duration.standard,
				ease: [...motionTokens.ease.enter],
			};
	return (
		<div
			{...props}
			className={cn("w-full text-(length:--text-sm) text-ink-2", className)}
			data-complete={complete ? "" : undefined}
			role="progressbar"
			aria-label={label ?? "Progress"}
			aria-valuemin={0}
			aria-valuemax={safeMax}
			// Unknown progress leaves the value out, which is how assistive tech recognises an indeterminate bar.
			aria-valuenow={indeterminate ? undefined : safeValue}
			aria-valuetext={indeterminate ? undefined : `${percentage}%`}
			aria-busy={indeterminate || undefined}
		>
			{label || showValue ? (
				<div className="mb-2 flex justify-between gap-3 leading-body">
					{label ? (
						<span className="relative min-w-0">
							<AnimatePresence mode="popLayout" initial={false}>
								<Swap
									key={label}
									className="block"
									initial={reduce ? { opacity: 0 } : textIn}
									animate={shown}
									exit={reduce ? fadeOut : textOut}
									transition={enter}
								>
									{label}
								</Swap>
							</AnimatePresence>
						</span>
					) : (
						<span />
					)}
					{showValue && !indeterminate ? (
						<span className="inline-flex flex-none items-center gap-1 text-ink-3 tabular-nums">
							{/* A hidden "100%" row in the count reserves the widest value, so the check never shifts as the number gains a digit. */}
							{/* Completion lands as the fill arrives: a check settles in beside the final count. */}
							<AnimatePresence initial={false}>
								{complete && (
									<motion.span
										key="done"
										className="grid place-items-center text-green"
										initial={reduce ? { opacity: 0 } : iconIn}
										animate={shown}
										exit={
											reduce ? fadeOut : { ...iconIn, transition: exitFast }
										}
										transition={
											reduce
												? enter
												: { ...motionTokens.spring.snappy, delay: 0.24 }
										}
									>
										<Check size={14} strokeWidth={1.75} aria-hidden="true" />
									</motion.span>
								)}
							</AnimatePresence>
							<motion.span className="inline-grid justify-items-end before:invisible before:h-0 before:overflow-hidden before:content-['100%']">
								{counted}
							</motion.span>
						</span>
					) : null}
				</div>
			) : null}
			<div className="h-[7px] overflow-hidden rounded-full border border-line bg-hover">
				{indeterminate ? (
					// A third-width segment sweeps across; reduced motion holds it still and breathes it instead.
					<span className="block h-full w-2/5 animate-progress-sweep rounded-[inherit] bg-accent motion-reduce:w-full motion-reduce:animate-spinner-breathe motion-reduce:opacity-60" />
				) : (
					<motion.span
						className={cn(
							"block size-full rounded-[inherit] transition-[background-color] duration-standard ease-standard motion-reduce:transition-none",
							complete ? "bg-green delay-(--duration-fast)" : "bg-accent",
						)}
						style={{ x }}
					/>
				)}
			</div>
		</div>
	);
}

export default Progress;
