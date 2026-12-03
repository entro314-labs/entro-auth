"use client";

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { ChevronDown } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { ReactNode } from "react";

import {
	contentMotion,
	contentStill,
	panelMotion,
	panelStill,
} from "../lib/collapse-motion";
import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export interface AccordionItem {
	title: string;
	content: ReactNode;
	/** Keeps the item shut and out of the tab order. */
	disabled?: boolean;
}
export interface AccordionProps {
	items: AccordionItem[];
	/** The item (or, with `multiple`, items) open at first; -1 or [] opens none. */
	defaultOpen?: number | number[];
	/** Lets several items stay open at once; by default opening one closes the other. */
	multiple?: boolean;
	/** The open items (controlled), by index. */
	open?: number[];
	onOpenChange?: (open: number[]) => void;
	/** "lg" suits page-level FAQs: questions at the large text size, answers at body size. */
	size?: "md" | "lg";
}

/** Colour changes on the trigger and its chevron share one quick ease. */
const fade =
	"transition-[color] duration-fast ease-standard motion-reduce:transition-none";
/**
 * "md" sits in forms and side panels; "lg" sets page-level FAQs, shrinking a step on narrow
 * screens.
 */
const sizes = {
	md: {
		trigger: "min-h-control-lg gap-5 py-2 text-sm leading-body",
		panel: "text-sm leading-body",
		inner: "pr-8 pb-5",
	},
	lg: {
		trigger:
			"min-h-[76px] gap-8 py-5 text-lg leading-body tracking-body max-[520px]:min-h-[68px] max-[520px]:text-base",
		panel: "text-base leading-relaxed max-[520px]:text-sm",
		inner: "max-w-[62ch] pr-12 pb-6 max-[520px]:pr-6",
	},
} as const;

export function Accordion({
	items,
	defaultOpen = 0,
	multiple = false,
	open: openProp,
	onOpenChange,
	size = "md",
}: AccordionProps) {
	const [inner, setInner] = useState(() =>
		(Array.isArray(defaultOpen) ? defaultOpen : [defaultOpen])
			.filter((index) => index >= 0 && index < items.length)
			.slice(0, multiple ? undefined : 1),
	);
	const openList = openProp ?? inner;
	const values = openList.map(String);
	const change = (next: string[]) => {
		const indices = next.map(Number);
		if (openProp === undefined) setInner(indices);
		onOpenChange?.(indices);
	};
	const reduced = useReducedMotion();
	const sized = sizes[size];
	const list = items.map((item, index) => {
		const open = values.includes(String(index));
		return (
			<AccordionPrimitive.Item
				className="border-b border-line"
				value={String(index)}
				disabled={item.disabled}
				key={`${item.title}-${index}`}
			>
				<AccordionPrimitive.Header className="m-0">
					<AccordionPrimitive.Trigger
						className={cn(
							"group/trigger flex w-full cursor-pointer items-center justify-between border-0 bg-transparent px-0 text-left font-medium text-ink [-webkit-tap-highlight-color:transparent] hover:text-ink-2 data-disabled:cursor-not-allowed data-disabled:text-ink-3 data-disabled:hover:text-ink-3",
							fade,
							sized.trigger,
						)}
					>
						<span>{item.title}</span>
						<motion.span
							className={cn(
								"inline-flex flex-none text-ink-3 group-hover/trigger:text-ink group-data-panel-open/trigger:text-ink",
								fade,
							)}
							initial={false}
							animate={{ rotate: open ? 180 : 0 }}
							transition={
								reduced ? { duration: 0 } : motionTokens.spring.snappy
							}
						>
							<ChevronDown width={17} height={17} aria-hidden="true" />
						</motion.span>
					</AccordionPrimitive.Trigger>
				</AccordionPrimitive.Header>
				{/* Base UI keeps semantics and ids; motion owns the height so a toggle mid-flight retargets instead of restarting.
            The panel stays mounted and never takes Base UI's hidden attribute: the closed variant collapses it and hides it
            from assistive tech itself. */}
				<AccordionPrimitive.Panel
					keepMounted
					hidden={false}
					render={
						<motion.div
							initial={false}
							animate={open ? "open" : "closed"}
							variants={reduced ? panelStill : panelMotion}
						/>
					}
					className={cn("overflow-hidden text-ink-2", sized.panel)}
				>
					<motion.div
						className={cn("wrap-anywhere", sized.inner)}
						variants={reduced ? contentStill : contentMotion}
					>
						{item.content}
					</motion.div>
				</AccordionPrimitive.Panel>
			</AccordionPrimitive.Item>
		);
	});

	// Base UI holds the open items as a list in both modes; a single-mode item can always be closed again.
	return (
		<AccordionPrimitive.Root
			className="w-full border-t border-line"
			multiple={multiple}
			value={values}
			onValueChange={change}
		>
			{list}
		</AccordionPrimitive.Root>
	);
}

export default Accordion;
