"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Variants } from "motion/react";
import { Fragment, forwardRef, useId, useRef, useState } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { usePointerFocus } from "../lib/use-pointer-focus";
import { cn, focusFromPointer } from "../lib/utils";

export interface SelectProps extends Omit<
	SelectPrimitive.Root.Props<string>,
	"children" | "items" | "multiple" | "value" | "defaultValue" | "onValueChange"
> {
	label: string;
	/** Keeps the label for screen readers only, for a select whose row already says what it is. */
	labelHidden?: boolean;
	/** `sm` sits on the 32px control height, for toolbars and dense rows. */
	size?: "sm" | "md";
	description?: string;
	placeholder?: string;
	id?: string;
	className?: string;
	/** The choices; consecutive options with the same `group` sit under its heading. */
	options: Array<{
		value: string;
		label: string;
		disabled?: boolean;
		group?: string;
	}>;
	/** The chosen option's value; the empty string means none. */
	value?: string;
	defaultValue?: string;
	onValueChange?: (value: string) => void;
}

/**
 * The shown value rolls in the direction of the list: a later option rises from below, an earlier
 * one drops from above.
 */
const valueRoll: Variants = {
	enter: (direction: number) => ({
		opacity: 0,
		y: `${direction * 0.35}em`,
		filter: `blur(${motionTokens.blur.soft}px)`,
	}),
	center: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: {
			duration: motionTokens.duration.standard,
			ease: [...motionTokens.ease.enter],
		},
	},
	exit: (direction: number) => ({
		opacity: 0,
		y: `${direction * -0.3}em`,
		filter: `blur(${motionTokens.blur.subtle}px)`,
		transition: {
			duration: motionTokens.duration.fast,
			ease: [...motionTokens.ease.standard],
		},
	}),
};
/**
 * Reduced motion keeps a short crossfade; the resting state matches valueRoll so server and client
 * markup agree.
 */
const valueFade: Variants = {
	enter: { opacity: 0 },
	center: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: { duration: motionTokens.duration.instant },
	},
	exit: { opacity: 0, transition: { duration: motionTokens.duration.instant } },
};

const scrollArrow =
	"z-1 grid h-7 w-full place-items-center bg-surface text-ink-3";

