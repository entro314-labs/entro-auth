"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import {
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import { forwardRef, useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export type SwitchSize = "sm" | "md" | "lg";

export interface SwitchProps extends SwitchPrimitive.Root.Props {
	label?: ReactNode;
	/** A quieter line under the label that says what the setting does. */
	description?: ReactNode;
	size?: SwitchSize;
}

/**
 * Per size: the thumb's width, its travel (track width minus the thumb and 2px padding each side),
 * how far it widens toward the other side while pressed, and the matching track and thumb classes.
 * The thumb is a capsule wider than it is tall, so it reads as a key sliding in a slot.
 */
const sizes: Record<
	SwitchSize,
	{
		thumb: number;
		travel: number;
		stretch: number;
		track: string;
		knob: string;
	}
> = {
	sm: { thumb: 16, travel: 12, stretch: 3, track: "h-4 w-8", knob: "h-3" },
	md: { thumb: 22, travel: 14, stretch: 4, track: "h-5 w-10", knob: "h-4" },
	lg: { thumb: 28, travel: 16, stretch: 5, track: "h-6 w-12", knob: "h-5" },
};

export const Switch = forwardRef<HTMLSpanElement, SwitchProps>(function Switch(
	{
		label,
		description,
		size = "md",
		className,
		checked,
		defaultChecked,
		onCheckedChange,
		onPointerDown,
		onPointerUp,
		onPointerLeave,
		onPointerCancel,
		onKeyDown,
		onKeyUp,
		onBlur,
		...props
	},
	ref,
) {
	const reduceMotion = useReducedMotion();
	const { thumb, travel, stretch, track, knob } = sizes[size];
	const labelId = useId();
	const descriptionId = useId();
	const [internal, setInternal] = useState(defaultChecked ?? false);
	const [pressed, setPressed] = useState(false);
	const on = checked ?? internal;
	// A brief stretch along the travel, so the thumb reads as moving mass rather than a sliding dot.
	const scaleX = useMotionValue(1);
	const shown = useRef(on);
	// A pointer or Space press already stretched the thumb, so its release should not add a second stretch on top.
	const releasedAt = useRef(-Infinity);
	useEffect(() => {
		if (shown.current === on) return;
		shown.current = on;
		const fromPress = performance.now() - releasedAt.current < 250;
		if (reduceMotion || fromPress) return;
		const controls = animate(scaleX, [1, 1.16, 1], {
			duration: 0.34,
			times: [0, 0.4, 1],
			ease: ["easeOut", "easeInOut"],
		});
		return () => controls.stop();
	}, [on, reduceMotion, scaleX]);
	const extra = pressed && !reduceMotion && !props.disabled ? stretch : 0;

	return (
		<SwitchPrimitive.Root
			{...props}
			ref={ref}
			checked={on}
			onCheckedChange={(next, details) => {
				if (checked === undefined) setInternal(next);
				onCheckedChange?.(next, details);
			}}
			onPointerDown={(event) => {
				onPointerDown?.(event);
				if (event.button === 0) setPressed(true);
			}}
			onPointerUp={(event) => {
				onPointerUp?.(event);
				if (pressed && !props.disabled) releasedAt.current = performance.now();
				setPressed(false);
			}}
			onPointerLeave={(event) => {
				onPointerLeave?.(event);
				setPressed(false);
			}}
			onPointerCancel={(event) => {
				onPointerCancel?.(event);
				setPressed(false);
			}}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				if (event.key === " ") setPressed(true);
			}}
			onKeyUp={(event) => {
				onKeyUp?.(event);
				if (pressed && !props.disabled) releasedAt.current = performance.now();
				setPressed(false);
			}}
			onBlur={(event) => {
				onBlur?.(event);
				setPressed(false);
			}}
			className={cn(
				"group/switch inline-flex min-h-control-md cursor-pointer gap-3 text-sm/[inherit] text-ink [-webkit-tap-highlight-color:transparent] focus-visible:outline-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
				description ? "items-start py-1.5" : "items-center",
				className,
			)}
			// The label and description are named by id, so the description describes the switch instead of joining its name.
			aria-label={props["aria-label"]}
			aria-labelledby={
				props["aria-labelledby"] ??
				(label && !props["aria-label"] ? labelId : undefined)
			}
			aria-describedby={
				props["aria-describedby"] ?? (description ? descriptionId : undefined)
			}
		>
			{/* Fixed box: the thumb moves inside it with transforms, so nothing around the switch shifts. The track crossfades between the two fills.
            With a description, a box one line tall centres the track on the label's first line at every size. */}
			<span
				className={cn(
					"flex flex-none items-center",
					description && "h-lh leading-body",
				)}
			>
				<span
					className={cn(
						"relative isolate box-border flex flex-none items-center rounded-full bg-control-track p-0.5 transition-[background-color] duration-fast ease-standard group-hover/switch:group-not-data-disabled/switch:group-data-unchecked/switch:bg-control-track-hover before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:bg-control-on before:opacity-0 before:transition-opacity before:duration-standard before:ease-standard before:content-[''] group-data-checked/switch:before:opacity-100 motion-reduce:transition-none motion-reduce:before:transition-none",
						track,
					)}
				>
					{/* The thumb stretches like a held finger and keeps its far edge anchored, then travels on a spring. */}
					<motion.span
						className={cn(
							"flex-none rounded-full bg-control-thumb shadow-thumb transition-[background-color] duration-standard ease-standard will-change-transform group-data-checked/switch:bg-control-thumb-on motion-reduce:transition-none",
							knob,
						)}
						style={{ scaleX }}
						initial={false}
						animate={{ x: on ? travel - extra : 0, width: thumb + extra }}
						transition={
							reduceMotion
								? { duration: 0 }
								: {
										x: motionTokens.spring.snappy,
										width: motionTokens.spring.snappy,
									}
						}
					/>
				</span>
			</span>
			{label || description ? (
				<span className="grid gap-0.5 text-left">
					{label ? (
						<span id={labelId} className="leading-body">
							{label}
						</span>
					) : null}
					{description ? (
						<span
							id={descriptionId}
							className="text-xs leading-body text-ink-2"
						>
							{description}
						</span>
					) : null}
				</span>
			) : null}
		</SwitchPrimitive.Root>
	);
});

Switch.displayName = "Switch";

export default Switch;
