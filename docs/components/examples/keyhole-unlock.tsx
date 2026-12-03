"use client";

import { motion } from "motion/react";
import type { Variants } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";

/** Seconds into the timeline: the field wakes, the password fills, then the dial turns. */
const AT = {
	field: 0,
	firstDot: 0.45,
	dotStep: 0.08,
	turn: 1.55,
	unlocked: 2.45,
};
const DOTS = 10;
const DURATION_MS = 3200;

/** A classic keyhole, centred on 0,0 so it turns about its own middle. */
const KEYHOLE =
	"M0 -9.5a4.5 4.5 0 0 1 2.6 8.17L4 9a1.5 1.5 0 0 1-1.49 1.5h-5.02A1.5 1.5 0 0 1-4 9l1.4-10.33A4.5 4.5 0 0 1 0-9.5Z";

const turn = (from: number, to: number): Variants => ({
	idle: {
		rotate: from,
		opacity: from === 0 ? 1 : 0,
		transition: { duration: 0.4, ease: motionTokens.ease.standard },
	},
	active: {
		rotate: to,
		opacity: 1,
		transition: {
			delay: AT.turn,
			duration: 0.9,
			ease: motionTokens.ease.inOut,
		},
	},
});

function Keyhole({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0 flex flex-col items-center"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
			variants={{
				idle: {
					y: 0,
					transition: { duration: 0.5, ease: motionTokens.ease.standard },
				},
				active: {
					y: -14,
					transition: { duration: 0.9, ease: motionTokens.ease.standard },
				},
			}}
		>
			{/* The plate the dial sits in, fading out downward. */}
			<div className="absolute inset-x-10 top-[86px] h-40 rounded-t-[28px] bg-[oklch(0.27_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.05)] mask-[linear-gradient(#000,transparent)]" />

			{/* The dial: a well, a machined face, the keyhole. */}
			<div className="relative z-10 mt-12 size-[76px] rounded-full bg-black/50 p-1 shadow-[0_1px_0_oklch(1_0_0/0.05)]">
				<div className="relative size-full overflow-hidden rounded-full bg-linear-to-b from-[oklch(0.32_0.006_265)] to-[oklch(0.25_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.08)]">
					<div className="absolute inset-0 rounded-full bg-[repeating-radial-gradient(oklch(0_0_0/0.22)_0_1px,transparent_1px_3px)]" />
					<div className="absolute inset-[15px] rounded-full bg-linear-to-b from-[oklch(0.26_0.005_265)] to-[oklch(0.3_0.006_265)] shadow-[inset_0_1px_2px_oklch(0_0_0/0.35),0_1px_0_oklch(1_0_0/0.04)]" />
					<motion.div
						className="absolute inset-0 grid place-items-center drop-shadow-[0_1px_0_oklch(1_0_0/0.1)]"
						variants={turn(0, 90)}
					>
						<svg viewBox="-5 -11 10 22" width={12} height={26}>
							<path d={KEYHOLE} fill="oklch(0.16 0.004 265)" />
						</svg>
					</motion.div>
					{/* Two rim highlights wind in from either side as the dial turns. */}
					<motion.div
						className="absolute inset-0 rounded-full shadow-[inset_2.5px_-2.5px_0_-1.5px_color-mix(in_oklch,var(--accent)_60%,transparent)]"
						variants={turn(90, 0)}
					/>
					<motion.div
						className="absolute inset-0 rounded-full shadow-[inset_-2.5px_2.5px_0_-1.5px_color-mix(in_oklch,var(--accent)_60%,transparent)]"
						variants={turn(-90, 0)}
					/>
					{/* A glint crosses the face on the turn. */}
					<motion.div
						className="absolute top-0 left-1/2 h-full w-8 bg-[linear-gradient(90deg,transparent,oklch(1_0_0/0.5)_30%,white,oklch(1_0_0/0.5)_70%,transparent)] opacity-15"
						variants={{
							idle: {
								x: "-150%",
								y: "-80%",
								rotate: 45,
								transition: { duration: 0 },
							},
							active: {
								x: "-50%",
								y: "0%",
								rotate: 45,
								transition: {
									delay: AT.turn,
									duration: 0.9,
									ease: motionTokens.ease.inOut,
								},
							},
						}}
					/>
				</div>
			</div>

			{/* The password field below the dial. */}
			<motion.div
				className="relative z-10 mt-5 h-8 w-56 rounded-control bg-linear-to-b from-[oklch(0.29_0.006_265)] to-[oklch(0.26_0.005_265)] shadow-[0_2px_6px_oklch(0_0_0/0.25),inset_0_0_0_1px_oklch(0_0_0/0.3)]"
				variants={{
					idle: { y: 0, opacity: 0.5, transition: { duration: 0.5 } },
					active: {
						y: 12,
						opacity: 1,
						transition: {
							delay: AT.field,
							duration: 0.7,
							ease: motionTokens.ease.enter,
						},
					},
				}}
			>
				<motion.div
					className="absolute inset-0 flex items-center gap-1.5 rounded-[inherit] border border-accent bg-[color-mix(in_oklch,var(--accent)_7%,transparent)] px-3 shadow-[0_0_8px_2px_color-mix(in_oklch,var(--accent)_18%,transparent)]"
					variants={{
						idle: { opacity: 0, transition: { duration: 0.3 } },
						active: {
							opacity: 1,
							transition: { delay: AT.field, duration: 0.5 },
						},
					}}
				>
					{Array.from({ length: DOTS }, (_, i) => (
						<motion.span
							key={i}
							className="size-1 rounded-full bg-accent shadow-[0_1px_1px_oklch(0_0_0/0.4)]"
							variants={{
								idle: {
									opacity: 0,
									scale: 0.4,
									filter: "blur(4px)",
									transition: { duration: 0.15 },
								},
								active: {
									opacity: 1,
									scale: 1,
									filter: "blur(0px)",
									transition: {
										delay: AT.firstDot + i * AT.dotStep,
										duration: 0.35,
										ease: motionTokens.ease.enter,
									},
								},
							}}
						/>
					))}
				</motion.div>
			</motion.div>

			<motion.p
				className="voice relative z-10 mt-6 flex items-center gap-1.5 text-micro tracking-[0.1em] text-ink-2 uppercase"
				variants={{
					idle: {
						opacity: 0,
						y: 6,
						filter: "blur(4px)",
						transition: { duration: 0.15 },
					},
					active: {
						opacity: 1,
						y: 10,
						filter: "blur(0px)",
						transition: {
							delay: AT.unlocked,
							duration: 0.3,
							ease: motionTokens.ease.enter,
						},
					},
				}}
			>
				<span className="size-1.5 rounded-full bg-accent shadow-[0_0_6px_var(--accent)]" />
				Unlocked · not in breach list
			</motion.p>
		</motion.div>
	);
}

/** The password study: a password fills in, then the dial turns a quarter to unlock. */
export function KeyholeUnlockCard() {
	return (
		<ExampleCard
			index="02"
			title="Password unlock"
			description="Dots arrive one at a time, then the keyhole turns a quarter and two rim lights wind in to meet it."
			duration={DURATION_MS}
		>
			{(state) => <Keyhole {...state} />}
		</ExampleCard>
	);
}
