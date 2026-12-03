"use client";

import { Popover } from "@base-ui/react/popover";
import {
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
	useVelocity,
} from "motion/react";
import type { Transition } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import type {
	CSSProperties,
	FocusEvent,
	PointerEvent as ReactPointerEvent,
	ReactNode,
} from "react";

import { motionTokens } from "../lib/motion-tokens";
import { usePointerFocus } from "../lib/use-pointer-focus";
import { cn } from "../lib/utils";
import { NavigationLink } from "../navigation-menu/navigation-menu";
import type { NavigationDestination } from "../navigation-menu/navigation-menu";

/** One destination in the bar. */
export interface PillNavItem {
	/** Stable value, also used for `current`. */
	value: string;
	label: string;
	href?: string;
	/** A small decorative icon before the label. */
	icon?: ReactNode;
}

export interface PillNavProps {
	items: PillNavItem[];
	/** A round mark before the bar, usually linking home. `name` is its accessible name. */
	brand?: { name: string; href?: string; mark: ReactNode };
	/** Value of the item that holds the current page (controlled). */
	current?: string;
	/** Initial current item when uncontrolled. */
	defaultCurrent?: string;
	/** Called when an item is chosen, with its value. */
	onCurrentChange?: (value: string) => void;
	/** Called for every destination: items and the brand. */
	onNavigate?: (destination: NavigationDestination) => void;
	/**
	 * `glide`: a pill springs between hovered items, stretching toward where it goes, and the label
	 * under it turns over. `fill`: each item fills from below and its label rolls up.
	 */
	effect?: "glide" | "fill";
	/** How the current item is marked: the pill rests on it, or a dot springs under it. */
	indicator?: "pill" | "dot";
	/** Colour of the pill: inverted ink, or the accent. */
	tone?: "ink" | "accent";
	/** `split` sets the brand in its own bubble beside the bar; `joined` holds both in one capsule. */
	layout?: "split" | "joined";
	/** Accessible name of the navigation landmark. */
	label?: string;
	className?: string;
}

const TONE = {
	ink: { fill: "bg-ink", text: "text-page", dot: "bg-page" },
	accent: { fill: "bg-accent", text: "text-on-accent", dot: "bg-on-accent" },
} as const;

const glass =
	"border border-[color-mix(in_oklab,var(--ink)_10%,transparent)] bg-[color-mix(in_oklab,var(--surface)_64%,transparent)] shadow-floating backdrop-blur-[18px] backdrop-saturate-150 dark:border-[color-mix(in_oklab,var(--ink)_14%,transparent)] dark:bg-[color-mix(in_oklab,var(--surface)_58%,transparent)]";
/**
 * Shared by the items, the turned-over copy under the pill and the width measure, so all three line
 * up.
 */
const itemBox =
	"inline-flex h-9 items-center justify-center gap-1.5 px-4 text-sm/[inherit] font-medium whitespace-nowrap [&_svg]:size-4 [&_svg]:flex-none";
const roll =
	"transition-transform duration-standard ease-standard group-data-lit/item:duration-considered motion-reduce:transition-none";

type Bezier = [number, number, number, number];
const standard = [...motionTokens.ease.standard] as Bezier;
const FADE: Transition = {
	duration: motionTokens.duration.fast,
	ease: standard,
};
/**
 * Bespoke glide physics: the edge leading a move is stiffer than the trailing one, so the pill
 * stretches toward its target and the tail catches up. Slightly underdamped for a little life.
 */
const spring = (stiffness: number): Transition => ({
	type: "spring",
	stiffness,
	damping: 2 * 0.84 * Math.sqrt(stiffness),
	mass: 1,
});
const LEAD = spring(750),
	TRAIL = spring(390),
	EVEN = spring(520),
	DOT = spring(360);

/**
 * A compact pill-shaped site navigation: a brand bubble and a capsule of links. A pill glides
 * between items and stretches as it goes (or each item fills from below and rolls its label), a dot
 * or the pill marks the current page, and when the links no longer fit their container the bar
 * folds into a menu button whose panel opens out of it.
 */
