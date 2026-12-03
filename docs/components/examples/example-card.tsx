"use client";

import { MotionConfig } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { useHoverTimeline } from "./use-hover-timeline";
import type { TimelineState } from "./use-hover-timeline";

/** The words around an illustration. Each study has defaults; a page can replace any of them. */
export interface CardCopy {
	index?: string;
	title?: string;
	description?: string;
	/** Docs page for the feature; the title links to it. */
	href?: string;
}

/** Illustrations are drawn on a stage of this size and scaled down to fit narrower cards. */
const STAGE = { w: 480, h: 240 };

/**
 * A motion study: an illustration that plays when it scrolls into view, on hover and on Play, above
 * its title and description. The illustration is decorative and hidden from assistive tech.
 */
export function ExampleCard({
	index,
	title,
	description,
	href,
	duration,
	children,
}: Required<Omit<CardCopy, "href">> & {
	href?: string;
	/** Length of the timeline in ms. */
	duration: number;
	children: (state: TimelineState) => ReactNode;
}) {
	const { ref, state, run, play, hoverProps } = useHoverTimeline(duration);
	const stage = useRef<HTMLDivElement>(null);
	const [scale, setScale] = useState(1);

	useEffect(() => {
		const node = stage.current;
		if (!node || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(([entry]) => {
			const width = entry?.contentRect.width ?? STAGE.w;
			setScale(Math.min(1, width / STAGE.w));
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	// --mark-ink is set from --ink at the root, so a dark card restates it to draw the padlock in its own ink.
	return (
		<article
			ref={ref}
			{...hoverProps}
			className="relative isolate flex flex-col overflow-hidden rounded-surface bg-canvas [--mark-ink:var(--ink)] shadow-[inset_0_1px_0_oklch(1_0_0/0.04),inset_0_0_0_1px_var(--line)]"
		>
			<div
				ref={stage}
				aria-hidden="true"
				className="pointer-events-none relative overflow-hidden select-none"
				style={{ height: STAGE.h * scale }}
			>
				<Backdrop active={state.active} />
				<div
					key={`${run}-${state.reduced}`}
					className="absolute top-0 left-1/2 origin-top"
					style={{
						width: STAGE.w,
						height: STAGE.h,
						transform: `translateX(-50%) scale(${scale})`,
					}}
				>
					{/* With reduced motion, movement is skipped and only fades remain. */}
					<MotionConfig reducedMotion="user">{children(state)}</MotionConfig>
				</div>
			</div>
			<div className="flex flex-1 items-end justify-between gap-6 px-6 pb-6">
				<div className="grid gap-1.5">
					<p className="voice text-micro tracking-[0.1em] text-record">
						{index}
					</p>
					<h3 className="text-sm font-medium text-ink">
						{href ? (
							<Link
								href={href}
								className="text-ink no-underline hover:text-accent-ink"
							>
								{title}
							</Link>
						) : (
							title
						)}
					</h3>
					<p className="max-w-[44ch] text-sm leading-body text-ink-2">
						{description}
					</p>
				</div>
				<button
					type="button"
					onClick={play}
					className="voice flex-none rounded-full border border-line px-3 py-1.5 text-micro tracking-[0.08em] text-ink-2 uppercase transition-colors duration-fast hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					Play<span className="sr-only"> {title}</span>
				</button>
			</div>
		</article>
	);
}

/** A dot grid under every illustration that brightens once the card has played. */
function Backdrop({ active }: { active: boolean }) {
	return (
		<div
			className="absolute inset-0 transition-opacity duration-500"
			style={{
				opacity: active ? 0.9 : 0.4,
				backgroundImage:
					"radial-gradient(oklch(1 0 0 / 0.09) 1px, transparent 1px)",
				backgroundSize: "12px 12px",
				maskImage:
					"radial-gradient(ellipse 55% 70% at 50% 38%, #000 10%, transparent 75%)",
			}}
		/>
	);
}
