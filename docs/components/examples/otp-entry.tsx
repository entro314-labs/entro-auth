"use client";

import { motion } from "motion/react";
import type { Variants } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";

const CODE = "284913";
/** Slot size and gap in px; the slots match Iris's OtpInput at a smaller scale. */
const SLOT = { w: 34, h: 42, gap: 8 };
const STEP = SLOT.w + SLOT.gap;
/** Seconds: the first digit lands at `first`, then one every `every`; the row checks the code at `done`. */
const AT = { first: 0.35, every: 0.28, done: 2.1, verified: 2.35 };
const DURATION_MS = 3300;

/**
 * The focus ring's path: it rests on each slot until that slot's digit lands, then glides to the next
 * one in 0.14 s. Built as keyframes so a single animation carries the whole entry.
 */
function ringPath() {
	const x: number[] = [0];
	const times: number[] = [0];
	for (let i = 1; i < CODE.length; i++) {
		const land = AT.first + (i - 1) * AT.every + 0.06;
		x.push((i - 1) * STEP, i * STEP);
		times.push(land, land + 0.14);
	}
	x.push((CODE.length - 1) * STEP);
	times.push(AT.done);
	return { x, times: times.map((t) => t / AT.done) };
}
const RING = ringPath();

const digit = (i: number): Variants => ({
	idle: {
		opacity: 0,
		y: "0.35em",
		filter: "blur(4px)",
		transition: { duration: 0.12 },
	},
	active: {
		opacity: 1,
		y: 0,
		filter: "blur(0px)",
		transition: {
			delay: AT.first + i * AT.every,
			duration: motionTokens.duration.standard,
			ease: motionTokens.ease.enter,
		},
	},
});

const filled = (i: number): Variants => ({
	idle: { opacity: 0, transition: { duration: 0.2 } },
	active: {
		opacity: 1,
		transition: { delay: AT.first + i * AT.every, duration: 0.16 },
	},
});

/** After the last digit, a wave of light runs left to right across the slots. */
const wave = (i: number): Variants => ({
	idle: { opacity: 0, transition: { duration: 0.2 } },
	active: {
		opacity: [0, 1, 0.35],
		transition: {
			delay: AT.done + i * motionTokens.stagger.item,
			duration: 0.5,
			times: [0, 0.3, 1],
		},
	},
});

function OtpEntry({ active, reduced }: TimelineState) {
	const width = CODE.length * SLOT.w + (CODE.length - 1) * SLOT.gap;
	return (
		<motion.div
			className="absolute inset-0 flex flex-col items-center justify-center gap-6 pb-2"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="relative flex" style={{ width, gap: SLOT.gap }}>
				{CODE.split("").map((d, i) => (
					<div
						key={i}
						className="relative grid place-items-center rounded-control bg-[oklch(0.17_0.004_265)] shadow-[inset_0_1px_2px_oklch(0_0_0/0.5),0_1px_0_oklch(1_0_0/0.05)]"
						style={{ width: SLOT.w, height: SLOT.h }}
					>
						<motion.span
							variants={filled(i)}
							className="absolute inset-0 rounded-[inherit] border border-[color-mix(in_oklch,var(--accent)_55%,transparent)] bg-accent-tint"
						/>
						<motion.span
							variants={wave(i)}
							className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--accent),0_0_10px_1px_color-mix(in_oklch,var(--accent)_35%,transparent)]"
						/>
						<motion.span
							variants={digit(i)}
							className="voice relative text-[17px] text-ink tabular-nums"
						>
							{d}
						</motion.span>
					</div>
				))}
				{/* One focus ring for the row; it glides from slot to slot as digits land. */}
				<motion.span
					className="absolute top-0 left-0 rounded-control shadow-[inset_0_0_0_1px_var(--accent),0_0_8px_2px_color-mix(in_oklch,var(--accent)_22%,transparent)]"
					style={{ width: SLOT.w, height: SLOT.h }}
					variants={{
						idle: { x: 0, opacity: 0, transition: { duration: 0.2 } },
						active: {
							x: RING.x,
							opacity: [0, 1, 1, 0],
							transition: {
								x: { duration: AT.done, times: RING.times, ease: "easeInOut" },
								opacity: {
									duration: AT.done + 0.15,
									times: [0, 0.05, 0.93, 1],
								},
							},
						},
					}}
				/>
			</div>

			<motion.p
				className="voice flex items-center gap-1.5 text-micro tracking-[0.1em] text-ink-2 uppercase"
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
							delay: AT.verified,
							duration: 0.3,
							ease: motionTokens.ease.enter,
						},
					},
				}}
			>
				<svg viewBox="0 0 12 12" className="size-3" fill="none">
					<circle cx={6} cy={6} r={6} fill="var(--accent)" />
					<motion.path
						d="M3.6 6.2 5.3 7.9 8.4 4.3"
						stroke="var(--page)"
						strokeWidth={1.4}
						strokeLinecap="round"
						strokeLinejoin="round"
						variants={{
							idle: { pathLength: 0, transition: { duration: 0 } },
							active: {
								pathLength: 1,
								transition: { delay: AT.verified + 0.2, duration: 0.25 },
							},
						}}
					/>
				</svg>
				Second factor accepted
			</motion.p>
		</motion.div>
	);
}

/** The second-factor study: a six-digit code types itself in and the row confirms it. */
export function OtpEntryCard() {
	return (
		<ExampleCard
			index="03"
			title="One-time code"
			description="One focus ring travels the row as digits rise into their slots; a light wave across the row confirms the code."
			duration={DURATION_MS}
		>
			{(state) => <OtpEntry {...state} />}
		</ExampleCard>
	);
}
