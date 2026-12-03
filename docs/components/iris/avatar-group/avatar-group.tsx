"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Variants } from "motion/react";
import { useState } from "react";
import type { CSSProperties } from "react";

import { Avatar } from "../avatar/avatar";
import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export interface AvatarGroupMember {
	name: string;
	src?: string;
	status?: "online" | "offline";
	/** An agent rather than a person: shown square, and named "· agent" in its label and tip. */
	agent?: boolean;
}
export interface AvatarGroupProps {
	members: AvatarGroupMember[];
	max?: number;
	size?: "sm" | "md" | "lg";
	label?: string;
}

/**
 * The overflow count rolls the way it moved: more people rise in from below, fewer drop in from
 * above.
 */
const rise: Variants = {
	hidden: (direction: number) => ({
		opacity: 0,
		y: `${0.4 * direction}em`,
		filter: `blur(${motionTokens.blur.subtle}px)`,
	}),
	shown: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: {
			duration: motionTokens.duration.standard,
			ease: [...motionTokens.ease.enter],
		},
	},
	gone: (direction: number) => ({
		opacity: 0,
		y: `${-0.4 * direction}em`,
		filter: `blur(${motionTokens.blur.subtle}px)`,
		transition: {
			duration: motionTokens.duration.fast,
			ease: [...motionTokens.ease.standard],
		},
	}),
};
// Same keys as `rise` so the settled style is identical whichever branch renders on the server.
const fade: Variants = {
	hidden: { opacity: 0, y: 0, filter: "blur(0px)" },
	shown: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: { duration: motionTokens.duration.instant },
	},
	gone: {
		opacity: 0,
		y: 0,
		filter: "blur(0px)",
		transition: { duration: motionTokens.duration.instant },
	},
};
// A person joining or leaving opens or closes their slot, so the rest of the stack slides instead of jumping.
const slot = {
	initial: { width: 0, opacity: 0, scale: 0.9 },
	animate: { width: "auto", opacity: 1, scale: 1 },
	exit: { width: 0, opacity: 0, scale: 0.9 },
};

const stackSizes = {
	sm: "[--avatar-size:28px]",
	md: "[--avatar-size:36px]",
	lg: "[--avatar-size:48px]",
} as const;
const chipSizes = {
	sm: "size-7 text-micro/[inherit]",
	md: "size-9",
	lg: "size-12 text-sm/[inherit]",
} as const;
/* One wrapper per person carries every hover move as a single translate, so the stack never changes size. Pointing at the stack loosens
   its overlap from the center; the person under the pointer lifts with a crisp ring and names themselves, and their neighbors ease aside.
   Reduced motion keeps the stack still; the ring and name still answer the pointer. */
const lift =
	"relative -ml-1.5 inline-flex rounded-full [--aside:0px] [--fan:0px] [--rise:0px] transform-[translate(calc(var(--fan)+var(--aside)),var(--rise))] group-hover/stack:[--fan:calc((var(--index)-(var(--count)-1)/2)*4px)] group-hover/slot:[--rise:-2px] [@media(hover:hover)]:[[data-slot]:hover~[data-slot]_&]:[--aside:3px] [@media(hover:hover)]:[[data-slot]:has(~[data-slot]:hover)_&]:[--aside:-3px] motion-reduce:transform-none! motion-reduce:transition-none";
const ring =
	"border-2 border-surface shadow-[0_0_0_1px_var(--line)] transition-shadow duration-fast ease-standard group-hover/slot:shadow-[0_0_0_1px_var(--line-strong)]";
/* The name floats above the stack, outside the layout, so showing it never moves anything. */
const tip =
	// tokens-allow: delay-60 is the hover-intent pause before the name shows
	"pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-2 rounded-full border border-tooltip-border bg-tooltip-bg px-2 py-1 text-xs leading-body font-medium whitespace-nowrap text-tooltip-fg shadow-floating opacity-0 transform-[translate(-50%,3px)] [transition:opacity_var(--duration-fast)_var(--ease-standard),transform_var(--duration-fast)_var(--ease-standard)] group-hover/slot:transform-[translate(-50%,0)] group-hover/slot:opacity-100 group-hover/slot:delay-60 motion-reduce:transform-[translate(-50%,0)] motion-reduce:transition-none";
/* Each slot is the avatar's visible width, so a slot that opens or closes moves the rest of the stack smoothly. */
const slotClass =
	"group/slot relative inline-flex h-(--avatar-size) flex-none items-center hover:z-1";

export function AvatarGroup({
	members,
	max = 4,
	size = "md",
	label = "Team members",
}: AvatarGroupProps) {
	const reduceMotion = !!useReducedMotion();
	const visible = members.slice(0, Math.max(0, max));
	const overflow = Math.max(0, members.length - visible.length);
	const transition = reduceMotion ? { duration: 0 } : motionTokens.spring.morph;
	const [count, setCount] = useState({ overflow, direction: 1 });
	if (count.overflow !== overflow)
		setCount({ overflow, direction: overflow < count.overflow ? -1 : 1 });
	return (
		<div
			className={cn(
				"group/stack inline-flex h-(--avatar-size) items-center pl-1.5",
				stackSizes[size],
			)}
			role="group"
			aria-label={label}
			style={
				{ "--count": visible.length + (overflow > 0 ? 1 : 0) } as CSSProperties
			}
		>
			<AnimatePresence initial={false}>
				{visible.map((member, index) => (
					<motion.span
						key={member.name}
						data-slot=""
						className={slotClass}
						style={{ "--index": index } as CSSProperties}
						{...slot}
						transition={transition}
					>
						<span
							className={cn(
								lift,
								"[transition:transform_var(--duration-standard)_var(--ease-standard),box-shadow_var(--duration-fast)_var(--ease-standard)]",
							)}
						>
							<Avatar
								className={ring}
								name={member.name}
								src={member.src}
								status={member.status}
								agent={member.agent}
								size={size}
							/>
							<span className={tip} aria-hidden="true">
								{member.agent ? `${member.name} · agent` : member.name}
							</span>
						</span>
					</motion.span>
				))}
				{overflow > 0 ? (
					<motion.span
						key="overflow"
						data-slot=""
						className={slotClass}
						style={{ "--index": visible.length } as CSSProperties}
						{...slot}
						transition={transition}
					>
						<span
							className={cn(
								lift,
								ring,
								"relative inline-grid place-items-center overflow-hidden bg-hover text-xs/[inherit] font-medium text-ink-2 tabular-nums",
								chipSizes[size],
							)}
							role="img"
							aria-label={`${overflow} more ${label.toLowerCase()}`}
						>
							<AnimatePresence
								mode="popLayout"
								initial={false}
								custom={count.direction}
							>
								<motion.span
									key={overflow}
									className="inline-block"
									custom={count.direction}
									variants={reduceMotion ? fade : rise}
									initial="hidden"
									animate="shown"
									exit="gone"
									aria-hidden="true"
								>
									+{overflow}
								</motion.span>
							</AnimatePresence>
						</span>
					</motion.span>
				) : null}
			</AnimatePresence>
		</div>
	);
}

export default AvatarGroup;
