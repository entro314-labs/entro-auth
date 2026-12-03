"use client";

import { motion } from "motion/react";

import { EntroMark } from "@/components/brand/entro-mark";
import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

/** Seconds: the lid opens, the screen wakes, the device details arrive, revoke becomes available. */
const AT = {
	screen: 0.6,
	mark: 0.8,
	rows: 0.85,
	row: 0.12,
	revoke: 1.55,
	verdict: 2,
};
const DURATION_MS = 3000;
const ROWS: [string, string][] = [
	["Device", "MacBook Air"],
	["Browser", "Firefox 147"],
	["IP address", "203.0.113.24"],
	["Signed in", "2 min ago"],
];

function SessionDevice({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0 flex items-center justify-center gap-12 pb-10"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="flex flex-col items-center perspective-[700px]">
				<motion.div
					className="relative h-[76px] w-[118px] origin-bottom rounded-t-[9px] border border-[oklch(0.42_0.006_265)] bg-[oklch(0.19_0.004_265)] p-[5px] shadow-[inset_0_0_0_2px_oklch(0_0_0/0.6)] transform-3d"
					variants={{
						idle: {
							rotateX: -84,
							transition: { duration: 0.6, ease: motionTokens.ease.inOut },
						},
						active: {
							rotateX: 8,
							transition: {
								type: "spring",
								visualDuration: 0.85,
								bounce: 0.18,
							},
						},
					}}
				>
					<div className="relative size-full overflow-hidden rounded-[3px] bg-black">
						<motion.div
							variants={fadeAt(AT.screen, 0.5)}
							className="absolute inset-0 bg-[radial-gradient(70%_90%_at_50%_100%,color-mix(in_oklch,var(--accent)_40%,transparent),oklch(0.2_0.01_250))]"
						/>
						<motion.div
							variants={riseAt(AT.mark, 4)}
							className="absolute inset-0 grid place-items-center"
						>
							<EntroMark size={22} />
						</motion.div>
					</div>
				</motion.div>
				<div className="relative h-[7px] w-[140px] rounded-t-[2px] rounded-b-[7px] bg-linear-to-b from-[oklch(0.45_0.006_265)] to-[oklch(0.3_0.005_265)] shadow-[0_6px_14px_oklch(0_0_0/0.45)]">
					<div className="absolute top-0 left-1/2 h-[3px] w-6 -translate-x-1/2 rounded-b-[3px] bg-[oklch(0.33_0.005_265)]" />
				</div>
			</div>

			<div className="w-[196px]">
				<dl className="grid">
					{ROWS.map(([label, value], i) => (
						<div
							key={label}
							className="flex items-center justify-between gap-4 border-b border-line py-[6px] text-[12px]"
						>
							<dt className="text-ink-3">{label}</dt>
							<motion.dd
								variants={riseAt(AT.rows + i * AT.row, 4)}
								className="font-medium text-ink"
							>
								{value}
							</motion.dd>
						</div>
					))}
				</dl>
				<div className="relative mt-3 rounded-control border border-line py-1.5 text-center text-[12px] text-ink-3">
					<motion.span
						variants={fadeAt(AT.revoke)}
						className="absolute -inset-px rounded-[inherit] border border-accent bg-[color-mix(in_oklch,var(--accent)_8%,transparent)] shadow-[0_0_8px_1px_color-mix(in_oklch,var(--accent)_20%,transparent)]"
					/>
					<motion.span
						className="relative"
						variants={{
							idle: { color: "var(--ink-3)", transition: { duration: 0.2 } },
							active: {
								color: "var(--ink)",
								transition: { delay: AT.revoke, duration: 0.3 },
							},
						}}
					>
						Revoke this session
					</motion.span>
				</div>
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Session active · 2 devices
			</Verdict>
		</motion.div>
	);
}

/** The session study: a laptop opens, wakes, and its session details arrive with a revoke control. */
export function SessionDeviceCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="05"
			title="Session management"
			description="The lid swings up on a spring, the screen wakes, and the device details arrive row by row beside it."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <SessionDevice {...state} />}
		</ExampleCard>
	);
}
