"use client";

import {
	motion,
	useMotionTemplate,
	useMotionValue,
	useReducedMotion,
	useSpring,
	useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import { forwardRef, useId, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";

import { motionTokens } from "../../lib/motion-tokens";
import { cn } from "../../lib/utils";
import { SectionHeader } from "../../section-header/section-header";

import { featureBentoHeader, featureBentoItems } from "./feature-bento-data";
import type { FeatureBentoItem, FeatureBentoSize } from "./feature-bento-data";

export type { FeatureBentoItem, FeatureBentoSize } from "./feature-bento-data";

export interface FeatureBentoProps {
	/**
	 * The cells, in reading order. Six cells as large, tall, small, small, wide, wide fill four
	 * columns without gaps.
	 */
	items?: FeatureBentoItem[];
	/** The section title above the grid. Pass null to leave the header out. */
	title?: string | null;
	eyebrow?: string;
	/** A plain position marker before the eyebrow, such as "02". */
	index?: string;
	description?: ReactNode;
	/**
	 * An accent light that follows the pointer: it rims the borders of every card near the pointer
	 * and washes the card under it. Mouse and pen only.
	 */
	glow?: boolean;
	/** Cards tilt toward the pointer, replacing the hover lift. Off with reduced motion. */
	tilt?: boolean;
	/** Cards drift a few pixels toward the pointer, replacing the hover lift. Off with reduced motion. */
	magnet?: boolean;
	className?: string;
}

/** Largest tilt in degrees and drift in px, at a card's edge. */
const TILT = 6;
const MAGNET = 6;

/**
 * Spans on four columns; two columns keep large and wide cells full width; one column stacks
 * everything.
 */
const spans: Record<FeatureBentoSize, string> = {
	large:
		"col-span-2 row-span-2 @max-[600px]/bento:col-span-1 @max-[600px]/bento:row-span-1",
	wide: "col-span-2 @max-[600px]/bento:col-span-1",
	tall: "row-span-2 @max-[600px]/bento:row-span-1",
	small: "",
};

interface CellProps {
	item: FeatureBentoItem;
	glow: boolean;
	tilt: boolean;
	magnet: boolean;
	/** The pointer in client coordinates, shared by every cell so the rims light across the gaps. */
	pointerX: MotionValue<number>;
	pointerY: MotionValue<number>;
}

/**
 * One cell: a card with a visual on top and its copy at the foot. Wide cells set the copy beside
 * the visual when there is room.
 */
function Cell({ item, glow, tilt, magnet, pointerX, pointerY }: CellProps) {
	const size = item.size ?? "small";
	const wide = size === "wide";
	const ref = useRef<HTMLLIElement>(null);
	const reduce = useReducedMotion();
	const moves = (tilt || magnet) && !reduce;

	// The light in this card's own coordinates, so each rim and wash is drawn where the pointer is.
	const localX = useTransform(
		() => pointerX.get() - (ref.current?.getBoundingClientRect().left ?? 0),
	);
	const localY = useTransform(
		() => pointerY.get() - (ref.current?.getBoundingClientRect().top ?? 0),
	);
	const rim = useMotionTemplate`radial-gradient(240px circle at ${localX}px ${localY}px, var(--bento-rim), transparent 70%)`;
	const wash = useMotionTemplate`radial-gradient(320px circle at ${localX}px ${localY}px, var(--bento-wash), transparent 70%)`;

	const rotateX = useSpring(0, motionTokens.spring.gentle);
	const rotateY = useSpring(0, motionTokens.spring.gentle);
	const x = useSpring(0, motionTokens.spring.gentle);
	const y = useSpring(0, motionTokens.spring.gentle);
	const lean = (event: PointerEvent<HTMLLIElement>) => {
		if (!moves || event.pointerType === "touch") return;
		const box = event.currentTarget.getBoundingClientRect();
		const u = (event.clientX - box.left) / Math.max(1, box.width) - 0.5;
		const v = (event.clientY - box.top) / Math.max(1, box.height) - 0.5;
		if (tilt) {
			rotateX.set(-v * 2 * TILT);
			rotateY.set(u * 2 * TILT);
		}
		if (magnet) {
			x.set(u * 2 * MAGNET);
			y.set(v * 2 * MAGNET);
		}
	};
	const settle = () => {
		for (const value of [rotateX, rotateY, x, y]) value.set(0);
	};

	return (
		<motion.li
			ref={ref}
			onPointerMove={moves ? lean : undefined}
			onPointerLeave={moves ? settle : undefined}
			style={
				moves
					? { rotateX, rotateY, x, y, transformPerspective: 900 }
					: undefined
			}
			className={cn(
				"group/cell relative isolate flex min-w-0 flex-col gap-5 rounded-surface border border-line bg-surface p-6 shadow-card @max-[600px]/bento:p-5",
				moves
					? "[transition:border-color_var(--duration-fast)_var(--ease-standard),box-shadow_var(--duration-standard)_var(--ease-standard)] hover:border-line-strong hover:shadow-raised"
					: "[transition:transform_var(--duration-standard)_var(--ease-standard),border-color_var(--duration-fast)_var(--ease-standard),box-shadow_var(--duration-standard)_var(--ease-standard)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised motion-reduce:transition-none motion-reduce:hover:translate-y-0",
				wide &&
					"@min-[600px]/bento:flex-row-reverse @min-[600px]/bento:items-center @min-[600px]/bento:gap-8",
				spans[size],
			)}
		>
			{glow && (
				<>
					<motion.span
						aria-hidden
						style={{ backgroundImage: wash }}
						className="pointer-events-none absolute inset-0 -z-1 rounded-[inherit] opacity-0 transition-opacity duration-fast ease-standard group-hover/cell:opacity-100"
					/>
					<motion.span
						aria-hidden
						style={{ backgroundImage: rim }}
						className="pointer-events-none absolute -inset-px rounded-[inherit] p-px opacity-0 transition-opacity duration-standard ease-standard [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)] group-hover/bento:opacity-100"
					/>
				</>
			)}
			{item.visual && (
				<div
					className={cn(
						"flex min-w-0 items-center",
						size === "large" || size === "tall"
							? "flex-1 justify-center"
							: "justify-start",
						wide &&
							"@min-[600px]/bento:flex-1 @min-[600px]/bento:justify-center",
					)}
				>
					{item.visual}
				</div>
			)}
			<div
				className={cn(
					"grid min-w-0 gap-1.5",
					!wide && "mt-auto",
					wide && "@min-[600px]/bento:max-w-[46%]",
				)}
			>
				{item.eyebrow && (
					<p className="m-0 text-xs leading-body font-medium text-ink-3">
						{item.eyebrow}
					</p>
				)}
				<h3
					className={cn(
						"m-0 font-display leading-display font-medium tracking-display text-balance text-ink",
						size === "large" ? "text-2xl" : "text-xl",
					)}
				>
					{item.title}
				</h3>
				<p className="m-0 text-sm leading-body text-pretty text-ink-2">
					{item.text}
				</p>
			</div>
		</motion.li>
	);
}

/**
 * A feature grid of cards in four sizes (large, wide, tall, small), each with an eyebrow, a title,
 * a line of copy and a visual composed from components. Four columns on wide containers, two on
 * medium ones, one on phones. Cards lift a little on hover. An optional SectionHeader sits above
 * the grid. Opt-in pointer effects: an accent glow that rims nearby cards and washes the hovered
 * one, a tilt, and a magnetic drift.
 */
export const FeatureBento = forwardRef<HTMLElement, FeatureBentoProps>(
	function FeatureBento(
		{
			items = featureBentoItems,
			title = featureBentoHeader.title,
			eyebrow = featureBentoHeader.eyebrow,
			index = featureBentoHeader.index,
			description = featureBentoHeader.description,
			glow = false,
			tilt = false,
			magnet = false,
			className,
		},
		ref,
	) {
		const id = useId();
		// Off-screen until the pointer first moves, so no rim shows before then.
		const pointerX = useMotionValue(-9999);
		const pointerY = useMotionValue(-9999);
		const follow = (event: PointerEvent<HTMLUListElement>) => {
			if (event.pointerType === "touch") return;
			pointerX.set(event.clientX);
			pointerY.set(event.clientY);
		};
		return (
			<section
				ref={ref}
				className={cn(
					"@container/bento bg-page font-body tracking-body text-ink",
					className,
				)}
				aria-labelledby={title ? `${id}-title` : undefined}
			>
				<div className="mx-auto grid max-w-[1120px] gap-12 px-8 py-20 @max-[600px]/bento:gap-8 @max-[600px]/bento:px-4 @max-[600px]/bento:py-12">
					{title && (
						<SectionHeader
							id={`${id}-title`}
							title={title}
							eyebrow={eyebrow}
							index={index}
							description={description}
						/>
					)}
					<ul
						onPointerMove={glow ? follow : undefined}
						className={cn(
							"group/bento m-0 grid list-none auto-rows-[minmax(176px,auto)] grid-cols-4 gap-4 p-0 @max-[900px]/bento:grid-cols-2 @max-[600px]/bento:grid-cols-1",
							glow &&
								"[--bento-rim:color-mix(in_oklab,var(--accent)_60%,transparent)] [--bento-wash:color-mix(in_oklab,var(--accent)_7%,transparent)] dark:[--bento-rim:color-mix(in_oklab,var(--accent)_85%,transparent)] dark:[--bento-wash:color-mix(in_oklab,var(--accent)_12%,transparent)]",
						)}
					>
						{items.map((item) => (
							<Cell
								key={item.title}
								item={item}
								glow={glow}
								tilt={tilt}
								magnet={magnet}
								pointerX={pointerX}
								pointerY={pointerY}
							/>
						))}
					</ul>
				</div>
			</section>
		);
	},
);

FeatureBento.displayName = "FeatureBento";

export default FeatureBento;
