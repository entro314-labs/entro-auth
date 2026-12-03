"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import type { MotionValue, Variants } from "motion/react";
import { useEffect } from "react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";

/**
 * One ridge: an arc of an ellipse centred on the core of the print. Angles are degrees clockwise from
 * the top; the ellipse is taller than wide, like a fingertip.
 */
function ridge(r: number, from: number, to: number) {
	const cy = 4;
	const ry = r * 1.28;
	const at = (deg: number) => {
		const rad = (deg * Math.PI) / 180;
		return [r * Math.sin(rad), cy - ry * Math.cos(rad)].map((n) =>
			n.toFixed(2),
		);
	};
	const [x0, y0] = at(from);
	const [x1, y1] = at(to);
	const large = to - from > 180 ? 1 : 0;
	return `M${x0} ${y0}A${r} ${ry.toFixed(2)} 0 ${large} 1 ${x1} ${y1}`;
}

/**
 * The print, inner ridges first: the scan reads outward from the core. Some ridges break, the way real
 * ones do; `middle` ridges draw outward from their middle, the rest from their left end.
 */
const RIDGES: { d: string; middle: boolean }[] = [
	{ d: ridge(2.4, -150, 150), middle: true },
	{ d: ridge(5.2, -140, 128), middle: false },
	{ d: ridge(8, -128, 58), middle: true },
	{ d: ridge(8, 78, 136), middle: false },
	{ d: ridge(10.8, -118, -24), middle: false },
	{ d: ridge(10.8, -6, 118), middle: true },
	{ d: ridge(13.6, -104, 34), middle: true },
	{ d: ridge(13.6, 52, 104), middle: false },
	{ d: ridge(16.4, -86, 84), middle: true },
	{ d: ridge(19.2, -62, 46), middle: true },
];

/** Seconds: the scan, then the result. The card's timeline is a little longer so the end state holds. */
const SCAN = { duration: 1.15, ease: [0.25, 0.75, 0, 1] as const };
const DURATION_MS = 2200;

/** A ridge in the accent colour that draws over its grey copy as the scan reaches it. */
function LitRidge({
	d,
	middle,
	order,
	progress,
}: {
	d: string;
	middle: boolean;
	order: number;
	progress: MotionValue<number>;
}) {
	const start = order * 0.045;
	const local = useTransform(progress, [start, start + 0.55], [0, 1], {
		clamp: true,
	});
	const offset = useTransform(local, (v) => (middle ? (1 - v) / 2 : 0));
	// A zero-length dash still draws a round cap; hide the ridge until it has length.
	const opacity = useTransform(local, (v) => (v > 0 ? 1 : 0));
	return (
		<motion.path
			d={d}
			fill="none"
			stroke="var(--accent)"
			strokeWidth={1.5}
			strokeLinecap="round"
			style={{ pathLength: local, pathOffset: offset, opacity }}
		/>
	);
}

const glow: Variants = {
	idle: { opacity: 0, transition: { duration: 0.3 } },
	active: {
		opacity: [0.55, 1, 0.55],
		transition: { duration: 2, ease: "easeInOut", repeat: Infinity },
	},
};

const fade = (delay: number, duration = 0.3): Variants => ({
	idle: { opacity: 0, transition: { duration: 0.2 } },
	active: { opacity: 1, transition: { delay, duration } },
});

function Fingerprint({ active, reduced }: TimelineState) {
	const progress = useMotionValue(reduced ? 1 : 0);

	useEffect(() => {
		if (reduced) {
			progress.set(1);
			return;
		}
		const controls = animate(
			progress,
			active ? 1 : 0,
			active ? SCAN : { duration: 0.3 },
		);
		return () => controls.stop();
	}, [active, reduced, progress]);

	return (
		<motion.div
			className="absolute inset-0 grid place-items-center"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			{/* A column of light behind the reader. */}
			<motion.div
				variants={fade(0, 0.8)}
				className="absolute inset-y-0 left-1/2 w-40 -translate-x-1/2 bg-[radial-gradient(50%_60%_at_50%_42%,color-mix(in_oklch,var(--accent)_22%,transparent),transparent)]"
			/>
			<div className="relative -mt-4 size-[92px]">
				<motion.div
					variants={glow}
					className="absolute -inset-3 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--accent)_38%,transparent),transparent)] blur-md"
				/>
				<div className="absolute inset-0 rounded-full bg-black/45 shadow-[0_1px_0_oklch(1_0_0/0.05)]" />
				<div className="absolute inset-1 rounded-full bg-linear-to-b from-[oklch(0.3_0.006_265)] to-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.08),0_2px_12px_oklch(0_0_0/0.5)]" />
				<motion.div
					variants={fade(0)}
					className="absolute inset-1 rounded-full bg-linear-to-tr from-[color-mix(in_oklch,var(--accent)_24%,transparent)] to-transparent"
				/>
				<svg
					viewBox="-24 -24 48 48"
					className="absolute inset-[18px] overflow-visible"
					fill="none"
				>
					{RIDGES.map((r) => (
						<path
							key={r.d}
							d={r.d}
							stroke="var(--ink-3)"
							strokeOpacity={0.55}
							strokeWidth={1.5}
							strokeLinecap="round"
						/>
					))}
					{RIDGES.map((r, i) => (
						<LitRidge
							key={r.d}
							d={r.d}
							middle={r.middle}
							order={i}
							progress={progress}
						/>
					))}
				</svg>
				{/* The read line passes over the print once, clipped to the face. */}
				<div className="absolute inset-1 overflow-hidden rounded-full">
					<motion.div
						className="absolute inset-x-0 h-px bg-accent shadow-[0_0_8px_2px_var(--accent)]"
						variants={{
							idle: { top: "0%", opacity: 0, transition: { duration: 0 } },
							active: {
								top: ["8%", "92%"],
								opacity: [0, 1, 1, 0],
								transition: { duration: 1.05, ease: motionTokens.ease.inOut },
							},
						}}
					/>
					<motion.div
						className="absolute inset-0 bg-linear-to-br from-transparent from-30% via-white/40 to-transparent to-70% mix-blend-overlay"
						variants={{
							idle: { x: "-100%", y: "-100%", transition: { duration: 0 } },
							active: {
								x: "100%",
								y: "100%",
								transition: {
									delay: 1.1,
									duration: 0.6,
									ease: [0, 0.4, 0.2, 1],
								},
							},
						}}
					/>
				</div>
			</div>
			<motion.p
				variants={{
					idle: {
						opacity: 0,
						y: 6,
						filter: "blur(4px)",
						transition: { duration: 0.15 },
					},
					active: {
						opacity: 1,
						y: 0,
						filter: "blur(0px)",
						transition: {
							delay: 1.15,
							duration: 0.3,
							ease: motionTokens.ease.enter,
						},
					},
				}}
				className="voice absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 text-micro tracking-[0.1em] whitespace-nowrap text-ink-2 uppercase"
			>
				<span className="size-1.5 rounded-full bg-accent shadow-[0_0_6px_var(--accent)]" />
				Passkey verified
			</motion.p>
		</motion.div>
	);
}

/** The passkey study: a fingerprint reader that lights its ridges from the core outward. */
export function FingerprintScanCard() {
	return (
		<ExampleCard
			index="01"
			title="Passkey scan"
			description="The ridges light from the core outward as one value runs from 0 to 1; each ridge reads its own slice of it."
			duration={DURATION_MS}
		>
			{(state) => <Fingerprint {...state} />}
		</ExampleCard>
	);
}
