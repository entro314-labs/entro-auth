"use client";

import { motion } from "motion/react";
import type { Variants } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";

/** Sign-up attempts around the scanner, in px from its centre. The one at `TARGET` is the bot. */
const ATTEMPTS: [number, number][] = [
	[-96, -38],
	[-58, 30],
	[-24, -66],
	[22, 52],
	[64, -24],
	[104, 34],
	[-118, 54],
	[118, -58],
];
const TARGET = 5;
/** Seconds: one sweep, the reticle moves to the bot and locks, then the verdict. */
const AT = { sweep: 1.6, seek: 0.9, lock: 1.6, verdict: 1.85 };
const DURATION_MS = 3000;
const RINGS = [44, 78, 112, 146];

/** When the sweep line passes an attempt, measured clockwise from the top like the sweep itself. */
function passAt([x, y]: [number, number]) {
	const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
	return (deg / 360) * AT.sweep;
}

const ping = (i: number): Variants => ({
	idle: { opacity: 0, transition: { duration: 0.2 } },
	active: {
		opacity: i === TARGET ? [0, 1, 0.4] : [0, 0.9, 0],
		transition: {
			delay: passAt(ATTEMPTS[i] ?? [0, 0]),
			duration: 0.6,
			times: [0, 0.15, 1],
		},
	},
});

function Radar({ active, reduced }: TimelineState) {
	const [tx, ty] = ATTEMPTS[TARGET] ?? [0, 0];
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[46%] left-1/2 size-0">
				<svg
					viewBox="-150 -150 300 300"
					className="absolute -top-[150px] -left-[150px] size-[300px] overflow-visible"
					fill="none"
				>
					{RINGS.map((r) => (
						<circle
							key={r}
							r={r}
							stroke="oklch(1 0 0 / 0.1)"
							strokeDasharray="0.5 5"
							strokeLinecap="round"
						/>
					))}
					<line x1={-150} x2={150} stroke="oklch(1 0 0 / 0.04)" />
					<line y1={-150} y2={150} stroke="oklch(1 0 0 / 0.04)" />
				</svg>

				{/* The sweep: a wedge of light that turns once. */}
				{!reduced && (
					<motion.div
						className="absolute -top-[150px] -left-[150px] size-[300px] rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,transparent_300deg,color-mix(in_oklch,var(--accent)_28%,transparent)_358deg,transparent_360deg)] mask-[radial-gradient(closest-side,#000_70%,transparent)]"
						variants={{
							idle: { rotate: 0, opacity: 0, transition: { duration: 0.3 } },
							active: {
								rotate: 360,
								opacity: [0, 1, 1, 0],
								transition: {
									rotate: { duration: AT.sweep, ease: "linear" },
									opacity: {
										duration: AT.sweep + 0.2,
										times: [0, 0.08, 0.85, 1],
									},
								},
							},
						}}
					/>
				)}

				{ATTEMPTS.map(([x, y], i) => (
					<div
						key={`${x},${y}`}
						className="absolute -mt-[3px] -ml-[3px] size-[6px]"
						style={{ left: x, top: y }}
					>
						<span className="absolute inset-0 rounded-full bg-[oklch(0.45_0.006_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.15)]" />
						<motion.span
							variants={ping(i)}
							className="absolute inset-0 rounded-full bg-accent shadow-[0_0_6px_var(--accent)]"
						/>
					</div>
				))}

				{/* The bot, once caught: red, with a ring that spreads out from it. */}
				<div className="absolute" style={{ left: tx, top: ty }}>
					<motion.span
						className="absolute -mt-[3px] -ml-[3px] size-[6px] rounded-full bg-red shadow-[0_0_8px_var(--red)]"
						variants={{
							idle: { opacity: 0, transition: { duration: 0.2 } },
							active: {
								opacity: 1,
								transition: { delay: AT.lock, duration: 0.1 },
							},
						}}
					/>
					<motion.span
						className="absolute -mt-3 -ml-3 size-6 rounded-full border border-red"
						variants={{
							idle: { opacity: 0, scale: 0.3, transition: { duration: 0 } },
							active: {
								opacity: [0, 0.9, 0],
								scale: [0.3, 1.6],
								transition: { delay: AT.lock, duration: 0.9, ease: "easeOut" },
							},
						}}
					/>
				</div>

				{/* The reticle: idles at the centre, travels to the bot, tightens and turns red. */}
				<motion.div
					className="absolute -mt-3 -ml-3 size-6"
					variants={{
						idle: {
							x: 0,
							y: 0,
							transition: { duration: 0.4, ease: motionTokens.ease.standard },
						},
						active: {
							x: tx,
							y: ty,
							transition: {
								delay: AT.seek,
								duration: 0.65,
								ease: motionTokens.ease.inOut,
							},
						},
					}}
				>
					<motion.div
						className="relative size-full"
						variants={{
							idle: { scale: 1, rotate: 0, transition: { duration: 0.3 } },
							active: {
								scale: [1, 1.35, 1],
								rotate: [0, 0, 45],
								transition: {
									delay: AT.seek + 0.4,
									duration: 0.5,
									times: [0, 0.45, 1],
									ease: "easeOut",
								},
							},
						}}
					>
						<Reticle color="var(--accent)" />
						<motion.div
							className="absolute inset-0"
							variants={{
								idle: { opacity: 0, transition: { duration: 0.2 } },
								active: {
									opacity: 1,
									transition: { delay: AT.lock, duration: 0.12 },
								},
							}}
						>
							<Reticle color="var(--red)" />
						</motion.div>
					</motion.div>
				</motion.div>
			</div>

			<motion.p
				className="voice absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 text-micro tracking-[0.1em] whitespace-nowrap text-ink-2 uppercase"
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
							delay: AT.verdict,
							duration: 0.3,
							ease: motionTokens.ease.enter,
						},
					},
				}}
			>
				<span className="size-1.5 rounded-full bg-red shadow-[0_0_6px_var(--red)]" />
				Sign-up blocked · bot score 0.97
			</motion.p>
		</motion.div>
	);
}

/** A ring with four ticks, drawn in one colour. */
function Reticle({ color }: { color: string }) {
	return (
		<svg
			viewBox="-12 -12 24 24"
			className="absolute inset-0 size-full overflow-visible"
			fill="none"
		>
			<circle r={7} stroke={color} strokeWidth={1.25} />
			<circle r={1.75} fill={color} />
			{[0, 90, 180, 270].map((deg) => (
				<line
					key={deg}
					y1={-12}
					y2={-9}
					stroke={color}
					strokeWidth={1.25}
					strokeLinecap="round"
					transform={`rotate(${deg})`}
				/>
			))}
		</svg>
	);
}

/** The bot-detection study: a sweep lights each sign-up attempt, and the reticle locks onto the bot. */
export function BotRadarCard() {
	return (
		<ExampleCard
			index="04"
			title="Bot detection"
			description="A single sweep lights each attempt as it passes; the reticle travels to the bot, tightens, and the verdict lands."
			duration={DURATION_MS}
		>
			{(state) => <Radar {...state} />}
		</ExampleCard>
	);
}
