"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, ReactNode } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { usePointerFocus } from "../lib/use-pointer-focus";
import { cn } from "../lib/utils";

export interface DropdownItem {
	label: string;
	onSelect?: () => void;
	disabled?: boolean;
	icon?: ReactNode;
	destructive?: boolean;
	separatorBefore?: boolean;
}
export interface DropdownMenuProps {
	label: string;
	items: DropdownItem[];
	icon?: ReactNode;
	/**
	 * Show only `icon` on a small round trigger; `label` becomes its accessible name. For a row's own
	 * menu, where a text trigger is too heavy.
	 */
	iconOnly?: boolean;
	/** `md` matches a default Button, for a trigger that sits in a row of them. */
	size?: "sm" | "md";
}

interface Highlight {
	top: number;
	height: number;
	danger: boolean;
	glide: boolean;
}

/* The trigger anchors the menu, so press feedback stays in colour. A scaled rect would be measured on pointerdown and shift the menu. */
const triggerClass =
	"group/trig inline-flex min-h-control-sm max-w-full cursor-pointer items-center gap-2 rounded-button border border-line bg-surface px-3 text-sm leading-[inherit] font-medium text-ink [transition:background-color_var(--duration-instant)_var(--ease-standard),border-color_var(--duration-fast)_var(--ease-standard),box-shadow_var(--duration-fast)_var(--ease-standard)] hover:border-line-strong hover:bg-hover hover:shadow-resting active:border-line-strong active:bg-[color-mix(in_oklab,var(--hover),var(--line)_55%)] active:shadow-none data-popup-open:border-line-strong data-popup-open:bg-hover data-popup-open:shadow-none motion-reduce:transition-none";
/* The menu grows from the trigger edge: offset toward the trigger, scale from the positioner's origin, fade quickly. Transitions
   instead of keyframes, so a close that interrupts the open (or a reopen during the close) reverses from where it is; Base UI keeps
   the menu mounted until the exit transition ends. */
const menuPanelClass =
	"group/menu relative z-60 max-w-(--available-width) min-w-[min(12rem,var(--available-width))] origin-(--transform-origin) rounded-panel border border-line bg-surface p-[5px] shadow-floating outline-none [--menu-x:0px] [--menu-y:-5px] [transition:opacity_var(--duration-fast)_var(--ease-enter),transform_var(--duration-spring)_var(--ease-spring)] data-[side=left]:[--menu-x:5px] data-[side=left]:[--menu-y:0px] data-[side=right]:[--menu-x:-5px] data-[side=right]:[--menu-y:0px] data-[side=top]:[--menu-y:5px] data-starting-style:opacity-0 data-starting-style:transform-[translate(var(--menu-x),var(--menu-y))_scale(.97)] data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:transform-[translate(calc(var(--menu-x)*.5),calc(var(--menu-y)*.5))_scale(.985)] data-ending-style:[transition:opacity_var(--duration-instant)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)] motion-reduce:transform-none motion-reduce:[transition:opacity_var(--duration-instant)_linear] motion-reduce:data-ending-style:transform-none motion-reduce:data-ending-style:[transition:opacity_var(--duration-instant)_linear]";
/**
 * The icon-only trigger: a borderless circle that shows its surface only on hover, focus or while
 * open.
 */
const iconOnlyClass =
	"size-7 min-h-7 justify-center gap-0 border-transparent bg-transparent px-0 hover:border-transparent hover:shadow-none active:border-transparent data-popup-open:border-transparent";
const menuItemClass =
	"relative flex min-h-9 cursor-pointer items-center gap-2.5 rounded-[calc(var(--radius-panel)-6px)] px-[11px] text-sm leading-[inherit] text-ink outline-none [transition:color_var(--duration-fast)_var(--ease-standard),opacity_var(--duration-standard)_var(--ease-enter)_calc(min(var(--i,0),4)*35ms),transform_var(--duration-standard)_var(--ease-enter)_calc(min(var(--i,0),4)*35ms)] focus-visible:outline-none data-disabled:cursor-default data-disabled:opacity-45 group-data-starting-style/menu:opacity-0 group-data-starting-style/menu:transform-[translate(calc(var(--menu-x)*.4),calc(var(--menu-y)*.4))] motion-reduce:transition-none";

/**
 * A new trigger label rises in while the old one leaves, and the trigger width springs to the
 * measured text instead of snapping.
 */
