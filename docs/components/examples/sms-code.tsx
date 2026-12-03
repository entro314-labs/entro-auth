"use client";

import { motion } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardOptions } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt } from "./variants";
import { Verdict } from "./verdict";

/** Seconds: the message drops in, its code lights, the phone's lock opens. */
const AT = { drop: 0.25, code: 1.05, unlock: 1.6, verdict: 2 };
const DURATION_MS = 2900;

function SmsCode({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-4 left-1/2 h-[250px] w-[190px] -translate-x-1/2 rounded-[34px] border-[5px] border-[var(--st-device)] bg-[var(--st-well)] shadow-[inset_0_0_0_1px_var(--st-edge)] mask-[linear-gradient(#000_55%,transparent_88%)]">
				<div className="absolute top-2.5 left-1/2 h-[18px] w-[58px] -translate-x-1/2 rounded-full bg-black" />
				{/* The lock: grey and shut, then accent with its shackle lifted. */}
				<div className="absolute top-9 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-[var(--st-panel)]">
					<motion.span
						variants={fadeAt(AT.unlock, 0.2)}
						className="absolute inset-0 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]"
					/>
					<svg viewBox="-6 -8 12 14" className="relative size-3.5" fill="none">
						<motion.path
							d="M-3 -1v-2.5a3 3 0 0 1 6 0V-1"
							stroke="var(--ink)"
							strokeWidth={1.4}
							strokeLinecap="round"
							variants={{
								idle: { y: 0, transition: { duration: 0.2 } },
								active: {
									y: -2,
									transition: {
										delay: AT.unlock,
										duration: 0.25,
										ease: motionTokens.ease.standard,
									},
								},
							}}
						/>
						<rect
							x={-4.5}
							y={-1}
							width={9}
							height={6.5}
							rx={1.6}
							fill="var(--ink)"
						/>
					</svg>
				</div>
				<p className="display absolute inset-x-0 top-[66px] text-center text-[40px] text-ink/80">
					09:41
				</p>
				<p className="absolute inset-x-0 top-[112px] text-center text-[10px] text-ink-3">
					Thursday 3 December
				</p>
			</div>

			{/* The message, dropping from the top of the screen. */}
			<motion.div
				className="absolute top-[150px] left-1/2 flex w-[214px] -translate-x-1/2 gap-2.5 rounded-[16px] bg-[color-mix(in_oklch,var(--st-panel)_92%,transparent)] p-2.5 shadow-[0_10px_24px_var(--st-drop),inset_0_1px_0_var(--st-hl)] backdrop-blur"
				variants={{
					idle: {
						y: -110,
						scale: 0.9,
						opacity: 0,
						filter: "blur(2px)",
						transition: { duration: 0.3 },
					},
					active: {
						y: 0,
						scale: 1,
						opacity: 1,
						filter: "blur(0px)",
						transition: {
							delay: AT.drop,
							type: "spring",
							visualDuration: 0.55,
							bounce: 0.2,
						},
					},
				}}
			>
				<div className="grid size-8 flex-none place-items-center rounded-[9px] bg-accent">
					<svg viewBox="0 0 16 16" className="size-4" fill="none">
						<path
							d="M3 3.5h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H7l-3 2.5v-2.5H3a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Z"
							fill="var(--page)"
						/>
					</svg>
				</div>
				<div className="min-w-0 flex-1 text-[11px] leading-[15px]">
					<p className="flex justify-between font-medium text-ink">
						Entro Auth <span className="font-normal text-ink-3">now</span>
					</p>
					<p className="text-ink-2">
						Your sign-in code is{" "}
						<span className="relative">
							284 913
							<motion.span
								variants={fadeAt(AT.code, 0.25)}
								className="absolute inset-0 rounded-[3px] bg-accent-tint text-accent-ink"
							>
								284 913
							</motion.span>
						</span>
					</p>
				</div>
			</motion.div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Code expires in 5 min
			</Verdict>
		</motion.div>
	);
}

/** The SMS study: a one-time code arrives on a locked phone and the lock opens. */
export function SmsCodeCard(options: CardOptions) {
	return (
		<ExampleCard
			index="07"
			title="SMS and email codes"
			description="The message drops onto the lock screen on a spring, its code lights up, and the phone's lock lifts its shackle."
			{...options}
			duration={DURATION_MS}
		>
			{(state) => <SmsCode {...state} />}
		</ExampleCard>
	);
}