export const Select = forwardRef<HTMLButtonElement, SelectProps>(
	function Select(
		{
			label,
			labelHidden = false,
			size = "md",
			description,
			placeholder = "Select an option",
			options,
			id,
			className,
			disabled,
			value,
			defaultValue,
			onValueChange,
			...rootProps
		},
		ref,
	) {
		const generatedId = useId();
		const trigger = useRef<HTMLButtonElement | null>(null);
		const pointerFocus = usePointerFocus(trigger);
		const controlId = id ?? generatedId;
		const hintId = description ? `${controlId}-description` : undefined;
		const reduceMotion = useReducedMotion();
		const [uncontrolledValue, setUncontrolledValue] = useState(
			defaultValue ?? "",
		);
		const currentValue = value ?? uncontrolledValue;
		// Runs of options that share a group become one labelled group, in the order they appear.
		const groups = options.reduce<
			Array<{ label?: string; options: typeof options }>
		>((runs, option) => {
			const last = runs.at(-1);
			if (last && last.label === option.group) last.options.push(option);
			else runs.push({ label: option.group, options: [option] });
			return runs;
		}, []);
		const index = options.findIndex((option) => option.value === currentValue);
		const shown = currentValue ? (options[index]?.label ?? "") : placeholder;
		const [previousIndex, setPreviousIndex] = useState(index);
		const [direction, setDirection] = useState(1);
		if (previousIndex !== index) {
			setPreviousIndex(index);
			setDirection(index > previousIndex ? 1 : -1);
		}

		return (
			<div className="grid min-w-0 gap-2">
				<label
					className={labelHidden ? "sr-only" : "text-sm/[inherit] font-medium"}
					htmlFor={controlId}
				>
					{label}
				</label>
				{/* Base UI holds no value as null; the wrapper keeps the empty string for that, so `items` lets the hidden value read the option's label. */}
				<SelectPrimitive.Root
					{...rootProps}
					items={options}
					disabled={disabled}
					value={currentValue || null}
					onValueChange={(next) => {
						setUncontrolledValue(next ?? "");
						onValueChange?.(next ?? "");
					}}
				>
					<SelectPrimitive.Trigger
						ref={(node) => {
							trigger.current = node;
							if (typeof ref === "function") ref(node);
							else if (ref) ref.current = node;
						}}
						id={controlId}
						aria-describedby={hintId}
						onPointerDown={focusFromPointer}
						// The trigger anchors the floating menu, which measures this box on open, so it never scales: press feedback is color only.
						className={cn(
							"group/select relative box-border flex w-full cursor-pointer items-center justify-between rounded-control border border-line bg-surface text-left text-sm/[inherit] text-ink transition-[border-color,background-color,box-shadow] duration-fast ease-standard motion-reduce:transition-none",
							size === "sm"
								? "min-h-control-sm gap-2 pr-2 pl-2.5"
								: "min-h-control-md gap-3 px-3",
							"hover:not-data-disabled:border-line-strong hover:not-data-disabled:bg-hover focus-visible:border-line-strong active:not-data-disabled:border-line-strong active:not-data-disabled:bg-hover data-disabled:cursor-not-allowed data-disabled:opacity-50 data-popup-open:border-line-strong data-popup-open:bg-hover",
							className,
						)}
					>
						{/* Base UI keeps the real value for assistive tech; the visible copy below animates between values. */}
						<span className="sr-only">
							<SelectPrimitive.Value placeholder={placeholder} />
						</span>
						<span
							className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] *:data-placeholder:text-ink-3 [&>span]:col-start-1 [&>span]:row-start-1 [&>span]:min-w-0 [&>span]:truncate"
							aria-hidden="true"
						>
							<AnimatePresence initial={false} custom={direction}>
								<motion.span
									key={currentValue ? `value-${currentValue}` : "placeholder"}
									data-placeholder={currentValue ? undefined : ""}
									custom={direction}
									variants={reduceMotion ? valueFade : valueRoll}
									initial="enter"
									animate="center"
									exit="exit"
								>
									{shown}
								</motion.span>
							</AnimatePresence>
						</span>
						<SelectPrimitive.Icon className="inline-flex flex-none text-ink-3 [transition:transform_var(--duration-spring)_var(--ease-spring),color_var(--duration-fast)_var(--ease-standard)] group-data-popup-open/select:transform-[rotate(180deg)] motion-reduce:transition-none">
							<ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
						</SelectPrimitive.Icon>
					</SelectPrimitive.Trigger>
					<SelectPrimitive.Portal>
						<SelectPrimitive.Positioner
							className="isolate z-1000"
							alignItemWithTrigger={false}
							sideOffset={4}
							collisionPadding={12}
						>
							{/* The menu is positioned before it animates, so it always grows from the trigger edge. */}
							<SelectPrimitive.Popup
								finalFocus={pointerFocus.content.finalFocus}
								className="relative box-border w-(--anchor-width) max-w-[min(24rem,calc(100vw-20px))] min-w-(--anchor-width) origin-(--transform-origin) animate-select-in overflow-hidden rounded-panel border border-line bg-surface p-1.5 text-ink shadow-floating [--menu-x:0px] [--menu-y:-6px] data-closed:animate-select-out data-[side=left]:[--menu-x:6px] data-[side=left]:[--menu-y:0px] data-[side=right]:[--menu-x:-6px] data-[side=right]:[--menu-y:0px] data-[side=top]:[--menu-y:6px] motion-reduce:animate-select-fade-in motion-reduce:data-closed:animate-select-fade-out"
							>
								<SelectPrimitive.ScrollUpArrow
									className={cn(scrollArrow, "top-0")}
								>
									<ChevronUp size={16} strokeWidth={1.75} aria-hidden="true" />
								</SelectPrimitive.ScrollUpArrow>
								<SelectPrimitive.List className="max-h-[min(320px,var(--available-height))] scroll-py-7 overflow-y-auto py-0.5">
									{groups.map((group, groupIndex) => {
										const rows = group.options.map((option) => (
											<SelectPrimitive.Item
												key={option.value}
												value={option.value}
												disabled={option.disabled}
												className="relative flex min-h-9 cursor-default items-center rounded-[calc(var(--radius-panel)-6px)] pr-[34px] pl-[11px] text-sm/[inherit] text-ink transition-[background-color,color] duration-instant ease-standard outline-none select-none data-disabled:opacity-45 data-highlighted:bg-hover motion-reduce:transition-none"
											>
												<SelectPrimitive.ItemText>
													{option.label}
												</SelectPrimitive.ItemText>
												<SelectPrimitive.ItemIndicator className="absolute right-2.5 inline-flex animate-select-indicator-in items-center text-ink motion-reduce:animate-none">
													<Check
														size={16}
														strokeWidth={1.75}
														aria-hidden="true"
													/>
												</SelectPrimitive.ItemIndicator>
											</SelectPrimitive.Item>
										));
										if (group.label === undefined)
											return (
												<Fragment key={`loose-${groupIndex}`}>{rows}</Fragment>
											);
										return (
											<Fragment key={`${group.label}-${groupIndex}`}>
												{groupIndex > 0 ? (
													<SelectPrimitive.Separator className="mx-[11px] my-1 h-px bg-line-soft" />
												) : null}
												<SelectPrimitive.Group>
													<SelectPrimitive.GroupLabel className="px-[11px] pt-1.5 pb-1 text-xs font-medium text-ink-2">
														{group.label}
													</SelectPrimitive.GroupLabel>
													{rows}
												</SelectPrimitive.Group>
											</Fragment>
										);
									})}
								</SelectPrimitive.List>
								<SelectPrimitive.ScrollDownArrow
									className={cn(scrollArrow, "bottom-0")}
								>
									<ChevronDown
										size={16}
										strokeWidth={1.75}
										aria-hidden="true"
									/>
								</SelectPrimitive.ScrollDownArrow>
							</SelectPrimitive.Popup>
						</SelectPrimitive.Positioner>
					</SelectPrimitive.Portal>
				</SelectPrimitive.Root>
				{description && (
					<span id={hintId} className="text-xs/[inherit] text-ink-3">
						{description}
					</span>
				)}
			</div>
		);
	},
);
