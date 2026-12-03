"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { forwardRef, useRef } from "react";

import { usePointerFocus } from "../lib/use-pointer-focus";
import { cn } from "../lib/utils";

export const Popover = PopoverPrimitive.Root;
export const PopoverClose = PopoverPrimitive.Close;

/**
 * The trigger anchors the panel, so it opts out of press-scale: a scaled rect measured on open
 * would shift the panel as the trigger springs back.
 */
export const PopoverTrigger = forwardRef<
	HTMLButtonElement,
	PopoverPrimitive.Trigger.Props
>(function PopoverTrigger({ className, ...props }, ref) {
	return (
		<PopoverPrimitive.Trigger
			{...props}
			ref={ref}
			className={cn("enabled:active:transform-none", className)}
		/>
	);
});

PopoverTrigger.displayName = "PopoverTrigger";

export interface PopoverContentProps
	extends
		PopoverPrimitive.Popup.Props,
		Pick<
			PopoverPrimitive.Positioner.Props,
			"align" | "alignOffset" | "side" | "sideOffset" | "collisionPadding"
		> {}

export const PopoverContent = forwardRef<HTMLDivElement, PopoverContentProps>(
	function PopoverContent(
		{
			className,
			align = "start",
			alignOffset,
			side,
			sideOffset = 6,
			collisionPadding = 10,
			...props
		},
		ref,
	) {
		const popup = useRef<HTMLDivElement | null>(null);
		const pointerFocus = usePointerFocus(undefined, popup);
		return (
			<PopoverPrimitive.Portal>
				<PopoverPrimitive.Positioner
					className="isolate z-80"
					align={align}
					alignOffset={alignOffset}
					side={side}
					sideOffset={sideOffset}
					collisionPadding={collisionPadding}
				>
					<PopoverPrimitive.Popup
						initialFocus={pointerFocus.content.initialFocus}
						finalFocus={pointerFocus.content.finalFocus}
						{...props}
						ref={(node) => {
							popup.current = node;
							if (typeof ref === "function") ref(node);
							else if (ref) ref.current = node;
						}}
						// The panel starts a few pixels toward its trigger and settles on a spring; it leaves faster than it arrives. Transitions
						// instead of keyframes, so a close that interrupts the open, or a reopen during the close, reverses from where the panel is.
						// Base UI keeps the panel mounted until the exit transition ends.
						className={cn(
							"max-w-[min(22rem,calc(100vw-20px))] min-w-48 origin-(--transform-origin) rounded-panel border border-line bg-surface p-4 text-ink shadow-floating [--popover-x:0px] [--popover-y:-5px] [transition:opacity_var(--duration-fast)_var(--ease-enter),transform_var(--duration-spring)_var(--ease-spring)] focus:outline-none",
							"data-[side=left]:[--popover-x:5px] data-[side=left]:[--popover-y:0px] data-[side=right]:[--popover-x:-5px] data-[side=right]:[--popover-y:0px] data-[side=top]:[--popover-y:5px]",
							"data-starting-style:transform-[translate(var(--popover-x),var(--popover-y))_scale(.97)] data-starting-style:opacity-0",
							"data-closed:pointer-events-none data-ending-style:transform-[translate(calc(var(--popover-x)*.5),calc(var(--popover-y)*.5))_scale(.98)] data-ending-style:opacity-0 data-ending-style:[transition:opacity_var(--duration-fast)_var(--ease-standard),transform_var(--duration-fast)_var(--ease-standard)]",
							"motion-reduce:transform-none motion-reduce:[transition:opacity_var(--duration-instant)_var(--ease-standard)] motion-reduce:data-ending-style:transform-none motion-reduce:data-ending-style:[transition:opacity_var(--duration-instant)_var(--ease-standard)]",
							className,
						)}
					/>
				</PopoverPrimitive.Positioner>
			</PopoverPrimitive.Portal>
		);
	},
);

PopoverContent.displayName = "PopoverContent";
