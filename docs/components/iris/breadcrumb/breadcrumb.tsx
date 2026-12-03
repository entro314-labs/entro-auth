"use client";
import { ChevronRight as NavArrowRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { MouseEvent } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { ProvidedLink } from "../lib/provider";
import { cn } from "../lib/utils";
export interface BreadcrumbItem {
	label: string;
	href?: string;
	/**
	 * Runs when the crumb is chosen. Without an href the crumb renders as a button, for paths that
	 * live in local state.
	 */
	onClick?: (event: MouseEvent<HTMLElement>) => void;
}
export interface BreadcrumbProps {
	items: BreadcrumbItem[];
	ariaLabel?: string;
	/**
	 * Longer paths fold their middle crumbs behind an ellipsis button that opens them in place,
	 * keeping the first crumb and the last `maxItems - 1`.
	 */
	maxItems?: number;
}
/**
 * Each crumb reserves the width of its medium weight label (a hidden copy in ::after), so becoming
 * the current page never shifts the path.
 */
const crumb =
	"inline-flex flex-col rounded-button px-0.5 py-1 after:invisible after:h-0 after:overflow-hidden after:font-medium after:select-none after:pointer-events-none after:content-[attr(data-label)]";
const fade = "duration-fast ease-standard motion-reduce:transition-none";
const link = cn(
	crumb,
	fade,
	"text-ink-2 underline decoration-transparent decoration-1 underline-offset-4 transition-[color,text-decoration-color] hover:text-accent-ink hover:decoration-[color-mix(in_oklab,currentColor_45%,transparent)]",
);
/** Crumbs present on first render stay still; crumbs added later slide in from the path before them. */
export function Breadcrumb({
	items: allItems,
	ariaLabel = "Breadcrumb",
	maxItems,
}: BreadcrumbProps) {
	const reduced = useReducedMotion() ?? false;
	const [expanded, setExpanded] = useState(false);
	const still = { duration: 0 };
	const keep =
		maxItems === undefined
			? allItems.length
			: Math.max(2, Math.floor(maxItems));
	const folded = !expanded && allItems.length > keep;
	const hidden = folded ? allItems.length - keep : 0;
	// Folded paths keep the first crumb and the tail; the ellipsis stands in for the middle and opens it.
	const items = folded
		? [allItems[0]!, ...allItems.slice(allItems.length - keep + 1)]
		: allItems;
	const path = items.map((item) => item.label).join("/");
	return (
		<nav aria-label={ariaLabel}>
			{/* The gap between crumbs matches the gap inside one, so every chevron sits centered between its two labels. */}
			<ol className="relative m-0 flex list-none flex-wrap items-center gap-x-1.5 gap-y-0.5 p-0">
				<AnimatePresence mode="popLayout" initial={false}>
					{items.map((item, index) => {
						const current = index === items.length - 1;
						return (
							<motion.li
								key={`${item.label}-${index}`}
								className="inline-flex items-center gap-1.5 text-sm leading-body whitespace-nowrap text-ink-3"
								layout={reduced ? false : "position"}
								layoutDependency={path}
								initial={
									reduced
										? false
										: {
												opacity: 0,
												x: -8,
												filter: `blur(${motionTokens.blur.subtle}px)`,
											}
								}
								animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
								exit={
									reduced
										? { opacity: 0, transition: still }
										: {
												opacity: 0,
												x: -4,
												filter: `blur(${motionTokens.blur.subtle}px)`,
												transition: {
													duration: motionTokens.duration.instant,
													ease: [...motionTokens.ease.standard],
												},
											}
								}
								transition={
									reduced
										? still
										: {
												duration: motionTokens.duration.standard,
												ease: [...motionTokens.ease.enter],
												layout: motionTokens.spring.smooth,
											}
								}
							>
								{index > 0 && (
									<NavArrowRight
										className="size-4 flex-none stroke-[1.75] text-line-strong"
										width={14}
										height={14}
										aria-hidden="true"
									/>
								)}
								{folded && index === 1 ? (
									<>
										<button
											type="button"
											className={cn(
												link,
												"m-0 cursor-pointer border-0 bg-none px-1.5 no-underline",
											)}
											aria-label={`Show ${hidden} more ${hidden === 1 ? "level" : "levels"}`}
											onClick={() => setExpanded(true)}
										>
											…
										</button>
										<NavArrowRight
											className="size-4 flex-none stroke-[1.75] text-line-strong"
											width={14}
											height={14}
											aria-hidden="true"
										/>
									</>
								) : null}
								{!current && item.href ? (
									<ProvidedLink
										className={link}
										href={item.href}
										data-label={item.label}
										onClick={item.onClick}
									>
										{item.label}
									</ProvidedLink>
								) : !current && item.onClick ? (
									<button
										type="button"
										className={cn(
											link,
											"m-0 cursor-pointer border-0 bg-none text-start",
										)}
										data-label={item.label}
										onClick={item.onClick}
									>
										{item.label}
									</button>
								) : (
									<span
										className={cn(
											crumb,
											current &&
												cn(
													fade,
													"font-medium text-accent-ink transition-[color]",
												),
										)}
										aria-current={current ? "page" : undefined}
										data-label={item.label}
									>
										{item.label}
									</span>
								)}
							</motion.li>
						);
					})}
				</AnimatePresence>
			</ol>
		</nav>
	);
}