function TriggerLabel({ text }: { text: string }) {
	const reduced = useReducedMotion();
	const measure = useRef<HTMLSpanElement>(null);
	const measured = useRef<string | null>(null);
	const [size, setSize] = useState<{
		width: number | "auto";
		animate: boolean;
	}>({
		width: "auto",
		animate: false,
	});
	useLayoutEffect(() => {
		const node = measure.current;
		if (!node) return;
		const observer = new ResizeObserver(([entry]) => {
			if (!entry) return;
			const current = node.textContent;
			// Only a text change morphs; the first measure and font swaps settle instantly.
			const animate = measured.current !== null && measured.current !== current;
			measured.current = current;
			setSize({
				width: Math.ceil(
					entry.borderBoxSize?.[0]?.inlineSize ?? node.offsetWidth,
				),
				animate,
			});
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	return (
		<motion.span
			className="relative inline-flex min-w-0 flex-[0_1_auto] overflow-x-clip"
			initial={false}
			animate={{ width: size.width }}
			transition={
				size.animate && !reduced ? motionTokens.spring.morph : { duration: 0 }
			}
		>
			<span
				ref={measure}
				className="pointer-events-none invisible absolute top-0 left-0 whitespace-nowrap"
				aria-hidden="true"
			>
				{text}
			</span>
			<AnimatePresence mode="popLayout" initial={false}>
				<motion.span
					key={text}
					className="block min-w-0 truncate"
					initial={
						reduced
							? false
							: {
									opacity: 0,
									y: "0.3em",
									filter: `blur(${motionTokens.blur.soft}px)`,
								}
					}
					animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
					exit={
						reduced
							? { opacity: 0, transition: { duration: 0 } }
							: {
									opacity: 0,
									y: "-0.3em",
									filter: `blur(${motionTokens.blur.subtle}px)`,
									transition: {
										duration: motionTokens.duration.fast,
										ease: [...motionTokens.ease.standard],
									},
								}
					}
					transition={{
						duration: motionTokens.duration.standard,
						ease: [...motionTokens.ease.enter],
					}}
				>
					{text}
				</motion.span>
			</AnimatePresence>
		</motion.span>
	);
}

export function DropdownMenu({
	label,
	items,
	icon,
	iconOnly = false,
	size = "sm",
}: DropdownMenuProps) {
	const reduced = useReducedMotion();
	const [highlight, setHighlight] = useState<Highlight | null>(null);
	const pointer = useRef(false);
	const trigger = useRef<HTMLButtonElement>(null);
	const pointerFocus = usePointerFocus(trigger);
	const clearTimer = useRef(0);
	useEffect(() => () => window.clearTimeout(clearTimer.current), []);
	// Base UI focuses the highlighted item (pointer or keyboard); focus elsewhere in the menu means no item is highlighted.
	function onMenuFocus(event: FocusEvent<HTMLDivElement>) {
		const item =
			event.target instanceof HTMLElement
				? event.target.closest<HTMLElement>('[role="menuitem"]')
				: null;
		window.clearTimeout(clearTimer.current);
		if (!item) {
			// A short grace period keeps the highlight gliding across separators and item gaps.
			clearTimer.current = window.setTimeout(
				() => setHighlight(null),
				pointer.current ? 70 : 0,
			);
			return;
		}
		const next = {
			top: item.offsetTop,
			height: item.offsetHeight,
			danger: item.dataset.tone === "danger",
		};
		const glide = pointer.current;
		setHighlight((current) => ({ ...next, glide: glide && current !== null }));
	}
	return (
		<MenuPrimitive.Root
			onOpenChange={(open) => {
				if (open) {
					window.clearTimeout(clearTimer.current);
					setHighlight(null);
				}
			}}
		>
			<MenuPrimitive.Trigger
				ref={trigger}
				className={cn(
					triggerClass,
					size === "md" && !iconOnly && "min-h-control-md px-4",
					iconOnly && iconOnlyClass,
				)}
				type="button"
				aria-label={iconOnly ? label : undefined}
			>
				{icon && (
					<span className="inline-flex flex-none text-ink-2" aria-hidden="true">
						{icon}
					</span>
				)}
				{!iconOnly && <TriggerLabel text={label} />}
				{!iconOnly && (
					<ChevronDown
						className="flex-none text-ink-3 [transition:transform_var(--duration-spring)_var(--ease-spring),color_var(--duration-fast)_var(--ease-standard)] group-data-popup-open/trig:transform-[rotate(180deg)] motion-reduce:transition-none"
						size={15}
						strokeWidth={1.8}
						aria-hidden="true"
					/>
				)}
			</MenuPrimitive.Trigger>
			<MenuPrimitive.Portal>
				<MenuPrimitive.Positioner
					className="isolate z-60 outline-none"
					sideOffset={6}
					align="end"
					collisionPadding={12}
				>
					<MenuPrimitive.Popup
						className={menuPanelClass}
						onFocus={onMenuFocus}
						onPointerMoveCapture={() => {
							pointer.current = true;
						}}
						onKeyDownCapture={() => {
							pointer.current = false;
						}}
						finalFocus={pointerFocus.content.finalFocus}
					>
						{/* One highlight glides between items for the pointer and jumps instantly for the keyboard. */}
						<motion.span
							className="pointer-events-none absolute top-0 right-[5px] left-[5px] rounded-[calc(var(--radius-panel)-6px)] bg-hover opacity-0 transition-[background-color] duration-fast ease-standard data-[tone=danger]:bg-[color-mix(in_oklab,var(--red)_8%,var(--surface))] motion-reduce:transition-none"
							data-tone={highlight?.danger ? "danger" : undefined}
							aria-hidden="true"
							initial={false}
							animate={
								highlight
									? { y: highlight.top, height: highlight.height, opacity: 1 }
									: { opacity: 0 }
							}
							transition={{
								default:
									highlight?.glide && !reduced
										? motionTokens.spring.snappy
										: { duration: 0 },
								opacity: {
									duration: reduced ? 0 : motionTokens.duration.instant,
								},
							}}
						/>
						{items.map((item, index) => (
							<Fragment key={item.label}>
								{item.separatorBefore && (
									<MenuPrimitive.Separator className="-mx-1 my-1 h-px bg-line-soft" />
								)}
								<MenuPrimitive.Item
									className={cn(menuItemClass, item.destructive && "text-red")}
									data-tone={item.destructive ? "danger" : undefined}
									style={{ "--i": index } as CSSProperties}
									disabled={item.disabled}
									onClick={item.onSelect}
								>
									{item.icon && (
										<span
											className={cn(
												"inline-flex w-[17px] text-ink-2",
												item.destructive && "text-red",
											)}
											aria-hidden="true"
										>
											{item.icon}
										</span>
									)}
									{item.label}
								</MenuPrimitive.Item>
							</Fragment>
						))}
					</MenuPrimitive.Popup>
				</MenuPrimitive.Positioner>
			</MenuPrimitive.Portal>
		</MenuPrimitive.Root>
	);
}

/** Shared with Menubar, so its menus are the same panel and rows. */
export { menuPanelClass, menuItemClass };

export default DropdownMenu;