export function PillNav({
	items,
	brand,
	current: currentProp,
	defaultCurrent,
	onCurrentChange,
	onNavigate,
	effect = "glide",
	indicator = "pill",
	tone = "ink",
	layout = "split",
	label = "Main",
	className,
}: PillNavProps) {
	const reduced = !!useReducedMotion();
	const [innerCurrent, setInnerCurrent] = useState(defaultCurrent);
	const current = currentProp ?? innerCurrent;
	const currentIndex = items.findIndex((item) => item.value === current);
	const [hovered, setHovered] = useState(-1);
	const [collapsed, setCollapsed] = useState(false);
	const [open, setOpen] = useState(false);
	const [trackWidth, setTrackWidth] = useState(0);
	const rootRef = useRef<HTMLElement>(null);
	const groupRef = useRef<HTMLDivElement>(null);
	const measureRef = useRef<HTMLDivElement>(null);
	const trackRef = useRef<HTMLDivElement>(null);
	const popupRef = useRef<HTMLDivElement>(null);
	const slotRefs = useRef<Array<HTMLLIElement | null>>([]);
	const pointerFocus = usePointerFocus(undefined, popupRef);
	const joined = layout === "joined";
	const glide = effect === "glide";
	const colours = TONE[tone];
	const glideIndex = !glide
		? -1
		: hovered >= 0
			? hovered
			: indicator === "pill"
				? currentIndex
				: -1;

	// The pill's two edges, its fade and its pop; the clip of the turned-over labels follows them.
	const x0 = useMotionValue(0),
		x1 = useMotionValue(0),
		targetWidth = useMotionValue(1),
		alpha = useMotionValue(0),
		pop = useMotionValue(1);
	const width = useTransform(() => Math.max(0, x1.get() - x0.get()));
	// Thins while stretched, as the tail lags: 0.3 of the overstretch, at most 14%.
	const squash = useTransform(
		() =>
			1 -
			Math.min(0.14, Math.max(0, (width.get() / targetWidth.get() - 1) * 0.3)),
	);
	const clip = useTransform(() => {
		const scale = pop.get();
		const half = (width.get() * scale) / 2;
		const center = (x0.get() + x1.get()) / 2;
		const inset = (1 - scale * squash.get()) * 50;
		return `inset(${inset}% calc(100% - ${center + half}px) ${inset}% ${center - half}px round 9999px)`;
	});
	const dotX = useMotionValue(0),
		dotAlpha = useMotionValue(0);
	const dotVelocity = useVelocity(dotX);
	// The dot smears along its travel in proportion to its speed, up to 3.2 times its width.
	const dotStretch = useTransform(
		dotVelocity,
		(v) => 1 + Math.min(2.2, Math.abs(v) / 700),
	);

	// Folds into the menu button when the expanded bar is wider than the nav's own box.
	useLayoutEffect(() => {
		const root = rootRef.current;
		const measure = measureRef.current;
		if (!root || !measure) return;
		const evaluate = () => {
			const next = measure.offsetWidth > root.clientWidth + 0.5;
			setCollapsed(next);
			// Folding unmounts the items without a pointerleave, so hover is cleared here; unfolding closes the menu.
			if (next) setHovered(-1);
			else setOpen(false);
		};
		evaluate();
		const observer = new ResizeObserver(evaluate);
		observer.observe(root);
		observer.observe(measure);
		return () => observer.disconnect();
	}, []);

	useLayoutEffect(() => {
		const track = trackRef.current;
		if (!track) return;
		const observer = new ResizeObserver(() => setTrackWidth(track.offsetWidth));
		observer.observe(track);
		return () => observer.disconnect();
	}, [collapsed]);

	useLayoutEffect(() => {
		if (collapsed || !glide) {
			alpha.jump(0);
			return;
		}
		const slot = slotRefs.current[glideIndex];
		if (!slot) {
			animate(alpha, 0, reduced ? { duration: 0 } : FADE);
			return;
		}
		const t0 = slot.offsetLeft;
		const t1 = t0 + slot.offsetWidth;
		targetWidth.set(slot.offsetWidth);
		if (reduced || alpha.get() < 0.02) {
			x0.jump(t0);
			x1.jump(t1);
			if (!reduced) {
				// Appearing from nothing, it grows in from 90%.
				pop.jump(0.9);
				animate(pop, 1, motionTokens.spring.snappy);
			}
		} else {
			const direction = Math.sign((t0 + t1) / 2 - (x0.get() + x1.get()) / 2);
			animate(x0, t0, direction < 0 ? LEAD : direction > 0 ? TRAIL : EVEN);
			animate(x1, t1, direction > 0 ? LEAD : direction < 0 ? TRAIL : EVEN);
		}
		animate(alpha, 1, reduced ? { duration: 0 } : FADE);
	}, [
		glideIndex,
		glide,
		collapsed,
		reduced,
		trackWidth,
		alpha,
		pop,
		targetWidth,
		x0,
		x1,
	]);

	useLayoutEffect(() => {
		if (collapsed || indicator !== "dot") {
			dotAlpha.jump(0);
			return;
		}
		const slot = slotRefs.current[currentIndex];
		if (!slot) {
			animate(dotAlpha, 0, reduced ? { duration: 0 } : FADE);
			return;
		}
		const center = slot.offsetLeft + slot.offsetWidth / 2;
		if (reduced || dotAlpha.get() < 0.02) dotX.jump(center);
		else animate(dotX, center, DOT);
		animate(dotAlpha, 1, reduced ? { duration: 0 } : FADE);
	}, [currentIndex, indicator, collapsed, reduced, trackWidth, dotAlpha, dotX]);

	const choose = (item: PillNavItem) => {
		if (currentProp === undefined) setInnerCurrent(item.value);
		onCurrentChange?.(item.value);
		onNavigate?.({ label: item.label, href: item.href, section: item.value });
	};

	const face = (item: PillNavItem) => (
		<>
			{item.icon}
			{item.label}
		</>
	);

	return (
		<nav
			ref={rootRef}
			aria-label={label}
			className={cn("relative flex min-w-0", className)}
		>
			<div
				ref={groupRef}
				className={cn(
					"flex items-center",
					collapsed && "w-full justify-between",
					joined ? cn(glass, "gap-0.5 rounded-button p-[3px]") : "gap-2",
				)}
			>
				{brand && (
					<NavigationLink
						link={{ label: brand.name, href: brand.href }}
						aria-label={brand.name}
						className={cn(
							"grid flex-none cursor-pointer place-items-center rounded-button p-0 text-ink no-underline [-webkit-tap-highlight-color:transparent]",
							joined ? "size-9 border-0 bg-transparent" : cn(glass, "size-11"),
						)}
						onChoose={() =>
							onNavigate?.({ label: brand.name, href: brand.href })
						}
					>
						<span className="grid place-items-center" aria-hidden="true">
							{brand.mark}
						</span>
					</NavigationLink>
				)}

				{!collapsed && (
					<div
						className={cn(
							"relative",
							!joined && cn(glass, "rounded-button p-[3px]"),
						)}
					>
						<div
							ref={trackRef}
							className="relative"
							onPointerLeave={() => setHovered(-1)}
						>
							<ul className="m-0 flex list-none gap-0.5 p-0">
								{items.map((item, index) => {
									const isCurrent = index === currentIndex;
									const lit =
										hovered === index ||
										(!glide && indicator === "pill" && isCurrent);
									return (
										<li
											key={item.value}
											ref={(node) => {
												slotRefs.current[index] = node;
											}}
											className="flex"
										>
											<NavigationLink
												link={item}
												aria-current={isCurrent ? "page" : undefined}
												data-lit={lit ? "" : undefined}
												onPointerEnter={(event: ReactPointerEvent) => {
													if (event.pointerType !== "touch") setHovered(index);
												}}
												// Keyboard focus moves the pill as hover does; pointer focus leaves it to hover.
												onFocus={(event: FocusEvent<HTMLElement>) => {
													if (event.currentTarget.matches(":focus-visible"))
														setHovered(index);
												}}
												onBlur={() => setHovered(-1)}
												className={cn(
													itemBox,
													"group/item relative isolate cursor-pointer overflow-hidden rounded-button border-0 bg-transparent text-ink-2 no-underline transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] motion-reduce:transition-none",
													(isCurrent || hovered === index) && "text-ink",
												)}
												onChoose={() => choose(item)}
											>
												{!glide && (
													<span
														className={cn(
															"pointer-events-none absolute top-full left-1/2 -z-1 aspect-square w-[calc(100%+2*var(--spacing-control-md))] -translate-1/2 scale-0 rounded-full group-data-lit/item:scale-100",
															roll,
															colours.fill,
														)}
														aria-hidden="true"
													/>
												)}
												<span
													className={cn(
														"flex h-full items-center gap-1.5",
														!glide &&
															cn(roll, "group-data-lit/item:-translate-y-full"),
													)}
												>
													{face(item)}
												</span>
												{!glide && (
													<span
														className={cn(
															"absolute inset-0 flex translate-y-full items-center justify-center gap-1.5 group-data-lit/item:translate-y-0",
															roll,
															colours.text,
														)}
														aria-hidden="true"
													>
														{face(item)}
													</span>
												)}
											</NavigationLink>
										</li>
									);
								})}
							</ul>
							{glide && (
								<motion.span
									className={cn(
										"pointer-events-none absolute inset-y-0 left-0 rounded-button",
										colours.fill,
									)}
									style={{
										x: x0,
										width,
										scale: pop,
										scaleY: squash,
										opacity: alpha,
									}}
									aria-hidden="true"
								/>
							)}
							{glide && (
								<motion.div
									className={cn(
										"pointer-events-none absolute inset-0 flex gap-0.5",
										colours.text,
									)}
									style={{ clipPath: clip, opacity: alpha }}
									aria-hidden="true"
								>
									{items.map((item) => (
										<span key={item.value} className={itemBox}>
											{face(item)}
										</span>
									))}
								</motion.div>
							)}
							{indicator === "dot" && (
								<motion.span
									className={cn(
										"pointer-events-none absolute bottom-1 left-0 -ml-0.5 size-1 rounded-button transition-[background-color] duration-fast ease-standard motion-reduce:transition-none",
										hovered >= 0 && hovered === currentIndex
											? colours.dot
											: "bg-ink",
									)}
									style={{ x: dotX, scaleX: dotStretch, opacity: dotAlpha }}
									aria-hidden="true"
								/>
							)}
						</div>
					</div>
				)}

				{collapsed && (
					<Popover.Root open={open} onOpenChange={setOpen}>
						<Popover.Trigger
							aria-label="Menu"
							className={cn(
								"group/toggle grid flex-none cursor-pointer place-items-center rounded-button p-0 text-ink [-webkit-tap-highlight-color:transparent] enabled:active:transform-none",
								joined
									? "size-9 border-0 bg-transparent transition-[background-color] duration-fast ease-standard hover:bg-hover motion-reduce:transition-none"
									: cn(glass, "size-11"),
							)}
						>
							<span className="relative block h-3 w-4" aria-hidden="true">
								<span className="absolute top-0.5 left-0 h-0.5 w-full rounded-button bg-current transition-[top,rotate] duration-standard ease-standard group-data-popup-open/toggle:top-[5px] group-data-popup-open/toggle:rotate-45 motion-reduce:transition-none" />
								<span className="absolute top-2 left-0 h-0.5 w-full rounded-button bg-current transition-[top,rotate] duration-standard ease-standard group-data-popup-open/toggle:top-[5px] group-data-popup-open/toggle:-rotate-45 motion-reduce:transition-none" />
							</span>
						</Popover.Trigger>
						<Popover.Portal>
							<Popover.Positioner
								className="isolate z-80"
								anchor={groupRef}
								side="bottom"
								align="end"
								sideOffset={8}
								collisionPadding={10}
							>
								{/* Opens out of the menu button: the clip starts as a circle at the top end corner and grows to the panel. */}
								<Popover.Popup
									ref={popupRef}
									initialFocus={pointerFocus.content.initialFocus}
									finalFocus={pointerFocus.content.finalFocus}
									aria-label={label}
									className={cn(
										"group/menu w-(--anchor-width) max-w-(--available-width) min-w-56 rounded-panel border border-line bg-surface p-1.5 text-ink shadow-floating outline-none",
										"[clip-path:inset(0_round_var(--radius-panel))] [transition:clip-path_var(--duration-considered)_var(--ease-standard),opacity_var(--duration-fast)_var(--ease-enter)]",
										"data-starting-style:opacity-0 data-starting-style:[clip-path:inset(0_0_calc(100%-2.75rem)_calc(100%-2.75rem)_round_var(--radius-panel))]",
										"data-ending-style:opacity-0 data-ending-style:[clip-path:inset(0_0_calc(100%-2.75rem)_calc(100%-2.75rem)_round_var(--radius-panel))] data-ending-style:[transition:clip-path_var(--duration-standard)_var(--ease-standard),opacity_var(--duration-standard)_var(--ease-standard)]",
										"data-closed:pointer-events-none",
										"motion-reduce:[transition:opacity_var(--duration-instant)_linear] motion-reduce:data-ending-style:[clip-path:inset(0_round_var(--radius-panel))] motion-reduce:data-ending-style:[transition:opacity_var(--duration-instant)_linear] motion-reduce:data-starting-style:[clip-path:inset(0_round_var(--radius-panel))]",
									)}
								>
									<ul className="m-0 grid list-none gap-0.5 p-0">
										{items.map((item, index) => {
											const isCurrent = index === currentIndex;
											return (
												<li
													key={item.value}
													style={{ "--i": index } as CSSProperties}
													className="[transition:opacity_var(--duration-standard)_var(--ease-enter)_calc(min(var(--i),6)*35ms+60ms),translate_var(--duration-standard)_var(--ease-enter)_calc(min(var(--i),6)*35ms+60ms)] group-data-ending-style/menu:opacity-0 group-data-ending-style/menu:[transition:opacity_var(--duration-instant)_var(--ease-standard)] group-data-starting-style/menu:-translate-y-2 group-data-starting-style/menu:opacity-0 motion-reduce:transition-none motion-reduce:group-data-starting-style/menu:translate-y-0"
												>
													<NavigationLink
														link={item}
														aria-current={isCurrent ? "page" : undefined}
														className={cn(
															"flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[calc(var(--radius-panel)-6px)] border-0 px-3.5 text-left text-sm/[inherit] font-medium no-underline transition-[background-color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] motion-reduce:transition-none [&_svg]:size-4 [&_svg]:flex-none",
															isCurrent
																? cn(colours.fill, colours.text)
																: "bg-transparent text-ink hover:bg-hover",
														)}
														onChoose={() => {
															choose(item);
															setOpen(false);
														}}
													>
														{face(item)}
													</NavigationLink>
												</li>
											);
										})}
									</ul>
								</Popover.Popup>
							</Popover.Positioner>
						</Popover.Portal>
					</Popover.Root>
				)}
			</div>

			{/* The expanded bar at its natural width, so the nav knows when to fold. */}
			<div
				ref={measureRef}
				className={cn(
					"pointer-events-none invisible absolute top-0 left-0 flex w-max",
					joined ? "gap-0.5 border p-[3px]" : "gap-2",
				)}
				aria-hidden="true"
			>
				{brand && <span className={joined ? "size-9" : "size-11"} />}
				<span className={cn("flex gap-0.5", !joined && "border p-[3px]")}>
					{items.map((item) => (
						<span key={item.value} className={itemBox}>
							{face(item)}
						</span>
					))}
				</span>
			</div>
		</nav>
	);
}

export default PillNav;
