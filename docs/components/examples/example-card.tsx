"use client";

import { MotionConfig } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@/components/locale-link";

import { useHoverTimeline } from "./use-hover-timeline";
import type { TimelineState } from "./use-hover-timeline";

/** How a page presents a study: its words, and whether the text sits above the illustration or beside it. Each study has defaults; a page can replace any of them. */
export interface CardOptions {
	index?: string;
	title?: string;
	description?: string;
	/** Docs page for the feature; the title links to it. */
	href?: string;
	/** "stack": text above the illustration (default). "split": text beside it, for wide grid cells. */
	layout?: "stack" | "split";
}

/**
 * The materials illustrations are drawn in, for each theme: raised panels, recessed wells, deep pits,
 * device bodies, inactive dots, hairlines, highlights and shadows. Illustrations use these instead of
 * fixed colours, so every card follows the page's light or dark theme.
 */
const STAGE_COLOURS = [
	"[--st-panel:oklch(1_0_0)] dark:[--st-panel:oklch(0.24_0.005_265)]",
	"[--st-panel-hi:oklch(1_0_0)] dark:[--st-panel-hi:oklch(0.31_0.006_265)]",
	"[--st-panel-lo:oklch(0.955_0.003_265)] dark:[--st-panel-lo:oklch(0.25_0.005_265)]",
	"[--st-well:oklch(0.925_0.004_265)] dark:[--st-well:oklch(0.18_0.004_265)]",
	"[--st-pit:oklch(0.86_0.005_265)] dark:[--st-pit:oklch(0.14_0.004_265)]",
	"[--st-device:oklch(0.8_0.005_265)] dark:[--st-device:oklch(0.42_0.006_265)]",
	"[--st-node:oklch(0.78_0.006_265)] dark:[--st-node:oklch(0.4_0.006_265)]",
	"[--st-line:oklch(0_0_0/0.12)] dark:[--st-line:oklch(1_0_0/0.1)]",
	"[--st-hl:oklch(1_0_0/0.9)] dark:[--st-hl:oklch(1_0_0/0.07)]",
	"[--st-edge:oklch(0_0_0/0.1)] dark:[--st-edge:oklch(0_0_0/0.45)]",
	"[--st-drop:oklch(0_0_0/0.08)] dark:[--st-drop:oklch(0_0_0/0.38)]",
	"[--st-dot:oklch(0_0_0/0.09)] dark:[--st-dot:oklch(1_0_0/0.09)]",
].join(" ");

/**
 * Illustrations are drawn on a stage of this size, scaled down to the width of their cell, but never
 * below `min`: under that the sides are cropped instead, so labels stay legible in narrow grid cells. Cells narrower
 * than `phone` px scale freely so nothing is cropped on a phone.
 */
const STAGE = { w: 480, h: 240, min: 0.85, max: 1, phone: 420 };

/**
 * A motion study: an illustration that plays when it scrolls into view, on hover and on Play, with
 * its index, title and description above it (or beside it, in the split layout). The illustration is
 * decorative and hidden from assistive tech.
 */
export function ExampleCard({
	index,
	title,
	description,
	href,
	layout = "stack",
	duration,
	children,
}: Required<Omit<CardOptions, "href" | "layout">> & {
	href?: string;
	layout?: CardOptions["layout"];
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
			// On phones the whole stage must show, so it scales freely there.
			const fit = width / STAGE.w;
			setScale(
				width < STAGE.phone
					? fit
					: Math.min(STAGE.max, Math.max(STAGE.min, fit)),
			);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	const split = layout === "split";
	// --mark-ink is set from --ink at the root, so a dark card restates it to draw the padlock in its own ink.
	return (
		<article
			ref={ref}
			{...hoverProps}
			className={`relative isolate grid h-full overflow-hidden rounded-surface bg-canvas [--mark-ink:var(--ink)] shadow-[inset_0_1px_0_var(--st-hl),inset_0_0_0_1px_var(--line)] ${split ? "grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-center max-[700px]:grid-cols-1" : "grid-rows-[auto_1fr]"} ${STAGE_COLOURS}`}
		>
			<div
				className={`flex items-start justify-between gap-4 ${split ? "p-8 max-[700px]:p-6" : "px-6 pt-6"}`}
			>
				<div className="grid gap-1.5">
					<p className="voice text-micro tracking-[0.1em] text-record">
						{index}
					</p>
					<h3
						className={
							split
								? "text-[17px] font-medium text-ink"
								: "text-sm font-medium text-ink"
						}
					>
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
					className="voice flex-none rounded-full border border-line-strong px-2.5 py-1 text-micro tracking-[0.08em] text-ink-2 uppercase transition-colors duration-fast hover:border-ink-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					Play<span className="sr-only"> {title}</span>
				</button>
			</div>
			<div
				ref={stage}
				aria-hidden="true"
				className={`pointer-events-none relative overflow-hidden select-none ${split ? "" : "self-end"}`}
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
				backgroundImage: "radial-gradient(var(--st-dot) 1px, transparent 1px)",
				backgroundSize: "12px 12px",
				maskImage:
					"radial-gradient(ellipse 55% 70% at 50% 38%, #000 10%, transparent 75%)",
			}}
		/>
	);
}
