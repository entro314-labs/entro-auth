"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { motion, useReducedMotion } from "motion/react";
import type { Transition } from "motion/react";
import { forwardRef, useId, useState } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export interface CheckboxProps extends CheckboxPrimitive.Root.Props {
	label?: string;
	description?: string;
}

/** Both marks share three points, so the check morphs into the dash and back instead of swapping. */
const checkPath = "M4.25 9.25 L7.25 12.25 L13.75 5.75";
const dashPath = "M4.75 9 L9 9 L13.25 9";

const visual = cn(
	"relative block size-[18px] rounded-chip border border-line-strong bg-surface [transition:border-color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-spring)_var(--ease-spring)]",
	"group-data-checked/checkbox:border-control-on group-data-indeterminate/checkbox:border-control-on group-hover/checkbox:group-not-data-disabled/checkbox:group-data-unchecked/checkbox:group-not-data-indeterminate/checkbox:border-ink-3",
	"group-active/checkbox:group-not-data-disabled/checkbox:transform-[scale(.95)] group-active/checkbox:group-not-data-disabled/checkbox:[transition:border-color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)]",
	"motion-reduce:transform-none motion-reduce:transition-none motion-reduce:group-active/checkbox:group-not-data-disabled/checkbox:transform-none motion-reduce:group-active/checkbox:group-not-data-disabled/checkbox:transition-none",
);

export const Checkbox = forwardRef<HTMLSpanElement, CheckboxProps>(
	function Checkbox(
		{
			label,
			description,
			id,
			className,
			checked,
			defaultChecked,
			indeterminate = false,
			onCheckedChange,
			...props
		},
		ref,
	) {
		const generatedId = useId();
		const controlId = id ?? generatedId;
		const reduced = useReducedMotion();
		const [internal, setInternal] = useState(defaultChecked ?? false);
		const state = checked ?? internal;
		const on = state || indeterminate;
		const change: CheckboxProps["onCheckedChange"] = (next, details) => {
			if (checked === undefined) setInternal(next);
			onCheckedChange?.(next, details);
		};
		const fade: Transition = {
			duration: on ? motionTokens.duration.instant : motionTokens.duration.fast,
			ease: [...motionTokens.ease.standard],
		};
		return (
			<div className="inline-flex min-w-0 items-start gap-0">
				{/* The hidden input carries the id, so the label's htmlFor reaches it. */}
				<CheckboxPrimitive.Root
					{...props}
					id={controlId}
					ref={ref}
					checked={state}
					indeterminate={indeterminate}
					onCheckedChange={change}
					className={cn(
						"group/checkbox relative grid size-control-md flex-none cursor-pointer place-items-center rounded-control text-control-glyph [-webkit-tap-highlight-color:transparent] data-disabled:cursor-not-allowed data-disabled:opacity-50",
						className,
					)}
					aria-describedby={
						description ? `${controlId}-description` : undefined
					}
					aria-label={props["aria-label"] ?? (label ? undefined : "Checkbox")}
				>
					{/* The square is the only part that reacts to a press, so the hit area and label never move. */}
					<span className={visual} aria-hidden="true">
						<motion.span
							className="absolute -inset-px rounded-[inherit] bg-control-on"
							initial={false}
							animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.6 }}
							transition={
								reduced
									? { duration: 0 }
									: { scale: motionTokens.spring.snappy, opacity: fade }
							}
						/>
						<svg
							className="absolute -inset-px size-[18px] overflow-visible"
							viewBox="0 0 18 18"
							fill="none"
							focusable="false"
						>
							<motion.path
								initial={false}
								animate={{
									d: indeterminate ? dashPath : checkPath,
									pathLength: on ? 1 : 0,
									opacity: on ? 1 : 0,
								}}
								transition={
									reduced
										? { duration: 0 }
										: {
												d: motionTokens.spring.morph,
												pathLength: motionTokens.spring.snappy,
												opacity: fade,
											}
								}
								stroke="currentColor"
								strokeWidth={1.75}
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
					</span>
				</CheckboxPrimitive.Root>
				{/* The label's first line centers on the square: (36px box - 19.6px line) / 2. */}
				{label || description ? (
					<div className="ml-px grid min-w-0 gap-0.5 pt-[calc((var(--control-height-md)-var(--text-sm)*1.4)/2)]">
						{label ? (
							<label
								className="cursor-pointer text-sm leading-body font-medium text-ink"
								htmlFor={controlId}
							>
								{label}
							</label>
						) : null}
						{description ? (
							<span
								className="text-xs leading-body text-ink-3"
								id={`${controlId}-description`}
							>
								{description}
							</span>
						) : null}
					</div>
				) : null}
			</div>
		);
	},
);

Checkbox.displayName = "Checkbox";
