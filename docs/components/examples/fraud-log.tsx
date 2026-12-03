"use client";

import { motion } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";

/**
 * Sample detections from Sentinel, the Infrastructure plugin in development; each reason is one of its
 * documented checks. Addresses use reserved test domains.
 */
const BLOCKED: { who: string; reason: string; time: string }[] = [
	{
		who: "visitor v_81c2",
		reason: "Credential stuffing · 5 failed sign-ins",
		time: "14:09",
	},
	{
		who: "lee@example.test",
		reason: "Impossible travel · New York, Tokyo 30 min later",
		time: "14:10",
	},
	{
		who: "trial+4@example.test",
		reason: "Free-trial abuse · 4th account, one device",
		time: "14:11",
	},
	{
		who: "sam@example.test",
		reason: "Compromised password · seen in breaches",
		time: "14:12",
	},
];
/** Seconds: the line draws down while rows land one after another; the header then sums up. */
const AT = { line: 0.15, lineFor: 1.4, first: 0.35, step: 0.3, summary: 1.85 };
const DURATION_MS = 2900;

function FraudLog({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-5 left-1/2 w-[348px] -translate-x-1/2">
				<div className="relative flex h-9 items-center justify-between rounded-control bg-[oklch(0.22_0.004_265)] px-3 shadow-[inset_0_0_0_1px_var(--line-strong),0_6px_14px_oklch(0_0_0/0.35)]">
					<motion.span
						className="voice flex items-center gap-2 text-[11px] text-ink-2"
						variants={{
							idle: { opacity: 1, transition: { duration: 0.2 } },
							active: {
								opacity: [1, 1, 0],
								transition: { duration: AT.summary, times: [0, 0.95, 1] },
							},
						}}
					>
						<motion.svg
							viewBox="0 0 16 16"
							className="size-3.5"
							fill="none"
							variants={{
								idle: { rotate: 0, transition: { duration: 0 } },
								active: {
									rotate: 720,
									transition: { duration: AT.summary, ease: "linear" },
								},
							}}
						>
							<circle
								cx={8}
								cy={8}
								r={6}
								stroke="var(--line-strong)"
								strokeWidth={1.6}
								strokeDasharray="1.5 2.2"
							/>
						</motion.svg>
						Sentinel · watching sign-ins
					</motion.span>
					<motion.span
						variants={fadeAt(AT.summary, 0.25)}
						className="voice absolute left-3 flex items-center gap-2 text-[11px] text-ink"
					>
						<span className="size-1.5 rounded-full bg-red shadow-[0_0_6px_var(--red)]" />
						4 blocked · sample data
					</motion.span>
					<span className="voice text-[11px] text-record">14:12</span>
				</div>

				{/* The thread the rows hang from, drawn downward. */}
				<span className="absolute top-9 left-[22px] h-[172px] w-px bg-line" />
				<motion.span
					className="absolute top-9 left-[22px] h-[172px] w-px origin-top bg-linear-to-b from-red/70 to-red/0"
					variants={{
						idle: { scaleY: 0, transition: { duration: 0.2 } },
						active: {
							scaleY: 1,
							transition: {
								delay: AT.line,
								duration: AT.lineFor,
								ease: motionTokens.ease.inOut,
							},
						},
					}}
				/>

				<ul className="mt-3 grid gap-2 pl-[12px]">
					{BLOCKED.map((b, i) => (
						<motion.li
							key={b.who}
							variants={riseAt(AT.first + i * AT.step, 8)}
							className="flex items-center gap-3"
						>
							<span className="relative z-10 grid size-[21px] flex-none place-items-center rounded-full bg-[oklch(0.25_0.06_25)] shadow-[0_0_0_3px_var(--canvas),inset_0_0_0_1px_color-mix(in_oklch,var(--red)_55%,transparent)]">
								<svg
									viewBox="0 0 10 10"
									className="size-2"
									fill="none"
									stroke="var(--red)"
									strokeWidth={1.6}
									strokeLinecap="round"
								>
									<path d="m2 2 6 6M8 2 2 8" />
								</svg>
							</span>
							<span className="grid min-w-0 flex-1 leading-[15px]">
								<span className="voice truncate text-[11px] text-ink">
									{b.who}
								</span>
								<span className="truncate text-[10.5px] text-ink-3">
									{b.reason}
								</span>
							</span>
							<span className="voice text-[10px] text-record">{b.time}</span>
						</motion.li>
					))}
				</ul>
			</div>
		</motion.div>
	);
}

/** The abuse-detection study: Sentinel's blocks land on a thread as its checks catch them. */
export function FraudLogCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="10"
			title="Abuse detection"
			description="Sentinel, in development for Infrastructure, logs each attempt it blocks on a thread that draws itself down. Sample data."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <FraudLog {...state} />}
		</ExampleCard>
	);
}
